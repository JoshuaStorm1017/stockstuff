import { loadStockFormData } from "@/lib/stockFormData";
import { ShipForm } from "../ShipForm";
import { stockPrereqNotice } from "../StockEmpty";

export const dynamic = "force-dynamic";

export default async function ShipPage({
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
        Remove stock from a location (sale, consumption, or scrap out).
      </p>
      <ShipForm data={data} defaultProductId={defaultProductId} />
    </div>
  );
}
