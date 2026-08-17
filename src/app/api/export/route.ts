import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { toCsv } from "@/lib/csv";
import {
  getProductsWithStock,
  getLowStockReport,
  getValuationReport,
  getMovementSummary,
  type ValuationGroup,
} from "@/lib/queries";
import { buildMovementWhere, filterFromParams } from "@/lib/movements";
import { poTotalCost, poReceivedCost } from "@/lib/po";

/**
 * Streaming CSV/JSON export for every list and report in the app.
 *
 * `?type=` selects the dataset (products | movements | purchase-orders |
 * low-stock | valuation | movement-summary); `?format=` selects csv (default)
 * or json. Each type accepts the same filter query params as the page it's
 * exported from, so "export the current filtered view" does exactly that.
 */
export async function GET(request: NextRequest) {
  try {
    await requireUser();
  } catch {
    return NextResponse.json({ error: "You must be signed in." }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const type = searchParams.get("type") ?? "";
  const format = searchParams.get("format") === "json" ? "json" : "csv";

  let rows: Record<string, unknown>[];
  let filename: string;

  switch (type) {
    case "products": {
      let list = await getProductsWithStock();
      const q = (searchParams.get("q") ?? "").trim().toLowerCase();
      const category = searchParams.get("category") ?? "";
      const status = searchParams.get("status") ?? "";
      const low = searchParams.get("low") === "1";
      if (status && status !== "all") list = list.filter((p) => p.status === status);
      if (category) list = list.filter((p) => p.categoryId === category);
      if (low) list = list.filter((p) => p.low);
      if (q) {
        list = list.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            (p.barcode ?? "").toLowerCase().includes(q),
        );
      }
      rows = list.map((p) => ({
        sku: p.sku,
        name: p.name,
        category: p.categoryName ?? "",
        unit: p.unit,
        onHand: p.totalOnHand,
        costCents: p.cost,
        cost: (p.cost / 100).toFixed(2),
        priceCents: p.price,
        price: (p.price / 100).toFixed(2),
        valueCents: p.value,
        value: (p.value / 100).toFixed(2),
        reorderPoint: p.reorderPoint,
        reorderQty: p.reorderQty,
        preferredSupplier: p.preferredSupplierName ?? "",
        status: p.status,
        barcode: p.barcode ?? "",
      }));
      filename = "stockstuff-products";
      break;
    }
    case "movements": {
      const filter = filterFromParams(Object.fromEntries(searchParams));
      const where = buildMovementWhere(filter);
      const movements = await prisma.stockMovement.findMany({
        where,
        include: { product: true, fromLocation: true, toLocation: true, user: true },
        orderBy: { createdAt: "desc" },
      });
      rows = movements.map((m) => ({
        createdAt: m.createdAt.toISOString(),
        type: m.type,
        productSku: m.product.sku,
        productName: m.product.name,
        qty: m.qty,
        fromLocation: m.fromLocation?.name ?? "",
        toLocation: m.toLocation?.name ?? "",
        unitCostCents: m.unitCost ?? "",
        unitCost: m.unitCost != null ? (m.unitCost / 100).toFixed(2) : "",
        reason: m.reason ?? "",
        reference: m.reference ?? "",
        note: m.note ?? "",
        user: m.user.name,
      }));
      filename = "stockstuff-movements";
      break;
    }
    case "purchase-orders": {
      const pos = await prisma.purchaseOrder.findMany({
        include: { supplier: true, lines: true, createdBy: true },
        orderBy: { createdAt: "desc" },
      });
      rows = pos.map((po) => ({
        number: po.number,
        supplier: po.supplier.name,
        status: po.status,
        expectedDate: po.expectedDate ? po.expectedDate.toISOString().slice(0, 10) : "",
        reference: po.reference ?? "",
        totalCents: poTotalCost(po.lines),
        total: (poTotalCost(po.lines) / 100).toFixed(2),
        receivedCents: poReceivedCost(po.lines),
        received: (poReceivedCost(po.lines) / 100).toFixed(2),
        createdBy: po.createdBy.name,
        orderedAt: po.orderedAt ? po.orderedAt.toISOString() : "",
        closedAt: po.closedAt ? po.closedAt.toISOString() : "",
      }));
      filename = "stockstuff-purchase-orders";
      break;
    }
    case "low-stock": {
      const list = await getLowStockReport();
      rows = list.map((r) => ({
        sku: r.sku,
        name: r.name,
        onHand: r.onHand,
        reorderPoint: r.reorderPoint,
        reorderQty: r.reorderQty,
        suggested: r.suggested,
        preferredSupplier: r.preferredSupplierName ?? "",
      }));
      filename = "stockstuff-low-stock";
      break;
    }
    case "valuation": {
      const group = (searchParams.get("group") as ValuationGroup) || "product";
      const { rows: valRows } = await getValuationReport(group);
      rows = valRows.map((r) => ({
        [group]: r.label,
        units: r.units,
        valueCents: r.value,
        value: (r.value / 100).toFixed(2),
      }));
      filename = `stockstuff-valuation-${group}`;
      break;
    }
    case "movement-summary": {
      const from = searchParams.get("from");
      const to = searchParams.get("to");
      const fromDate = from ? new Date(from) : undefined;
      let toDate: Date | undefined;
      if (to) {
        toDate = new Date(to);
        toDate.setUTCHours(23, 59, 59, 999);
      }
      const { rows: summaryRows } = await getMovementSummary(fromDate, toDate);
      rows = summaryRows.map((r) => ({
        type: r.type,
        count: r.count,
        qtyIn: r.inQty,
        qtyOut: r.outQty,
        net: r.net,
      }));
      filename = "stockstuff-movement-summary";
      break;
    }
    default:
      return NextResponse.json({ error: `Unknown export type: "${type}".` }, { status: 400 });
  }

  if (format === "json") {
    return new NextResponse(JSON.stringify(rows, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}.json"`,
      },
    });
  }

  const csv = toCsv(rows);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}.csv"`,
    },
  });
}
