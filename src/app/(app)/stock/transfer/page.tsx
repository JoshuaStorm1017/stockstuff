import { loadStockFormData } from "@/lib/stockFormData";
import { TransferForm } from "../TransferForm";
import { stockPrereqNotice } from "../StockEmpty";

export const dynamic = "force-dynamic";

export default async function TransferPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const data = await loadStockFormData();
  const sp = await searchParams;
  const defaultProductId = typeof sp.product === "string" ? sp.product : undefined;

  const notice = stockPrereqNotice(data, true);
  if (notice) return notice;

  return (
    <div>
      <p className="mb-4 text-sm text-muted">
        Move stock between two locations in a single ledger entry.
      </p>
      <TransferForm data={data} defaultProductId={defaultProductId} />
    </div>
  );
}
