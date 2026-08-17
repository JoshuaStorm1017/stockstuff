import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getCurrencySymbol } from "@/lib/settings";
import { formatCents } from "@/lib/money";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { ExportButtons } from "@/components/ExportButtons";
import { MovementsFilterBar } from "./MovementsFilterBar";
import { buildMovementWhere, filterFromParams } from "@/lib/movements";
import { movementDirection, formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

export default async function MovementsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireUser();
  const sp = await searchParams;
  const filter = filterFromParams(sp);
  const where = buildMovementWhere(filter);
  const page = Math.max(1, Number(sp.page) || 1);

  const [totalAll, total, movements, products, locations, users, symbol] = await Promise.all([
    prisma.stockMovement.count(),
    prisma.stockMovement.count({ where }),
    prisma.stockMovement.findMany({
      where,
      include: { product: true, fromLocation: true, toLocation: true, user: true },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.product.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.location.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.user.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    getCurrencySymbol(),
  ]);

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const exportParams = new URLSearchParams({ type: "movements" });
  for (const [k, v] of Object.entries(filter)) if (v) exportParams.set(k, v);

  function pageHref(p: number) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(filter)) if (v) params.set(k, v);
    params.set("page", String(p));
    return `/movements?${params.toString()}`;
  }

  return (
    <div>
      <PageHeader
        title="Movements ledger"
        subtitle={`${total} of ${totalAll} movements · immutable audit trail`}
        action={<ExportButtons baseHref={`/api/export?${exportParams.toString()}`} />}
      />

      <MovementsFilterBar
        products={products}
        locations={locations}
        users={users}
        current={filter as Record<string, string>}
      />

      {totalAll === 0 ? (
        <EmptyState title="No movements yet" description="Stock movements will appear here as you receive, ship, adjust, and transfer stock." />
      ) : movements.length === 0 ? (
        <EmptyState title="No matches" description="No movements match your current filters." />
      ) : (
        <>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[820px]">
              <thead>
                <tr>
                  <th className="th">When (UTC)</th>
                  <th className="th">Type</th>
                  <th className="th">Product</th>
                  <th className="th text-right">Qty</th>
                  <th className="th">From → To</th>
                  <th className="th text-right">Unit cost</th>
                  <th className="th">Ref</th>
                  <th className="th">User</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td className="td whitespace-nowrap text-xs text-muted">{formatDateTime(m.createdAt)}</td>
                    <td className="td"><Badge status={m.type} />{m.reason ? <div className="mt-0.5 text-xs text-muted">{m.reason}</div> : null}</td>
                    <td className="td">
                      <Link href={`/products/${m.productId}`} className="font-medium text-accent hover:underline">{m.product.name}</Link>
                      <div className="text-xs text-muted">{m.product.sku}</div>
                    </td>
                    <td className="td text-right font-mono">{m.qty}</td>
                    <td className="td text-xs">{movementDirection(m)}</td>
                    <td className="td text-right font-mono text-xs">{m.unitCost != null ? formatCents(m.unitCost, symbol) : "—"}</td>
                    <td className="td text-xs">{m.reference ?? "—"}</td>
                    <td className="td text-xs">{m.user.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pageCount > 1 ? (
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-muted">Page {Math.min(page, pageCount)} of {pageCount}</span>
              <div className="flex gap-2">
                {page > 1 ? <Link href={pageHref(page - 1)} className="rounded-lg border border-border px-3 py-1.5 hover:bg-surface-2">Previous</Link> : null}
                {page < pageCount ? <Link href={pageHref(page + 1)} className="rounded-lg border border-border px-3 py-1.5 hover:bg-surface-2">Next</Link> : null}
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
