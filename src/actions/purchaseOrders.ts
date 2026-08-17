"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parseAmountToCents } from "@/lib/money";
import { applyMovementTx } from "@/lib/stock";
import {
  canReceive,
  canEditLines,
  canMarkOrdered,
  canClose,
  nextPoNumber,
  poStatusAfterReceipt,
  validateReceiveQty,
} from "@/lib/po";
import { createPoSchema, poLineSchema } from "@/lib/validation";
import { getLowStockReport } from "@/lib/queries";
import { suggestedOrderQty } from "@/lib/inventory";
import { type ActionState, toActionError, isRedirectError } from "@/lib/action";

export async function createPoAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let newId = "";
  try {
    const user = await requireUser();
    const parsed = createPoSchema.parse({
      supplierId: formData.get("supplierId"),
      expectedDate: formData.get("expectedDate"),
      reference: formData.get("reference"),
      note: formData.get("note"),
    });

    const supplier = await prisma.supplier.findUnique({
      where: { id: parsed.supplierId },
    });
    if (!supplier) return { error: "Supplier not found." };

    const count = await prisma.purchaseOrder.count();
    const created = await prisma.purchaseOrder.create({
      data: {
        number: nextPoNumber(count),
        supplierId: parsed.supplierId,
        expectedDate: parsed.expectedDate ? new Date(parsed.expectedDate) : null,
        reference: parsed.reference,
        note: parsed.note,
        createdById: user.id,
      },
    });
    newId = created.id;
    revalidatePath("/purchase-orders");
  } catch (err) {
    if (isRedirectError(err)) throw err;
    return toActionError(err);
  }
  redirect(`/purchase-orders/${newId}`);
}

export async function addPoLineAction(
  poId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await requireUser();
    const po = await prisma.purchaseOrder.findUnique({ where: { id: poId } });
    if (!po) return { error: "Purchase order not found." };
    if (!canEditLines(po.status)) {
      return { error: "Lines can only be edited while the PO is a draft." };
    }
    const parsed = poLineSchema.parse({
      productId: formData.get("productId"),
      orderedQty: formData.get("orderedQty"),
      unitCost: formData.get("unitCost"),
    });
    const product = await prisma.product.findUnique({
      where: { id: parsed.productId },
    });
    if (!product) return { error: "Product not found." };
    if (product.status === "archived") {
      return { error: "Archived products cannot be added to a PO." };
    }
    await prisma.purchaseOrderLine.create({
      data: {
        purchaseOrderId: poId,
        productId: parsed.productId,
        orderedQty: parsed.orderedQty,
        unitCost: parseAmountToCents(parsed.unitCost),
      },
    });
    revalidatePath(`/purchase-orders/${poId}`);
    return { ok: true, message: "Line added." };
  } catch (err) {
    return toActionError(err);
  }
}

export async function removePoLineAction(poId: string, lineId: string): Promise<ActionState> {
  try {
    await requireUser();
    const po = await prisma.purchaseOrder.findUnique({ where: { id: poId } });
    if (!po) return { error: "Purchase order not found." };
    if (!canEditLines(po.status)) {
      return { error: "Lines can only be removed while the PO is a draft." };
    }
    await prisma.purchaseOrderLine.delete({ where: { id: lineId } });
    revalidatePath(`/purchase-orders/${poId}`);
    return { ok: true, message: "Line removed." };
  } catch (err) {
    return toActionError(err);
  }
}

export async function markOrderedAction(poId: string): Promise<ActionState> {
  try {
    await requireUser();
    const po = await prisma.purchaseOrder.findUnique({
      where: { id: poId },
      include: { lines: true },
    });
    if (!po) return { error: "Purchase order not found." };
    if (!canMarkOrdered(po.status)) {
      return { error: "Only draft POs can be marked ordered." };
    }
    if (po.lines.length === 0) {
      return { error: "Add at least one line before ordering." };
    }
    await prisma.purchaseOrder.update({
      where: { id: poId },
      data: { status: "ordered", orderedAt: new Date() },
    });
    revalidatePath(`/purchase-orders/${poId}`);
    revalidatePath("/purchase-orders");
    return { ok: true, message: "PO marked as ordered." };
  } catch (err) {
    return toActionError(err);
  }
}

