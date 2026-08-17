import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getCurrencySymbol } from "@/lib/settings";
import { formatCents } from "@/lib/money";
import {
  getLowStockReport,
  getValuationReport,
  getMovementSummary,
  type ValuationGroup,
} from "@/lib/queries";
import { EmptyState, PageHeader } from "@/components/ui";
import { ExportButtons } from "@/components/ExportButtons";
import { LowStockPoButton } from "./LowStockPoButton";
import { MovementSummaryFilter } from "./MovementSummaryFilter";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "low-stock", label: "Low-stock / reorder" },
  { key: "valuation", label: "Valuation" },
  { key: "movement", label: "Movement summary" },
];

function TabNav({ active }: { active: string }) {
  return (
    <div className="mb-4 flex flex-wrap gap-1 rounded-lg border border-border bg-surface p-1">
      {TABS.map((t) => (
        <Link
          key={t.key}
          href={`/reports?tab=${t.key}`}
          className={`rounded-md px-4 py-2 text-sm font-medium transition-colors ${
            active === t.key ? "bg-accent text-accent-foreground" : "text-foreground/75 hover:bg-surface-2"
          }`}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const sp = await searchParams;
  const tab = typeof sp.tab === "string" ? sp.tab : "low-stock";
  const symbol = await getCurrencySymbol();

  return (
    <div>
      <PageHeader title="Reports" subtitle="The reports other tools paywall — free and exportable here." />
      <TabNav active={tab} />

      {tab === "valuation" ? (
        <ValuationReport symbol={symbol} group={(typeof sp.group === "string" ? sp.group : "product") as ValuationGroup} />
      ) : tab === "movement" ? (
        <MovementReport
          from={typeof sp.from === "string" ? sp.from : ""}
          to={typeof sp.to === "string" ? sp.to : ""}
        />
      ) : (
        <LowStockReport symbol={symbol} canCreatePo={true} isStaffOrAdmin={user.role === "admin" || user.role === "staff"} />
      )}
    </div>
  );
}

async function LowStockReport({
  symbol,
  isStaffOrAdmin,
}: {
  symbol: string;
  canCreatePo: boolean;
  isStaffOrAdmin: boolean;
}) {
  const rows = await getLowStockReport();

  if (rows.length === 0) {
    return <EmptyState title="Nothing below reorder point" description="Every product with a reorder point is at healthy stock." />;
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <ExportButtons baseHref="/api/export?type=low-stock" />
        {isStaffOrAdmin ? <LowStockPoButton /> : null}
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px]">
          <thead>
            <tr>
              <th className="th">SKU</th>
              <th className="th">Product</th>
              <th className="th text-right">On-hand</th>
              <th className="th text-right">Reorder pt</th>
              <th className="th text-right">Reorder qty</th>
              <th className="th text-right">Suggested</th>
              <th className="th">Preferred supplier</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="td font-mono text-xs">{r.sku}</td>
                <td className="td"><Link href={`/products/${r.id}`} className="text-accent hover:underline">{r.name}</Link></td>
                <td className="td text-right font-mono text-warning">{r.onHand}</td>
                <td className="td text-right font-mono">{r.reorderPoint}</td>
                <td className="td text-right font-mono">{r.reorderQty}</td>
                <td className="td text-right font-mono font-semibold">{r.suggested}</td>
                <td className="td text-sm">{r.preferredSupplierName ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">Values shown at weighted-average cost ({symbol}).</p>
    </div>
  );
}

async function ValuationReport({ symbol, group }: { symbol: string; group: ValuationGroup }) {
  const { rows, totalUnits, totalValue } = await getValuationReport(group);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-lg border border-border bg-surface p-1">
          {(["product", "category", "location"] as ValuationGroup[]).map((g) => (
            <Link
              key={g}
              href={`/reports?tab=valuation&group=${g}`}
              className={`rounded-md px-3 py-1.5 text-sm font-medium capitalize ${
                group === g ? "bg-accent text-accent-foreground" : "text-foreground/75 hover:bg-surface-2"
              }`}
            >
              {g}
            </Link>
          ))}
        </div>
        <ExportButtons baseHref={`/api/export?type=valuation&group=${group}`} />
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No valued stock" description="Receive stock to see inventory valuation." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[560px]">
            <thead>
              <tr>
                <th className="th capitalize">{group}</th>
                <th className="th text-right">Units</th>
                <th className="th text-right">Value</th>
                <th className="th text-right">% of total</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key}>
                  <td className="td text-sm">{r.label}</td>
                  <td className="td text-right font-mono">{r.units}</td>
                  <td className="td text-right font-mono">{formatCents(r.value, symbol)}</td>
                  <td className="td text-right font-mono text-xs text-muted">
                    {totalValue > 0 ? ((r.value / totalValue) * 100).toFixed(1) : "0.0"}%
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-border font-semibold">
                <td className="td">Total</td>
                <td className="td text-right font-mono">{totalUnits}</td>
                <td className="td text-right font-mono">{formatCents(totalValue, symbol)}</td>
                <td className="td text-right font-mono text-xs">100%</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}

async function MovementReport({ from, to }: { from: string; to: string }) {
  const fromDate = from ? new Date(from) : undefined;
  let toDate: Date | undefined;
  if (to) {
    toDate = new Date(to);
    toDate.setUTCHours(23, 59, 59, 999);
  }
  const { rows, totalCount } = await getMovementSummary(fromDate, toDate);

  const exportParams = new URLSearchParams({ type: "movement-summary" });
  if (from) exportParams.set("from", from);
  if (to) exportParams.set("to", to);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <MovementSummaryFilter from={from} to={to} />
        <ExportButtons baseHref={`/api/export?${exportParams.toString()}`} />
      </div>

      {totalCount === 0 ? (
        <EmptyState title="No movements in range" description="No stock movements match the selected date range." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[560px]">
            <thead>
              <tr>
                <th className="th">Type</th>
                <th className="th text-right">Count</th>
                <th className="th text-right">Qty in</th>
                <th className="th text-right">Qty out</th>
                <th className="th text-right">Net</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.type}>
                  <td className="td capitalize">{r.type}</td>
                  <td className="td text-right font-mono">{r.count}</td>
                  <td className="td text-right font-mono text-success">{r.inQty}</td>
                  <td className="td text-right font-mono text-danger">{r.outQty}</td>
                  <td className="td text-right font-mono font-semibold">{r.net > 0 ? "+" : ""}{r.net}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-border font-semibold">
                <td className="td">Total movements</td>
                <td className="td text-right font-mono">{totalCount}</td>
                <td className="td" colSpan={3}></td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
