import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

/**
 * The ultimate "you own your data" escape hatch: a single JSON document
 * containing every entity in the database. Re-importable shape — each key
 * matches a Prisma model in prisma/schema.prisma, and the arrays are ordered
 * so that re-importing top-to-bottom respects foreign-key dependencies
 * (Users → Categories/Locations/Suppliers → Products → StockMovements/
 * StockLevels → PurchaseOrders/PurchaseOrderLines → Settings).
 *
 * `passwordHash` is intentionally omitted from the user rows — this is a
 * data-ownership export, not a credentials backup.
 */
export async function GET() {
  try {
    await requireUser();
  } catch {
    return NextResponse.json({ error: "You must be signed in." }, { status: 401 });
  }

  const [
    users,
    categories,
    locations,
    suppliers,
    products,
    stockLevels,
    stockMovements,
    purchaseOrders,
    purchaseOrderLines,
    settings,
  ] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        active: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.category.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.location.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.supplier.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.product.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.stockLevel.findMany(),
    prisma.stockMovement.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.purchaseOrder.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.purchaseOrderLine.findMany(),
    prisma.settings.findUnique({ where: { id: 1 } }),
  ]);

  const dump = {
    exportedAt: new Date().toISOString(),
    schemaVersion: 1,
    users,
    categories,
    locations,
    suppliers,
    products,
    stockLevels,
    stockMovements,
    purchaseOrders,
    purchaseOrderLines,
    settings,
  };

  return new NextResponse(JSON.stringify(dump, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="stockstuff-full-export.json"',
    },
  });
}