export async function receivePoAction(
  poId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const destinationLocationId = String(formData.get("destinationLocationId") ?? "");
    if (!destinationLocationId) {
      return { error: "Choose a destination location." };
    }

    const po = await prisma.purchaseOrder.findUnique({
      where: { id: poId },
      include: { lines: true },
    });
    if (!po) return { error: "Purchase order not found." };
    if (!canReceive(po.status)) {
      return { error: "This PO cannot receive stock in its current status." };
    }

    // Collect per-line received quantities.
    const receipts: { lineId: string; qty: number }[] = [];
    for (const line of po.lines) {
      const raw = formData.get(`qty_${line.id}`);
      const qty = raw != null && String(raw).trim() !== "" ? Number(raw) : 0;
      if (!Number.isFinite(qty)) {
        return { error: `Invalid quantity for a line.` };
      }
      if (qty > 0) {
        const check = validateReceiveQty(line, qty, false);
        if (!check.ok) return { error: check.error };
        receipts.push({ lineId: line.id, qty });
      }
    }

    if (receipts.length === 0) {
      return { error: "Enter a quantity to receive on at least one line." };
    }

    const location = await prisma.location.findUnique({
      where: { id: destinationLocationId },
    });
    if (!location) return { error: "Destination location not found." };

    await prisma.$transaction(async (tx) => {
      for (const r of receipts) {
        const line = po.lines.find((l) => l.id === r.lineId)!;
        await applyMovementTx(tx, {
          type: "receive",
          productId: line.productId,
          qty: r.qty,
          fromLocationId: null,
          toLocationId: destinationLocationId,
          unitCost: line.unitCost,
          reference: po.number,
          note: `Received against ${po.number}`,
          purchaseOrderId: po.id,
          userId: user.id,
        });
        await tx.purchaseOrderLine.update({
          where: { id: line.id },
          data: { receivedQty: line.receivedQty + r.qty },
        });
      }

      const refreshed = await tx.purchaseOrderLine.findMany({
        where: { purchaseOrderId: po.id },
      });
      const nextStatus = poStatusAfterReceipt(refreshed);
      await tx.purchaseOrder.update({
        where: { id: po.id },
        data: { status: nextStatus },
      });
    });

    revalidatePath(`/purchase-orders/${poId}`);
    revalidatePath("/purchase-orders");
    revalidatePath("/dashboard");
    revalidatePath("/products");
    return { ok: true, message: "Stock received against PO." };
  } catch (err) {
    return toActionError(err);
  }
}

export async function closePoAction(poId: string): Promise<ActionState> {
  try {
    await requireUser();
    const po = await prisma.purchaseOrder.findUnique({ where: { id: poId } });
    if (!po) return { error: "Purchase order not found." };
    if (!canClose(po.status)) {
      return { error: "This PO cannot be closed in its current status." };
    }
    await prisma.purchaseOrder.update({
      where: { id: poId },
      data: { status: "closed", closedAt: new Date() },
    });
    revalidatePath(`/purchase-orders/${poId}`);
    revalidatePath("/purchase-orders");
    return { ok: true, message: "PO closed." };
  } catch (err) {
    return toActionError(err);
  }
}

/**
 * Group all low-stock products by preferred supplier and create a draft PO per
 * supplier with a suggested-qty line for each. Products with no preferred
 * supplier are skipped (there's nobody to order from).
 */
export async function createDraftPosFromLowStockAction(): Promise<ActionState> {
  try {
    const user = await requireUser();
    const lowStock = await getLowStockReport();
    const withSupplier = lowStock.filter((r) => r.preferredSupplierId);
    if (withSupplier.length === 0) {
      return {
        error:
          "No low-stock products have a preferred supplier set. Assign suppliers first.",
      };
    }

    // Group by supplier.
    const bySupplier = new Map<string, typeof withSupplier>();
    for (const row of withSupplier) {
      const key = row.preferredSupplierId!;
      const list = bySupplier.get(key) ?? [];
      list.push(row);
      bySupplier.set(key, list);
    }

    let created = 0;
    await prisma.$transaction(async (tx) => {
      for (const [supplierId, rows] of bySupplier) {
        const count = await tx.purchaseOrder.count();
        const po = await tx.purchaseOrder.create({
          data: {
            number: nextPoNumber(count),
            supplierId,
            createdById: user.id,
            note: "Auto-generated from low-stock report",
          },
        });
        for (const row of rows) {
          const qty = suggestedOrderQty(row.onHand, row.reorderPoint, row.reorderQty);
          await tx.purchaseOrderLine.create({
            data: {
              purchaseOrderId: po.id,
              productId: row.id,
              orderedQty: Math.max(1, qty),
              unitCost: row.cost,
            },
          });
        }
        created += 1;
      }
    });

    revalidatePath("/purchase-orders");
    revalidatePath("/reports");
    return { ok: true, message: `Created ${created} draft PO(s) from low-stock.` };
  } catch (err) {
    return toActionError(err);
  }
}

export async function deletePoAction(poId: string): Promise<ActionState> {
  try {
    await requireUser();
    const po = await prisma.purchaseOrder.findUnique({ where: { id: poId } });
    if (!po) return { error: "Purchase order not found." };
    if (po.status !== "draft") {
      return { error: "Only draft POs can be deleted." };
    }
    await prisma.purchaseOrder.delete({ where: { id: poId } });
    revalidatePath("/purchase-orders");
  } catch (err) {
    if (isRedirectError(err)) throw err;
    return toActionError(err);
  }
  redirect("/purchase-orders?flash=deleted");
}
