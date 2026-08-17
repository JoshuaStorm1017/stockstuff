import "server-only";
import { prisma } from "./db";
import {
  isLowStock,
  isOutOfStock,
  inventoryValue,
  suggestedOrderQty,
} from "./inventory";

export type ProductWithStock = {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  unit: string;
  cost: number;
  price: number;
  barcode: string | null;
  reorderPoint: number;
  reorderQty: number;
  status: "active" | "archived";
  categoryId: string | null;
  categoryName: string | null;
  preferredSupplierId: string | null;
  preferredSupplierName: string | null;
  totalOnHand: number;
  value: number;
  low: boolean;
  out: boolean;
  updatedAt: Date;
};

/** Map of productId → total on-hand across all locations (from the cache). */
async function onHandByProduct(): Promise<Map<string, number>> {
  const levels = await prisma.stockLevel.groupBy({
    by: ["productId"],
    _sum: { onHand: true },
  });
  const map = new Map<string, number>();
  for (const l of levels) map.set(l.productId, l._sum.onHand ?? 0);
  return map;
}

export async function getProductsWithStock(): Promise<ProductWithStock[]> {
  const [products, onHand] = await Promise.all([
    prisma.product.findMany({
      include: { category: true, preferredSupplier: true },
      orderBy: { name: "asc" },
    }),
    onHandByProduct(),
  ]);

  return products.map((p) => {
    const totalOnHand = onHand.get(p.id) ?? 0;
    return {
      id: p.id,
      sku: p.sku,
      name: p.name,
      description: p.description,
      unit: p.unit,
      cost: p.cost,
      price: p.price,
      barcode: p.barcode,
      reorderPoint: p.reorderPoint,
      reorderQty: p.reorderQty,
      status: p.status as "active" | "archived",
      categoryId: p.categoryId,
      categoryName: p.category?.name ?? null,
      preferredSupplierId: p.preferredSupplierId,
      preferredSupplierName: p.preferredSupplier?.name ?? null,
      totalOnHand,
      value: inventoryValue(totalOnHand, p.cost),
      low: isLowStock(totalOnHand, p.reorderPoint),
      out: p.status === "active" && isOutOfStock(totalOnHand),
      updatedAt: p.updatedAt,
    };
  });
}

export type DashboardStats = {
  totalSkus: number;
  totalValue: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalUnits: number;
  locationCount: number;
  supplierCount: number;
  openPoCount: number;
};

export async function getDashboardStats(): Promise<DashboardStats> {
  const products = await getProductsWithStock();
  const active = products.filter((p) => p.status === "active");

  const [locationCount, supplierCount, openPoCount] = await Promise.all([
    prisma.location.count({ where: { active: true } }),
    prisma.supplier.count({ where: { active: true } }),
    prisma.purchaseOrder.count({
      where: { status: { in: ["ordered", "partially_received"] } },
    }),
  ]);

  return {
    totalSkus: active.length,
    totalValue: active.reduce((s, p) => s + p.value, 0),
    lowStockCount: active.filter((p) => p.low).length,
    outOfStockCount: active.filter((p) => p.out).length,
    totalUnits: active.reduce((s, p) => s + Math.max(p.totalOnHand, 0), 0),
    locationCount,
    supplierCount,
    openPoCount,
  };
}

export async function getRecentMovements(limit = 10) {
  return prisma.stockMovement.findMany({
    take: limit,
    orderBy: { createdAt: "desc" },
    include: {
      product: true,
      fromLocation: true,
      toLocation: true,
      user: true,
    },
  });
}

export async function getTopValueProducts(limit = 8): Promise<ProductWithStock[]> {
  const products = await getProductsWithStock();
  return products
    .filter((p) => p.status === "active" && p.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);
}

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

export type LowStockRow = {
  id: string;
  sku: string;
  name: string;
  onHand: number;
  reorderPoint: number;
  reorderQty: number;
  suggested: number;
  preferredSupplierId: string | null;
  preferredSupplierName: string | null;
  unit: string;
  cost: number;
};

