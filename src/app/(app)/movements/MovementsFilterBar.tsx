"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";

type Opt = { id: string; name: string };

export function MovementsFilterBar({
  products,
  locations,
  users,
  current,
}: {
  products: Opt[];
  locations: Opt[];
  users: Opt[];
  current: Record<string, string>;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);

  function submit() {
    const form = formRef.current;
    if (!form) return;
    const data = new FormData(form);
    const params = new URLSearchParams();
    for (const [k, v] of data.entries()) {
      const s = String(v).trim();
      if (s) params.set(k, s);
    }
    router.push(`/movements?${params.toString()}`);
  }

  return (
    <form
      ref={formRef}
      className="mb-4 grid gap-3 rounded-xl border border-border bg-surface p-3 sm:grid-cols-3 lg:grid-cols-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label className="flex flex-col gap-1 text-xs font-medium text-muted">
        Type
        <select name="type" defaultValue={current.type ?? ""} className="select" onChange={submit}>
          <option value="">All types</option>
          <option value="receive">Receive</option>
          <option value="ship">Ship</option>
          <option value="adjust">Adjust</option>
          <option value="transfer">Transfer</option>
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-muted">
        Product
        <select name="product" defaultValue={current.product ?? ""} className="select" onChange={submit}>
          <option value="">All products</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-muted">
        Location
        <select name="location" defaultValue={current.location ?? ""} className="select" onChange={submit}>
          <option value="">All locations</option>
          {locations.map((l) => (
            <option key={l.id} value={l.id}>{l.name}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-muted">
        User
        <select name="user" defaultValue={current.user ?? ""} className="select" onChange={submit}>
          <option value="">All users</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>{u.name}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-muted">
        From date
        <input type="date" name="from" defaultValue={current.from ?? ""} className="input" onChange={submit} />
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-muted">
        To date
        <input type="date" name="to" defaultValue={current.to ?? ""} className="input" onChange={submit} />
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-muted">
        Reference
        <input name="reference" defaultValue={current.reference ?? ""} className="input" placeholder="PO number…" />
      </label>
      <div className="flex items-end gap-2">
        <button type="submit" className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground hover:opacity-90">
          Apply
        </button>
        <button
          type="button"
          onClick={() => router.push("/movements")}
          className="rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:bg-surface-2"
        >
          Clear
        </button>
      </div>
    </form>
  );
}
