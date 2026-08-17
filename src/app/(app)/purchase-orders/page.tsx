import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getCurrencySymbol } from "@/lib/settings";
import { formatCents } from "@/lib/money";
import { poTotalCost, poReceivedProgress } from "@/lib/po";
import { Badge, EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { ExportButtons } from "@/components/ExportButtons";
import { PoFilterBar } from "./PoFilterBar";
import { formatDate } from "@/lib/format";
import type { Prisma } from "../../../../generated/prisma/client";

export const dynamic = "force-dynamic";

const FLASH: Record<string, string> = { deleted: "Purchase order deleted." };
const STATUSES = new Set(["draft", "ordered", "partially_received", "received", "closed"]);

export default async function PurchaseOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireUser();
  const sp = await searchParams;
  const status = typeof sp.status === "string" && STATUSES.has(sp.status) ? sp.status : "";
  const supplier = typeof sp.supplier === "string" ? sp.supplier : "";
  const flash = typeof sp.flash === "string" ? FLASH[sp.flash] : undefined;

  const where: Prisma.PurchaseOrderWhereInput = {};
  if (status) where.status = status as Prisma.PurchaseOrderWhereInput["status"];
  if (supplier) where.supplierId = supplier;

  const [pos, suppliers, symbol, totalAll] = await Promise.all([
    prisma.purchaseOrder.findMany({
      where,
      include: { supplier: true, lines: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.supplier.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    getCurrencySymbol(),
    prisma.purchaseOrder.count(),
  ]);

  return (
    <div>
      <PageHeader
        title="Purchase orders"
        subtitle={`${pos.length} of ${totalAll}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <ExportButtons baseHref="/api/export?type=purchase-orders" />
            <LinkButton href="/purchase-orders/new">New PO</LinkButton>
          </div>
        }
      />

      {flash ? (
        <p className="mb-4 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">{flash}</p>
      ) : null}

      <PoFilterBar suppliers={suppliers} current={{ status, supplier }} />

      {totalAll === 0 ? (
        <EmptyState
          title="No purchase orders yet"
          description="Create a PO to order stock from a supplier and receive against it."
          action={<LinkButton href="/purchase-orders/new">New PO</LinkButton>}
        />
      ) : pos.length === 0 ? (
        <EmptyState title="No matching POs" description="No purchase orders match your filters." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead>
              <tr>
                <th className="th">PO</th>
                <th className="th">Supplier</th>
                <th className="th">Status</th>
                <th className="th">Expected</th>
                <th className="th text-right">Total</th>
                <th className="th text-right">Received</th>
              </tr>
            </thead>
            <tbody>
              {pos.map((po) => {
                const progress = Math.round(poReceivedProgress(po.lines) * 100);
                return (
                  <tr key={po.id}>
                    <td className="td">
                      <Link href={`/purchase-orders/${po.id}`} className="font-mono font-medium text-accent hover:underline">{po.number}</Link>
                    </td>
                    <td className="td text-sm">{po.supplier.name}</td>
                    <td className="td"><Badge status={po.status} /></td>
                    <td className="td text-sm">{formatDate(po.expectedDate)}</td>
                    <td className="td text-right font-mono">{formatCents(poTotalCost(po.lines), symbol)}</td>
                    <td className="td text-right text-xs">{progress}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
