import "server-only";
import { prisma } from "./db";
import { Prisma } from "../../generated/prisma/client";
import {
  adjustDirection,
  canRemoveStock,
  weightedAverageCost,
  type MovementType,
} from "./inventory";
import { requireSettings } from "./settings";

type Tx = Prisma.TransactionClient;

export class StockError extends Error {}

/** Current on-hand for a product×location from the cache (0 if no row). */
export async function onHandFor(
  tx: Tx,
  productId: string,
  locationId: string,
): Promise<number> {
  const row = await tx.stockLevel.findUnique({
    where: { productId_locationId: { productId, locationId } },
  });
  return row?.onHand ?? 0;
}

/** Total on-hand across all locations for a product from the cache. */
export async function totalOnHandFor(
  tx: Tx,
  productId: string,
): Promise<number> {
  const agg = await tx.stockLevel.aggregate({
    where: { productId },
    _sum: { onHand: true },
  });
  return agg._sum.onHand ?? 0;
}

/** Bump the StockLevel cache for a product×location by a signed delta. */
async function bumpLevel(
  tx: Tx,
  productId: string,
  locationId: string,
  delta: number,
): Promise<void> {
  const existing = await tx.stockLevel.findUnique({
    where: { productId_locationId: { productId, locationId } },
  });
  if (existing) {
    await tx.stockLevel.update({
      where: { id: existing.id },
      data: { onHand: existing.onHand + delta },
    });
  } else {
    await tx.stockLevel.create({
      data: { productId, locationId, onHand: delta },
    });
  }
}

type MovementInput = {
  type: MovementType;
  productId: string;
  qty: number;
  fromLocationId: string | null;
  toLocationId: string | null;
  unitCost?: number | null;
  reason?:
    | "damage"
    | "loss"
    | "found"
    | "count"
    | "expiry"
    | "other"
    | null;
  reference?: string | null;
  note?: string | null;
  purchaseOrderId?: string | null;
  userId: string;
};

/**
 * Write one immutable movement row and update the StockLevel cache atomically.
 * On `receive`, also recompute the product's weighted-average cost. Assumes
 * validation (negative-stock guard, direction correctness) has already run.
 */
export async function applyMovementTx(
  tx: Tx,
  input: MovementInput,
): Promise<{ movementId: string }> {
  // Recompute weighted-average cost on receive (before bumping levels).
  if (input.type === "receive" && input.qty > 0 && input.unitCost != null) {
    const product = await tx.product.findUnique({
      where: { id: input.productId },
    });
    if (!product) throw new StockError("Product not found.");
    const onHandQtyBefore = await totalOnHandFor(tx, input.productId);
    const newCost = weightedAverageCost({
      onHandQtyBefore,
      currentCostCents: product.cost,
      receivedQty: input.qty,
      receiptUnitCostCents: input.unitCost,
    });
    if (newCost !== product.cost) {
      await tx.product.update({
        where: { id: input.productId },
        data: { cost: newCost },
      });
    }
  }

  const movement = await tx.stockMovement.create({
    data: {
      type: input.type,
      productId: input.productId,
      fromLocationId: input.fromLocationId,
      toLocationId: input.toLocationId,
      qty: input.qty,
      unitCost: input.unitCost ?? null,
      reason: input.reason ?? null,
      reference: input.reference ?? null,
      note: input.note ?? null,
      purchaseOrderId: input.purchaseOrderId ?? null,
      userId: input.userId,
    },
  });

  // Update cache per direction.
  if (input.toLocationId) {
    await bumpLevel(tx, input.productId, input.toLocationId, input.qty);
  }
  if (input.fromLocationId) {
    await bumpLevel(tx, input.productId, input.fromLocationId, -input.qty);
  }

  return { movementId: movement.id };
}

async function assertProductActive(tx: Tx, productId: string): Promise<void> {
  const product = await tx.product.findUnique({ where: { id: productId } });
  if (!product) throw new StockError("Product not found.");
  if (product.status === "archived") {
    throw new StockError("Product is archived and cannot receive movements.");
  }
}

