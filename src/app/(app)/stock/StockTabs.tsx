"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/stock/receive", label: "Receive" },
  { href: "/stock/ship", label: "Ship" },
  { href: "/stock/adjust", label: "Adjust" },
  { href: "/stock/transfer", label: "Transfer" },
];

export function StockTabs() {
  const pathname = usePathname();
  return (
    <div className="flex flex-wrap gap-1 rounded-lg border border-border bg-surface p-1">
      {TABS.map((t) => {
        const active = pathname.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`flex-1 rounded-md px-3 py-2 text-center text-sm font-medium transition-colors ${
              active ? "bg-accent text-accent-foreground" : "text-foreground/75 hover:bg-surface-2"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}
