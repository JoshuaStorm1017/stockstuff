import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getCurrencySymbol } from "@/lib/settings";
import { formatCents } from "@/lib/money";
import {
  inventoryValue,
  isLowStock,
  isOutOfStock,
  suggestedOrderQty,
} from "@/lib/inventory";
import { Badge, LinkButton, PageHeader } from "@/components/ui";
import { ConfirmButton } from "@/components/ConfirmButton";
import { setProductStatusAction, deleteProductAction } from "@/actions/products";
import { movementDirection, formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

const FLASH: Record<string, string> = {
  received: "Stock received.",
  shipped: "Stock shipped.",
  adjusted: "Stock adjusted.",
  transferred: "Stock transferred.",
  "archived-in-use": "Product had history, so it was archived instead of deleted.",
};

export default async function ProductDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const flash = typeof sp.flash === "string" ? FLASH[sp.flash] : undefined;

  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      category: true,
      preferredSupplier: true,
      stockLevels: { include: { location: true }, orderBy: { location: { name: "asc" } } },
      movements: {
        include: { fromLocation: true, toLocation: true, user: true },
        orderBy: { createdAt: "desc" },
        take: 50,
      },
    },
  });
  if (!product) notFound();

  const symbol = await getCurrencySymbol();
  const totalOnHand = product.stockLevels.reduce((s, l) => s + l.onHand, 0);
  const value = inventoryValue(totalOnHand, product.cost);
  const low = isLowStock(totalOnHand, product.reorderPoint);
  const out = product.status === "active" && isOutOfStock(totalOnHand);
  const suggested = suggestedOrderQty(totalOnHand, product.reorderPoint, product.reorderQty);

  const qp = `?product=${product.id}`;

  return (
    <div>
      {flash ? (
        <p className="mb-4 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">
          {flash}
        </p>
      ) : null}

      <PageHeader
        title={product.name}
        subtitle={`SKU ${product.sku}${product.barcode ? ` · barcode ${product.barcode}` : ""}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge status={product.status} />
            {low ? <Badge status="low" /> : null}
            {out ? <Badge status="out" /> : null}
            {user.role === "admin" ? (
              <>
                <LinkButton href={`/products/${product.id}/edit`} variant="secondary">Edit</LinkButton>
                <form action={setProductStatusAction.bind(null, product.id, product.status === "active" ? "archived" : "active")}>
                  <ConfirmButton confirm={`${product.status === "active" ? "Archive" : "Reactivate"} this product?`}>
                    {product.status === "active" ? "Archive" : "Reactivate"}
                  </ConfirmButton>
                </form>
                <form action={deleteProductAction.bind(null, product.id)}>
                  <ConfirmButton variant="danger" confirm="Delete this product? If it has history it will be archived instead.">
                    Delete
                  </ConfirmButton>
                </form>
              </>
            ) : null}
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs uppercase text-muted">Total on-hand</p>
          <p className="mt-1 text-2xl font-bold">{totalOnHand} <span className="text-sm font-normal text-muted">{product.unit}</span></p>
        </div>
        <div className="card p-4">
          <p className="text-xs uppercase text-muted">Weighted-avg cost</p>
          <p className="mt-1 text-2xl font-bold">{formatCents(product.cost, symbol)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs uppercase text-muted">Inventory value</p>
          <p className="mt-1 text-2xl font-bold">{formatCents(value, symbol)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs uppercase text-muted">Sell price</p>
          <p className="mt-1 text-2xl font-bold">{formatCents(product.price, symbol)}</p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <div className="card p-4">
            <h2 className="text-sm font-semibold">Reorder</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Reorder point</dt><dd>{product.reorderPoint}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Reorder qty</dt><dd>{product.reorderQty}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Preferred supplier</dt><dd>{product.preferredSupplier?.name ?? "—"}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Category</dt><dd>{product.category?.name ?? "—"}</dd></div>
              {low ? (
                <div className="flex justify-between border-t border-border pt-2 font-medium text-warning">
                  <dt>Suggested order</dt><dd>{suggested} {product.unit}</dd>
                </div>
              ) : null}
            </dl>
          </div>

          <div className="card mt-4 p-4">
            <h2 className="text-sm font-semibold">Quick actions</h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <LinkButton href={`/stock/receive${qp}`} variant="secondary">Receive</LinkButton>
              <LinkButton href={`/stock/ship${qp}`} variant="secondary">Ship</LinkButton>
              <LinkButton href={`/stock/adjust${qp}`} variant="secondary">Adjust</LinkButton>
              <LinkButton href={`/stock/transfer${qp}`} variant="secondary">Transfer</LinkButton>
            </div>
          </div>

          <div className="card mt-4 p-4">
            <h2 className="text-sm font-semibold">Stock by location</h2>
            {product.stockLevels.length === 0 ? (
              <p className="mt-3 text-sm text-muted">No stock in any location yet.</p>
            ) : (
              <table className="mt-3 w-full">
                <tbody>
                  {product.stockLevels.map((l) => (
                    <tr key={l.id}>
                      <td className="td px-0">
                        <Link href={`/locations/${l.locationId}`} className="text-accent hover:underline">
                          {l.location.name}
                        </Link>
                      </td>
                      <td className="td px-0 text-right font-mono">{l.onHand}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold">Movement history</h2>
              <Link href={`/movements?product=${product.id}`} className="text-xs font-medium text-accent hover:underline">
                Full ledger →
              </Link>
            </div>
            {product.movements.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted">No stock movements yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px]">
                  <thead>
                    <tr>
                      <th className="th">Type</th>
                      <th className="th text-right">Qty</th>
                      <th className="th">From → To</th>
                      <th className="th">Ref</th>
                      <th className="th">User</th>
                      <th className="th">When</th>
                    </tr>
                  </thead>
                  <tbody>
                    {product.movements.map((m) => (
                      <tr key={m.id}>
                        <td className="td"><Badge status={m.type} /></td>
                        <td className="td text-right font-mono">{m.qty}</td>
                        <td className="td text-xs">{movementDirection(m)}</td>
                        <td className="td text-xs">{m.reference ?? "—"}</td>
                        <td className="td text-xs">{m.user.name}</td>
                        <td className="td text-xs text-muted">{formatDateTime(m.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
