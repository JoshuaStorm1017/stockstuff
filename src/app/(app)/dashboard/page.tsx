import Link from "next/link";
import {
  getDashboardStats,
  getRecentMovements,
  getTopValueProducts,
} from "@/lib/queries";
import { getCurrencySymbol, getSettings } from "@/lib/settings";
import { StatTile, EmptyState, Badge, LinkButton, PageHeader } from "@/components/ui";
import { formatCents } from "@/lib/money";
import { movementDirection, formatDateTime } from "@/lib/format";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [stats, recent, top, symbol, settings, productCount] = await Promise.all([
    getDashboardStats(),
    getRecentMovements(10),
    getTopValueProducts(8),
    getCurrencySymbol(),
    getSettings(),
    prisma.product.count(),
  ]);

  if (productCount === 0) {
    return (
      <div>
        <PageHeader
          title={`${settings?.orgName ?? "stockstuff"} — Dashboard`}
          subtitle="At-a-glance health of your whole inventory."
        />
        <EmptyState
          title="No products yet"
          description="Add your first product to start receiving stock, tracking on-hand across locations, and seeing live inventory value here."
          action={<LinkButton href="/products/new">Add your first product</LinkButton>}
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={`${settings?.orgName ?? "stockstuff"} — Dashboard`}
        subtitle="Live computed analytics across every product and location."
        action={
          <div className="flex flex-wrap gap-2">
            <LinkButton href="/stock/receive">Receive</LinkButton>
            <LinkButton href="/stock/ship" variant="secondary">Ship</LinkButton>
            <LinkButton href="/stock/adjust" variant="secondary">Adjust</LinkButton>
            <LinkButton href="/stock/transfer" variant="secondary">Transfer</LinkButton>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatTile label="Active SKUs" value={String(stats.totalSkus)} />
        <StatTile label="On-hand value" value={formatCents(stats.totalValue, symbol)} />
        <StatTile label="Total units" value={stats.totalUnits.toLocaleString("en-US")} />
        <StatTile
          label="Low stock"
          value={String(stats.lowStockCount)}
          tone={stats.lowStockCount > 0 ? "warning" : "default"}
          hint={stats.lowStockCount > 0 ? "at/below reorder point" : "all healthy"}
        />
        <StatTile
          label="Out of stock"
          value={String(stats.outOfStockCount)}
          tone={stats.outOfStockCount > 0 ? "danger" : "default"}
        />
        <StatTile label="Open POs" value={String(stats.openPoCount)} hint={`${stats.supplierCount} suppliers`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="card lg:col-span-2">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold">Recent movements</h2>
            <Link href="/movements" className="text-xs font-medium text-accent hover:underline">
              View all →
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted">No stock movements yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px]">
                <thead>
                  <tr>
                    <th className="th">Type</th>
                    <th className="th">Product</th>
                    <th className="th">Qty</th>
                    <th className="th">From → To</th>
                    <th className="th">User</th>
                    <th className="th">When</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((m) => (
                    <tr key={m.id}>
                      <td className="td"><Badge status={m.type} /></td>
                      <td className="td">
                        <Link href={`/products/${m.productId}`} className="font-medium text-accent hover:underline">
                          {m.product.name}
                        </Link>
                        <div className="text-xs text-muted">{m.product.sku}</div>
                      </td>
                      <td className="td font-mono">{m.qty}</td>
                      <td className="td text-xs">{movementDirection(m)}</td>
                      <td className="td text-xs">{m.user.name}</td>
                      <td className="td text-xs text-muted">{formatDateTime(m.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card">
          <div className="border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold">Top value products</h2>
          </div>
          {top.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted">No valued stock yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {top.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                  <div className="min-w-0">
                    <Link href={`/products/${p.id}`} className="block truncate text-sm font-medium text-accent hover:underline">
                      {p.name}
                    </Link>
                    <span className="text-xs text-muted">
                      {p.totalOnHand} {p.unit} @ {formatCents(p.cost, symbol)}
                    </span>
                  </div>
                  <span className="shrink-0 text-sm font-semibold">{formatCents(p.value, symbol)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
