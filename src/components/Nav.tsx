"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { SessionUser } from "@/lib/auth";
import { SignOutButton } from "./SignOutButton";

const LINKS: { href: string; label: string; adminOnly?: boolean }[] = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/products", label: "Products" },
  { href: "/stock/receive", label: "Stock" },
  { href: "/locations", label: "Locations" },
  { href: "/suppliers", label: "Suppliers" },
  { href: "/purchase-orders", label: "Purchase Orders" },
  { href: "/movements", label: "Movements" },
  { href: "/reports", label: "Reports" },
  { href: "/admin/categories", label: "Categories", adminOnly: true },
  { href: "/admin/users", label: "Users", adminOnly: true },
  { href: "/admin/settings", label: "Settings", adminOnly: true },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/stock/receive") return pathname.startsWith("/stock");
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(href + "/");
}

export function Nav({ user }: { user: SessionUser }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const links = LINKS.filter((l) => !l.adminOnly || user.role === "admin");

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-surface/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-2">
          <Link href="/dashboard" className="text-lg font-bold text-accent">
            stockstuff
          </Link>
        </div>
        <nav className="hidden flex-1 flex-wrap items-center gap-1 lg:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                isActive(pathname, l.href)
                  ? "bg-accent/10 text-accent"
                  : "text-foreground/75 hover:bg-surface-2 hover:text-foreground"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <div className="hidden text-right text-sm sm:block">
            <p className="font-medium text-foreground">{user.name}</p>
            <p className="text-xs text-muted capitalize">{user.role}</p>
          </div>
          <SignOutButton />
          <button
            type="button"
            aria-label="Toggle navigation"
            onClick={() => setOpen((o) => !o)}
            className="rounded-lg border border-border px-3 py-1.5 text-sm lg:hidden"
          >
            Menu
          </button>
        </div>
      </div>
      {open ? (
        <nav className="flex flex-col gap-1 border-t border-border px-4 py-2 lg:hidden">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className={`rounded-lg px-3 py-2 text-sm font-medium ${
                isActive(pathname, l.href)
                  ? "bg-accent/10 text-accent"
                  : "text-foreground/75 hover:bg-surface-2"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      ) : null}
    </header>
  );
}
