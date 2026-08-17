"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";

export function MovementSummaryFilter({ from, to }: { from: string; to: string }) {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);

  function submit() {
    const form = ref.current;
    if (!form) return;
    const data = new FormData(form);
    const params = new URLSearchParams({ tab: "movement" });
    for (const [k, v] of data.entries()) {
      const s = String(v).trim();
      if (s) params.set(k, s);
    }
    router.push(`/reports?${params.toString()}`);
  }

  return (
    <form
      ref={ref}
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label className="flex flex-col gap-1 text-xs font-medium text-muted">
        From
        <input type="date" name="from" defaultValue={from} className="input" onChange={submit} />
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-muted">
        To
        <input type="date" name="to" defaultValue={to} className="input" onChange={submit} />
      </label>
      <button type="submit" className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground hover:opacity-90">
        Apply
      </button>
    </form>
  );
}