// ---------------------------------------------------------------------------
// High-level operations (each opens its own transaction)
// ---------------------------------------------------------------------------

export async function receiveStock(params: {
  productId: string;
  locationId: string;
  qty: number;
  unitCost: number;
  reference?: string | null;
  note?: string | null;
  userId: string;
}): Promise<void> {
  if (params.qty <= 0) throw new StockError("Quantity must be positive.");
  if (params.unitCost < 0) throw new StockError("Unit cost cannot be negative.");
  await prisma.$transaction(async (tx) => {
    await assertProductActive(tx, params.productId);
    await applyMovementTx(tx, {
      type: "receive",
      productId: params.productId,
      qty: params.qty,
      fromLocationId: null,
      toLocationId: params.locationId,
      unitCost: params.unitCost,
      reference: params.reference ?? null,
      note: params.note ?? null,
      userId: params.userId,
    });
  });
}

export async function shipStock(params: {
  productId: string;
  locationId: string;
  qty: number;
  reference?: string | null;
  note?: string | null;
  userId: string;
}): Promise<void> {
  if (params.qty <= 0) throw new StockError("Quantity must be positive.");
  const settings = await requireSettings();
  await prisma.$transaction(async (tx) => {
    await assertProductActive(tx, params.productId);
    const onHand = await onHandFor(tx, params.productId, params.locationId);
    if (!canRemoveStock(onHand, params.qty, settings.allowNegativeStock)) {
      throw new StockError(
        `Insufficient stock: ${onHand} on hand at this location, tried to ship ${params.qty}.`,
      );
    }
    await applyMovementTx(tx, {
      type: "ship",
      productId: params.productId,
      qty: params.qty,
      fromLocationId: params.locationId,
      toLocationId: null,
      reference: params.reference ?? null,
      note: params.note ?? null,
      userId: params.userId,
    });
  });
}

export async function adjustStock(params: {
  productId: string;
  locationId: string;
  countedOnHand: number;
  reason: "damage" | "loss" | "found" | "count" | "expiry" | "other";
  note?: string | null;
  userId: string;
}): Promise<{ delta: number }> {
  return prisma.$transaction(async (tx) => {
    await assertProductActive(tx, params.productId);
    const current = await onHandFor(tx, params.productId, params.locationId);
    const delta = params.countedOnHand - current;
    const dir = adjustDirection(delta, params.locationId);
    await applyMovementTx(tx, {
      type: "adjust",
      productId: params.productId,
      qty: dir.qty,
      fromLocationId: dir.fromLocationId,
      toLocationId: dir.toLocationId,
      reason: params.reason,
      note: params.note ?? null,
      userId: params.userId,
    });
    return { delta };
  });
}

export async function transferStock(params: {
  productId: string;
  fromLocationId: string;
  toLocationId: string;
  qty: number;
  note?: string | null;
  userId: string;
}): Promise<void> {
  if (params.qty <= 0) throw new StockError("Quantity must be positive.");
  if (params.fromLocationId === params.toLocationId) {
    throw new StockError("Source and destination must differ.");
  }
  const settings = await requireSettings();
  await prisma.$transaction(async (tx) => {
    await assertProductActive(tx, params.productId);
    const onHand = await onHandFor(tx, params.productId, params.fromLocationId);
    if (!canRemoveStock(onHand, params.qty, settings.allowNegativeStock)) {
      throw new StockError(
        `Insufficient stock: ${onHand} on hand at source, tried to transfer ${params.qty}.`,
      );
    }
    await applyMovementTx(tx, {
      type: "transfer",
      productId: params.productId,
      qty: params.qty,
      fromLocationId: params.fromLocationId,
      toLocationId: params.toLocationId,
      note: params.note ?? null,
      userId: params.userId,
    });
  });
}