export async function getLowStockReport(): Promise<LowStockRow[]> {
  const products = await getProductsWithStock();
  return products
    .filter((p) => p.status === "active" && p.low)
    .map((p) => ({
      id: p.id,
      sku: p.sku,
      name: p.name,
      onHand: p.totalOnHand,
      reorderPoint: p.reorderPoint,
      reorderQty: p.reorderQty,
      suggested: suggestedOrderQty(p.totalOnHand, p.reorderPoint, p.reorderQty),
      preferredSupplierId: p.preferredSupplierId,
      preferredSupplierName: p.preferredSupplierName,
      unit: p.unit,
      cost: p.cost,
    }))
    .sort((a, b) => a.onHand - b.onHand);
}

export type ValuationGroup = "product" | "category" | "location";

export type ValuationRow = {
  key: string;
  label: string;
  units: number;
  value: number;
};

export async function getValuationReport(
  groupBy: ValuationGroup,
): Promise<{ rows: ValuationRow[]; totalUnits: number; totalValue: number }> {
  if (groupBy === "location") {
    const levels = await prisma.stockLevel.findMany({
      include: { product: true, location: true },
    });
    const map = new Map<string, ValuationRow>();
    for (const l of levels) {
      const key = l.locationId;
      const row = map.get(key) ?? {
        key,
        label: l.location.name,
        units: 0,
        value: 0,
      };
      row.units += l.onHand;
      row.value += inventoryValue(l.onHand, l.product.cost);
      map.set(key, row);
    }
    const rows = [...map.values()].sort((a, b) => b.value - a.value);
    return summarize(rows);
  }

  const products = await getProductsWithStock();
  const active = products.filter((p) => p.status === "active");

  if (groupBy === "category") {
    const map = new Map<string, ValuationRow>();
    for (const p of active) {
      const key = p.categoryId ?? "__uncategorized";
      const row = map.get(key) ?? {
        key,
        label: p.categoryName ?? "Uncategorized",
        units: 0,
        value: 0,
      };
      row.units += p.totalOnHand;
      row.value += p.value;
      map.set(key, row);
    }
    const rows = [...map.values()].sort((a, b) => b.value - a.value);
    return summarize(rows);
  }

  // by product
  const rows: ValuationRow[] = active
    .map((p) => ({
      key: p.id,
      label: `${p.sku} — ${p.name}`,
      units: p.totalOnHand,
      value: p.value,
    }))
    .sort((a, b) => b.value - a.value);
  return summarize(rows);
}

function summarize(rows: ValuationRow[]) {
  const totalUnits = rows.reduce((s, r) => s + r.units, 0);
  const totalValue = rows.reduce((s, r) => s + r.value, 0);
  return { rows, totalUnits, totalValue };
}

export type MovementSummaryRow = {
  type: string;
  count: number;
  inQty: number;
  outQty: number;
  net: number;
};

export async function getMovementSummary(
  from?: Date,
  to?: Date,
): Promise<{ rows: MovementSummaryRow[]; totalCount: number }> {
  const where: Record<string, unknown> = {};
  if (from || to) {
    const createdAt: Record<string, Date> = {};
    if (from) createdAt.gte = from;
    if (to) createdAt.lte = to;
    where.createdAt = createdAt;
  }
  const movements = await prisma.stockMovement.findMany({ where });

  const types = ["receive", "ship", "adjust", "transfer"] as const;
  const rows: MovementSummaryRow[] = types.map((t) => {
    const ms = movements.filter((m) => m.type === t);
    let inQty = 0;
    let outQty = 0;
    for (const m of ms) {
      if (m.toLocationId) inQty += m.qty;
      if (m.fromLocationId) outQty += m.qty;
    }
    return {
      type: t,
      count: ms.length,
      inQty,
      outQty,
      net: inQty - outQty,
    };
  });

  return { rows, totalCount: movements.length };
}
