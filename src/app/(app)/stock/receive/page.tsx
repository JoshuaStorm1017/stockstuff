import { loadStockFormData } from "@/lib/stockFormData";
import { ReceiveForm } from "../ReceiveForm";
import { stockPrereqNotice } from "../StockEmpty";

export const dynamic = "force-dynamic";

export default async function ReceivePage({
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
        Add stock into a location. Recomputes the product&apos;s weighted-average cost.
      </p>
      <ReceiveForm data={data} defaultProductId={defaultProductId} />
    </div>
  );
}
