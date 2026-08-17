import Link from "next/link";
import { prisma } from "@/lib/db";
import { getProductsWithStock, type ProductWithStock } from "@/lib/queries";
import { getCurrencySymbol } from "@/lib/settings";
import { requireUser } from "@/lib/auth";
import { formatCents } from "@/lib/money";
import { Badge, EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { ExportButtons } from "@/components/ExportButtons";
import { ProductsFilterBar } from "./ProductsFilterBar";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

function sortProducts(list: ProductWithStock[], sort: string, dir: string) {
  const mult = dir === "desc" ? -1 : 1;
  const sorted = [...list];
  sorted.sort((a, b) => {
    switch (sort) {
      case "sku":
        return a.sku.localeCompare(b.sku) * mult;
      case "onHand":
        return (a.totalOnHand - b.totalOnHand) * mult;
      case "value":
        return (a.value - b.value) * mult;
      case "updated":
        return (a.updatedAt.getTime() - b.updatedAt.getTime()) * mult;
      default:
        return a.name.localeCompare(b.name) * mult;
    }
  });
  return sorted;
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim();
  const category = typeof sp.category === "string" ? sp.category : "";
  const status = typeof sp.status === "string" ? sp.status : "active";
  const low = sp.low === "1";
  const sort = typeof sp.sort === "string" ? sp.sort : "name";
  const dir = typeof sp.dir === "string" ? sp.dir : "asc";
  const page = Math.max(1, Number(sp.page) || 1);

  const [all, categories, symbol] = await Promise.all([
    getProductsWithStock(),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
    getCurrencySymbol(),
  ]);

  const totalCatalog = all.length;

  let filtered = all;
  if (status !== "all") filtered = filtered.filter((p) => p.status === status);
  if (category) filtered = filtered.filter((p) => p.categoryId === category);
  if (low) filtered = filtered.filter((p) => p.low);
  if (q) {
    const needle = q.toLowerCase();
    filtered = filtered.filter(
      (p) =>
        p.name.toLowerCase().includes(needle) ||
        p.sku.toLowerCase().includes(needle) ||
        (p.barcode ?? "").toLowerCase().includes(needle),
    );
  }
  filtered = sortProducts(filtered, sort, dir);

  const total = filtered.length;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const clampedPage = Math.min(page, pageCount);
  const rows = filtered.slice((clampedPage - 1) * PAGE_SIZE, clampedPage * PAGE_SIZE);

  const exportParams = new URLSearchParams();
  exportParams.set("type", "products");
  if (q) exportParams.set("q", q);
  if (category) exportParams.set("category", category);
  if (status) exportParams.set("status", status);
  if (low) exportParams.set("low", "1");

  function pageHref(p: number) {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (category) params.set("category", category);
    if (status !== "active") params.set("status", status);
    if (low) params.set("low", "1");
    if (sort !== "name") params.set("sort", sort);
    if (dir !== "asc") params.set("dir", dir);
    params.set("page", String(p));
    return `/products?${params.toString()}`;
  }

  return (
    <div>
      <PageHeader
        title="Products"
        subtitle={`${totalCatalog} in catalog · ${total} matching`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <ExportButtons baseHref={`/api/export?${exportParams.toString()}`} />
            {user.role === "admin" ? <LinkButton href="/products/new">New product</LinkButton> : null}
          </div>
        }
      />

      <ProductsFilterBar
        categories={categories}
        current={{ q, category, status, low, sort, dir }}
      />

      {totalCatalog === 0 ? (
        <EmptyState
          title="No products yet"
          description="Your catalog is empty. Create a product to start tracking stock."
          action={user.role === "admin" ? <LinkButton href="/products/new">New product</LinkButton> : undefined}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No matching products"
          description="No products match your current search and filters. Try clearing them."
          action={<LinkButton href="/products" variant="secondary">Clear filters</LinkButton>}
        />
      ) : (
        <>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[860px]">
              <thead>
                <tr>
                  <th className="th">SKU</th>
                  <th className="th">Name</th>
                  <th className="th">Category</th>
                  <th className="th text-right">On-hand</th>
                  <th className="th text-right">Cost</th>
                  <th className="th text-right">Value</th>
                  <th className="th">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id}>
                    <td className="td font-mono text-xs">{p.sku}</td>
                    <td className="td">
                      <Link href={`/products/${p.id}`} className="font-medium text-accent hover:underline">
                        {p.name}
                      </Link>
                      <div className="flex gap-1">
                        {p.low ? <Badge status="low" /> : null}
                        {p.out ? <Badge status="out" /> : null}
                      </div>
                    </td>
                    <td className="td text-sm">{p.categoryName ?? "—"}</td>
                    <td className="td text-right font-mono">
                      {p.totalOnHand} <span className="text-xs text-muted">{p.unit}</span>
                    </td>
                    <td className="td text-right font-mono">{formatCents(p.cost, symbol)}</td>
                    <td className="td text-right font-mono">{formatCents(p.value, symbol)}</td>
                    <td className="td"><Badge status={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pageCount > 1 ? (
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-muted">
                Page {clampedPage} of {pageCount}
              </span>
              <div className="flex gap-2">
                {clampedPage > 1 ? (
                  <Link href={pageHref(clampedPage - 1)} className="rounded-lg border border-border px-3 py-1.5 hover:bg-surface-2">
                    Previous
                  </Link>
                ) : null}
                {clampedPage < pageCount ? (
                  <Link href={pageHref(clampedPage + 1)} className="rounded-lg border border-border px-3 py-1.5 hover:bg-surface-2">
                    Next
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
