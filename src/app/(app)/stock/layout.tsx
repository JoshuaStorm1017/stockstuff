import Link from "next/link";
import { StockTabs } from "./StockTabs";
import { PageHeader } from "@/components/ui";

export default function StockLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Stock operations"
        subtitle="Every action writes an immutable, attributed movement to the ledger."
        action={
          <Link href="/movements" className="text-sm font-medium text-accent hover:underline">
            View ledger →
          </Link>
        }
      />
      <StockTabs />
      <div className="card mt-4 p-6">{children}</div>
    </div>
  );
}
