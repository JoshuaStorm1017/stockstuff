import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getCurrencySymbol } from "@/lib/settings";
import { formatCents } from "@/lib/money";
import { inventoryValue } from "@/lib/inventory";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { createLocationAction } from "@/actions/locations";
import { LocationForm } from "./LocationForm";

export const dynamic = "force-dynamic";

const FLASH: Record<string, string> = { deleted: "Location deleted." };

export default async function LocationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const sp = await searchParams;
  const flash = typeof sp.flash === "string" ? FLASH[sp.flash] : undefined;

  const locations = await prisma.location.findMany({
    orderBy: { name: "asc" },
    include: {
      stockLevels: { include: { product: true } },
    },
  });
  const symbol = await getCurrencySymbol();

  const rows = locations.map((l) => {
    const value = l.stockLevels.reduce((s, sl) => s + inventoryValue(sl.onHand, sl.product.cost), 0);
    const units = l.stockLevels.reduce((s, sl) => s + sl.onHand, 0);
    return { ...l, value, units };
  });

  return (
    <div>
      <PageHeader title="Locations" subtitle={`${locations.length} location(s)`} />

      {flash ? (
        <p className="mb-4 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">{flash}</p>
      ) : null}

      {user.role === "admin" ? (
        <details className="card mb-4 p-4">
          <summary className="cursor-pointer text-sm font-semibold text-accent">+ New location</summary>
          <div className="mt-4">
            <LocationForm action={createLocationAction} submitLabel="Create location" />
          </div>
        </details>
      ) : null}

      {locations.length === 0 ? (
        <EmptyState
          title="No locations yet"
          description="Add a location (warehouse, shop, van…) to start receiving stock."
        />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead>
              <tr>
                <th className="th">Name</th>
                <th className="th">Address</th>
                <th className="th">Status</th>
                <th className="th text-right">Units</th>
                <th className="th text-right">Value</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id}>
                  <td className="td">
                    <Link href={`/locations/${l.id}`} className="font-medium text-accent hover:underline">{l.name}</Link>
                  </td>
                  <td className="td text-sm">{l.address ?? "—"}</td>
                  <td className="td"><Badge status={l.active ? "active" : "archived"} /></td>
                  <td className="td text-right font-mono">{l.units}</td>
                  <td className="td text-right font-mono">{formatCents(l.value, symbol)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
