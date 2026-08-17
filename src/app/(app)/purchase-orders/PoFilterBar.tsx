"use client";

import { useRouter } from "next/navigation";

export function PoFilterBar({
  suppliers,
  current,
}: {
  suppliers: { id: string; name: string }[];
  current: { status: string; supplier: string };
}) {
  const router = useRouter();

  function update(next: Partial<{ status: string; supplier: string }>) {
    const params = new URLSearchParams();
    const status = next.status ?? current.status;
    const supplier = next.supplier ?? current.supplier;
    if (status) params.set("status", status);
    if (supplier) params.set("supplier", supplier);
    router.push(`/purchase-orders?${params.toString()}`);
  }

  return (
    <div className="mb-4 flex flex-wrap gap-3 rounded-xl border border-border bg-surface p-3">
      <label className="flex flex-col gap-1 text-xs font-medium text-muted">
        Status
        <select
          className="select"
          value={current.status}
          onChange={(e) => update({ status: e.target.value })}
        >
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="ordered">Ordered</option>
          <option value="partially_received">Partially received</option>
          <option value="received">Received</option>
          <option value="closed">Closed</option>
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-muted">
        Supplier
        <select
          className="select"
          value={current.supplier}
          onChange={(e) => update({ supplier: e.target.value })}
        >
          <option value="">All suppliers</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </label>
    </div>
  );
}
