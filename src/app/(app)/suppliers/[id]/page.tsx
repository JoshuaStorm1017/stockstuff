import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getCurrencySymbol } from "@/lib/settings";
import { formatCents } from "@/lib/money";
import { poTotalCost } from "@/lib/po";
import { Badge, PageHeader } from "@/components/ui";
import { DeleteButton } from "@/components/DeleteButton";
import { SupplierForm } from "../SupplierForm";
import { updateSupplierAction, deleteSupplierAction } from "@/actions/suppliers";
import type { ActionState } from "@/lib/action";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function SupplierDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;

  const supplier = await prisma.supplier.findUnique({
    where: { id },
    include: {
      products: { where: { status: "active" }, orderBy: { name: "asc" } },
      purchaseOrders: {
        include: { lines: true },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!supplier) notFound();
  const symbol = await getCurrencySymbol();
  const isAdmin = user.role === "admin";
  const boundUpdate = updateSupplierAction.bind(null, supplier.id);

  return (
    <div>
      <PageHeader
        title={supplier.name}
        subtitle={supplier.terms ? `Terms: ${supplier.terms}` : undefined}
        action={<Badge status={supplier.active ? "active" : "archived"} />}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="card p-4">
            <h2 className="text-sm font-semibold">Contact</h2>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div><dt className="text-muted">Name</dt><dd>{supplier.contactName ?? "—"}</dd></div>
              <div><dt className="text-muted">Email</dt><dd>{supplier.contactEmail ?? "—"}</dd></div>
              <div><dt className="text-muted">Phone</dt><dd>{supplier.contactPhone ?? "—"}</dd></div>
              <div><dt className="text-muted">Terms</dt><dd>{supplier.terms ?? "—"}</dd></div>
            </dl>
          </div>

          <div className="card mt-6">
            <div className="border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold">Purchase orders ({supplier.purchaseOrders.length})</h2>
            </div>
            {supplier.purchaseOrders.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted">No purchase orders yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px]">
                  <thead>
                    <tr>
                      <th className="th">PO</th>
                      <th className="th">Status</th>
                      <th className="th">Expected</th>
                      <th className="th text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {supplier.purchaseOrders.map((po) => (
                      <tr key={po.id}>
                        <td className="td">
                          <Link href={`/purchase-orders/${po.id}`} className="font-medium text-accent hover:underline">{po.number}</Link>
                        </td>
                        <td className="td"><Badge status={po.status} /></td>
                        <td className="td text-sm">{formatDate(po.expectedDate)}</td>
                        <td className="td text-right font-mono">{formatCents(poTotalCost(po.lines), symbol)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card mt-6">
            <div className="border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold">Products with this preferred supplier ({supplier.products.length})</h2>
            </div>
            {supplier.products.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted">No products prefer this supplier.</p>
            ) : (
              <ul className="divide-y divide-border">
                {supplier.products.map((p) => (
                  <li key={p.id} className="px-4 py-2.5 text-sm">
                    <Link href={`/products/${p.id}`} className="text-accent hover:underline">{p.name}</Link>
                    <span className="ml-2 text-xs text-muted">{p.sku}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {isAdmin ? (
          <div className="lg:col-span-1">
            <div className="card p-4">
              <h2 className="text-sm font-semibold">Edit supplier</h2>
              <div className="mt-4">
                <SupplierForm
                  action={boundUpdate}
                  submitLabel="Save changes"
                  values={{
                    name: supplier.name,
                    contactName: supplier.contactName ?? "",
                    contactEmail: supplier.contactEmail ?? "",
                    contactPhone: supplier.contactPhone ?? "",
                    terms: supplier.terms ?? "",
                    active: supplier.active,
                  }}
                />
              </div>
            </div>
            <div className="card mt-4 p-4">
              <h2 className="text-sm font-semibold text-danger">Danger zone</h2>
              <p className="mt-2 text-xs text-muted">
                Suppliers referenced by any PO are deactivated instead of deleted, preserving history.
              </p>
              <div className="mt-3">
                <DeleteButton
                  action={async (): Promise<ActionState> => {
                    "use server";
                    return deleteSupplierAction(supplier.id);
                  }}
                  confirm="Delete this supplier?"
                  label="Delete supplier"
                />
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
