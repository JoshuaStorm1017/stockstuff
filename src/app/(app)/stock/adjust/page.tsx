import { loadStockFormData } from "@/lib/stockFormData";
import { AdjustForm } from "../AdjustForm";
import { stockPrereqNotice } from "../StockEmpty";

export const dynamic = "force-dynamic";

export default async function AdjustPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const data = await loadStockFormData();
  const sp = await searchParams;
  const defaultProductId = typeof sp.product === "string" ? sp.product : undefined;

  const notice = stockPrereqNotice(data);
  if (notice) return notice;

  return (
    <div>
      <p className="mb-4 text-sm text-muted">
        Correct on-hand to a counted quantity. The signed difference is written as an adjust movement.
      </p>
      <AdjustForm data={data} defaultProductId={defaultProductId} />
    </div>
  );
}
