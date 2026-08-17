"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";

export type FilterOptions = {
  categories: { id: string; name: string }[];
};

export function ProductsFilterBar({
  categories,
  current,
}: {
  categories: { id: string; name: string }[];
  current: {
    q: string;
    category: string;
    status: string;
    low: boolean;
    sort: string;
    dir: string;
  };
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);

  function submit() {
    const form = formRef.current;
    if (!form) return;
    const data = new FormData(form);
    const params = new URLSearchParams();
    for (const [k, v] of data.entries()) {
      const s = String(v);
      if (s) params.set(k, s);
    }
    router.push(`/products?${params.toString()}`);
  }

  return (
    <form
      ref={formRef}
      className="mb-4 flex flex-wrap items-end gap-3 rounded-xl border border-border bg-surface p-3"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label className="flex flex-1 flex-col gap-1 text-xs font-medium text-muted">
        Search
        <input
          name="q"
          defaultValue={current.q}
          placeholder="Name, SKU, or barcode"
          className="input"
        />
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-muted">
        Category
        <select name="category" defaultValue={current.category} className="select" onChange={submit}>
          <option value="">All</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-muted">
        Status
        <select name="status" defaultValue={current.status} className="select" onChange={submit}>
          <option value="active">Active</option>
          <option value="archived">Archived</option>
          <option value="all">All</option>
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-muted">
        Sort
        <select name="sort" defaultValue={current.sort} className="select" onChange={submit}>
          <option value="name">Name</option>
          <option value="sku">SKU</option>
          <option value="onHand">On-hand</option>
          <option value="value">Value</option>
          <option value="updated">Updated</option>
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-muted">
        Order
        <select name="dir" defaultValue={current.dir} className="select" onChange={submit}>
          <option value="asc">Asc</option>
          <option value="desc">Desc</option>
        </select>
      </label>
      <label className="flex items-center gap-2 text-xs font-medium text-muted">
        <input
          type="checkbox"
          name="low"
          value="1"
          defaultChecked={current.low}
          onChange={submit}
          className="h-4 w-4"
        />
        Low stock only
      </label>
      <button
        type="submit"
        className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground hover:opacity-90"
      >
        Apply
      </button>
    </form>
  );
}
