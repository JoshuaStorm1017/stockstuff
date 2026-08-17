import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { createSupplierAction } from "@/actions/suppliers";
import { SupplierForm } from "./SupplierForm";

export const dynamic = "force-dynamic";

const FLASH: Record<string, string> = { deleted: "Supplier deleted." };

export default async function SuppliersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const sp = await searchParams;
  const flash = typeof sp.flash === "string" ? FLASH[sp.flash] : undefined;

  const suppliers = await prisma.supplier.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: {
        select: {
          purchaseOrders: { where: { status: { in: ["ordered", "partially_received"] } } },
        },
      },
    },
  });

  return (
    <div>
      <PageHeader title="Suppliers" subtitle={`${suppliers.length} supplier(s)`} />

      {flash ? (
        <p className="mb-4 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">{flash}</p>
      ) : null}

      {user.role === "admin" ? (
        <details className="card mb-4 p-4">
          <summary className="cursor-pointer text-sm font-semibold text-accent">+ New supplier</summary>
          <div className="mt-4">
            <SupplierForm action={createSupplierAction} submitLabel="Create supplier" />
          </div>
        </details>
      ) : null}

      {suppliers.length === 0 ? (
        <EmptyState title="No suppliers yet" description="Add a supplier to start creating purchase orders." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead>
              <tr>
                <th className="th">Name</th>
                <th className="th">Contact</th>
                <th className="th">Terms</th>
                <th className="th">Status</th>
                <th className="th text-right">Open POs</th>
              </tr>
            </thead>
            <tbody>
              {suppliers.map((s) => (
                <tr key={s.id}>
                  <td className="td">
                    <Link href={`/suppliers/${s.id}`} className="font-medium text-accent hover:underline">{s.name}</Link>
                  </td>
                  <td className="td text-sm">
                    {s.contactName ?? "—"}
                    {s.contactEmail ? <div className="text-xs text-muted">{s.contactEmail}</div> : null}
                  </td>
                  <td className="td text-sm">{s.terms ?? "—"}</td>
                  <td className="td"><Badge status={s.active ? "active" : "archived"} /></td>
                  <td className="td text-right font-mono">{s._count.purchaseOrders}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
