import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getCurrencySymbol } from "@/lib/settings";
import { formatCents } from "@/lib/money";
import { extendedValue } from "@/lib/money";
import {
  canClose,
  canEditLines,
  canMarkOrdered,
  canReceive,
  lineOutstanding,
  poReceivedCost,
  poStatusLabel,
  poTotalCost,
} from "@/lib/po";
import { Badge, PageHeader } from "@/components/ui";
import { ConfirmButton } from "@/components/ConfirmButton";
import { DeleteButton } from "@/components/DeleteButton";
import { formatDate, formatDateTime } from "@/lib/format";
import {
  closePoAction,
  deletePoAction,
  markOrderedAction,
  removePoLineAction,
} from "@/actions/purchaseOrders";
import { AddLineForm } from "./AddLineForm";
import { ReceivePoForm } from "./ReceivePoForm";
import type { ActionState } from "@/lib/action";

export const dynamic = "force-dynamic";

export default async function PurchaseOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  const { id } = await params;

  const po = await prisma.purchaseOrder.findUnique({
    where: { id },
    include: {
      supplier: true,
      createdBy: true,
      lines: { include: { product: true }, orderBy: { id: "asc" } },
    },
  });
  if (!po) notFound();

  const [symbol, locations, allProducts, receipts, settings] = await Promise.all([
    getCurrencySymbol(),
    prisma.location.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.product.findMany({
      where: { status: "active" },
      orderBy: { name: "asc" },
      select: { id: true, sku: true, name: true, barcode: true, unit: true },
    }),
    prisma.stockMovement.findMany({
      where: { purchaseOrderId: po.id },
      include: { product: true, toLocation: true, user: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.settings.findUnique({ where: { id: 1 } }),
  ]);

  const total = poTotalCost(po.lines);
  const received = poReceivedCost(po.lines);
  const editable = canEditLines(po.status);
  const receivable = canReceive(po.status);
  const markable = canMarkOrdered(po.status);
  const closable = canClose(po.status);
  const deletable = po.status === "draft";

  return (
    <div>
      <PageHeader
        title={po.number}
        subtitle={`${po.supplier.name} · created by ${po.createdBy.name}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge status={po.status} />
            <Link href="/purchase-orders" className="text-sm text-accent hover:underline">
              ← All POs
            </Link>
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs uppercase text-muted">Status</p>
          <p className="mt-1 text-lg font-bold">{poStatusLabel(po.status)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs uppercase text-muted">Expected date</p>
          <p className="mt-1 text-lg font-bold">{formatDate(po.expectedDate)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs uppercase text-muted">Order total</p>
          <p className="mt-1 text-lg font-bold">{formatCents(total, symbol)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs uppercase text-muted">Received value</p>
          <p className="mt-1 text-lg font-bold">{formatCents(received, symbol)}</p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 flex flex-col gap-6">
          <div className="card">
            <div className="border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold">Line items</h2>
            </div>
            {po.lines.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted">
                No lines yet. {editable ? "Add one below." : ""}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px]">
                  <thead>
                    <tr>
                      <th className="th">Product</th>
                      <th className="th text-right">Ordered</th>
                      <th className="th text-right">Received</th>
                      <th className="th text-right">Outstanding</th>
                      <th className="th text-right">Unit cost</th>
                      <th className="th text-right">Line total</th>
                      {editable ? <th className="th" /> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {po.lines.map((line) => (
                      <tr key={line.id}>
                        <td className="td">
                          <Link href={`/products/${line.productId}`} className="font-medium text-accent hover:underline">
                            {line.product.name}
                          </Link>
                          <div className="text-xs text-muted">{line.product.sku}</div>
                        </td>
                        <td className="td text-right font-mono">{line.orderedQty}</td>
                        <td className="td text-right font-mono">{line.receivedQty}</td>
                        <td className="td text-right font-mono">{lineOutstanding(line)}</td>
                        <td className="td text-right font-mono">{formatCents(line.unitCost, symbol)}</td>
                        <td className="td text-right font-mono">
                          {formatCents(extendedValue(line.orderedQty, line.unitCost), symbol)}
                        </td>
                        {editable ? (
                          <td className="td text-right">
                            <form
                              action={async (): Promise<void> => {
                                "use server";
                                await removePoLineAction(po.id, line.id);
                              }}
                            >
                              <ConfirmButton variant="danger" confirm="Remove this line?" className="px-2 py-1 text-xs">
                                Remove
                              </ConfirmButton>
                            </form>
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {editable ? (
              <div className="border-t border-border p-4">
                <h3 className="mb-3 text-sm font-semibold">Add line</h3>
                <AddLineForm poId={po.id} products={allProducts} />
              </div>
            ) : null}
          </div>

          {receivable ? (
            <div className="card p-4">
              <h2 className="mb-3 text-sm font-semibold">Receive against this PO</h2>
              <ReceivePoForm
                poId={po.id}
                lines={po.lines}
                locations={locations}
                defaultLocationId={settings?.defaultReceiveLocationId ?? undefined}
                symbol={symbol}
              />
            </div>
          ) : null}

          <div className="card">
            <div className="border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold">Receipt history</h2>
            </div>
            {receipts.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted">No receipts recorded against this PO yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px]">
                  <thead>
                    <tr>
                      <th className="th">Product</th>
                      <th className="th text-right">Qty</th>
                      <th className="th">Destination</th>
                      <th className="th">User</th>
                      <th className="th">When</th>
                    </tr>
                  </thead>
                  <tbody>
                    {receipts.map((r) => (
                      <tr key={r.id}>
                        <td className="td text-sm">{r.product.name}</td>
                        <td className="td text-right font-mono">{r.qty}</td>
                        <td className="td text-sm">{r.toLocation?.name ?? "—"}</td>
                        <td className="td text-xs">{r.user.name}</td>
                        <td className="td text-xs text-muted">{formatDateTime(r.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-1 flex flex-col gap-4">
          <div className="card p-4">
            <h2 className="text-sm font-semibold">Details</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Supplier</dt>
                <dd>
                  <Link href={`/suppliers/${po.supplierId}`} className="text-accent hover:underline">
                    {po.supplier.name}
                  </Link>
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Reference</dt>
                <dd>{po.reference ?? "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Ordered</dt>
                <dd>{formatDate(po.orderedAt)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Closed</dt>
                <dd>{formatDate(po.closedAt)}</dd>
              </div>
              {po.note ? (
                <div className="border-t border-border pt-2">
                  <dt className="text-muted">Note</dt>
                  <dd className="mt-1">{po.note}</dd>
                </div>
              ) : null}
            </dl>
          </div>

          <div className="card p-4">
            <h2 className="text-sm font-semibold">Actions</h2>
            <div className="mt-3 flex flex-col gap-2">
              {markable ? (
                <form
                  action={async (): Promise<void> => {
                    "use server";
                    await markOrderedAction(po.id);
                  }}
                >
                  <ConfirmButton
                    variant="primary"
                    confirm="Mark this PO as ordered? The supplier will be locked."
                    className="w-full"
                  >
                    Mark ordered
                  </ConfirmButton>
                </form>
              ) : null}
              {closable ? (
                <form
                  action={async (): Promise<void> => {
                    "use server";
                    await closePoAction(po.id);
                  }}
                >
                  <ConfirmButton
                    variant="secondary"
                    confirm="Close this PO? Any remaining outstanding qty will be left un-received."
                    className="w-full"
                  >
                    Close PO
                  </ConfirmButton>
                </form>
              ) : null}
              {deletable ? (
                <DeleteButton
                  action={async (): Promise<ActionState> => {
                    "use server";
                    return deletePoAction(po.id);
                  }}
                  confirm="Delete this draft PO? This cannot be undone."
                  label="Delete PO"
                />
              ) : null}
              {!markable && !closable && !deletable ? (
                <p className="text-xs text-muted">This PO is closed — no further actions available.</p>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
