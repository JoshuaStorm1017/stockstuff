import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getCurrencySymbol } from "@/lib/settings";
import { formatCents } from "@/lib/money";
import { inventoryValue } from "@/lib/inventory";
import { Badge, PageHeader } from "@/components/ui";
import { DeleteButton } from "@/components/DeleteButton";
import { LocationForm } from "../LocationForm";
import { updateLocationAction, deleteLocationAction } from "@/actions/locations";
import type { ActionState } from "@/lib/action";
import { movementDirection, formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function LocationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;

  const location = await prisma.location.findUnique({
    where: { id },
    include: {
      stockLevels: {
        where: { NOT: { onHand: 0 } },
        include: { product: true },
        orderBy: { product: { name: "asc" } },
      },
    },
  });
  if (!location) notFound();

  const [symbol, movements] = await Promise.all([
    getCurrencySymbol(),
    prisma.stockMovement.findMany({
      where: { OR: [{ fromLocationId: id }, { toLocationId: id }] },
      include: { product: true, fromLocation: true, toLocation: true, user: true },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);

  const value = location.stockLevels.reduce((s, sl) => s + inventoryValue(sl.onHand, sl.product.cost), 0);
  const isAdmin = user.role === "admin";
  const boundUpdate = updateLocationAction.bind(null, location.id);

  return (
    <div>
      <PageHeader
        title={location.name}
        subtitle={location.address ?? undefined}
        action={<Badge status={location.active ? "active" : "archived"} />}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold">On-hand at this location</h2>
              <span className="text-sm font-semibold">{formatCents(value, symbol)}</span>
            </div>
            {location.stockLevels.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted">Nothing on hand here.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px]">
                  <thead>
                    <tr>
                      <th className="th">Product</th>
                      <th className="th text-right">On-hand</th>
                      <th className="th text-right">Cost</th>
                      <th className="th text-right">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {location.stockLevels.map((sl) => (
                      <tr key={sl.id}>
                        <td className="td">
                          <Link href={`/products/${sl.productId}`} className="text-accent hover:underline">{sl.product.name}</Link>
                          <div className="text-xs text-muted">{sl.product.sku}</div>
                        </td>
                        <td className="td text-right font-mono">{sl.onHand}</td>
                        <td className="td text-right font-mono">{formatCents(sl.product.cost, symbol)}</td>
                        <td className="td text-right font-mono">{formatCents(inventoryValue(sl.onHand, sl.product.cost), symbol)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card mt-6">
            <div className="border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold">Recent movements in/out</h2>
            </div>
            {movements.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted">No movements yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px]">
                  <thead>
                    <tr>
                      <th className="th">Type</th>
                      <th className="th">Product</th>
                      <th className="th text-right">Qty</th>
                      <th className="th">From → To</th>
                      <th className="th">When</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movements.map((m) => (
                      <tr key={m.id}>
                        <td className="td"><Badge status={m.type} /></td>
                        <td className="td text-sm">{m.product.name}</td>
                        <td className="td text-right font-mono">{m.qty}</td>
                        <td className="td text-xs">{movementDirection(m)}</td>
                        <td className="td text-xs text-muted">{formatDateTime(m.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {isAdmin ? (
          <div className="lg:col-span-1">
            <div className="card p-4">
              <h2 className="text-sm font-semibold">Edit location</h2>
              <div className="mt-4">
                <LocationForm
                  action={boundUpdate}
                  submitLabel="Save changes"
                  values={{ name: location.name, address: location.address ?? "", active: location.active }}
                />
              </div>
            </div>
            <div className="card mt-4 p-4">
              <h2 className="text-sm font-semibold text-danger">Danger zone</h2>
              <p className="mt-2 text-xs text-muted">
                Deleting is blocked while stock is on hand. Locations with movement history are deactivated instead.
              </p>
              <div className="mt-3">
                <DeleteButton
                  action={async (): Promise<ActionState> => {
                    "use server";
                    return deleteLocationAction(location.id);
                  }}
                  confirm="Delete this location?"
                  label="Delete location"
                />
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
