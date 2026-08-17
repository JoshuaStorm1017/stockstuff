"use client";

import { useActionState, useState } from "react";
import { adjustAction } from "@/actions/stock";
import { ProductPicker, type PickerProduct } from "@/components/ProductPicker";
import { FormError } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import type { StockFormData } from "@/lib/stockFormData";

const REASONS = [
  { value: "count", label: "Count correction" },
  { value: "damage", label: "Damage" },
  { value: "loss", label: "Loss" },
  { value: "found", label: "Found" },
  { value: "expiry", label: "Expiry" },
  { value: "other", label: "Other" },
];

export function AdjustForm({ data, defaultProductId }: { data: StockFormData; defaultProductId?: string }) {
  const [state, formAction] = useActionState(adjustAction, undefined);
  const [product, setProduct] = useState<PickerProduct | null>(
    defaultProductId ? data.products.find((p) => p.id === defaultProductId) ?? null : null,
  );
  const [locationId, setLocationId] = useState("");
  const [counted, setCounted] = useState("");

  const current = product && locationId ? data.onHand[product.id]?.[locationId] ?? 0 : 0;
  const countedNum = counted === "" ? current : Number(counted);
  const delta = countedNum - current;

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <FormError message={state && "error" in state ? state.error : undefined} />

      <label className="flex flex-col gap-1 text-sm font-medium">
        Product *
        <ProductPicker products={data.products} name="productId" defaultProductId={defaultProductId} onSelect={setProduct} />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Location *
          <select name="locationId" required value={locationId} onChange={(e) => setLocationId(e.target.value)} className="select">
            <option value="">Select…</option>
            {data.locations.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Counted on-hand *
          <input type="number" name="countedOnHand" min={0} step={1} required value={counted} onChange={(e) => setCounted(e.target.value)} className="input" placeholder={String(current)} />
        </label>
      </div>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Reason *
        <select name="reason" required defaultValue="count" className="select">
          {REASONS.map((r) => (
            <option key={r.value} value={r.value}>{r.label}</option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Note
        <textarea name="note" rows={2} className="textarea" />
      </label>

      {product && locationId ? (
        <div className="rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
          Current on-hand: <span className="font-mono">{current}</span>. Adjustment:{" "}
          <span className={`font-mono font-semibold ${delta > 0 ? "text-success" : delta < 0 ? "text-danger" : ""}`}>
            {delta > 0 ? "+" : ""}{delta}
          </span>
          {delta === 0 ? " (zero-delta count — recorded for audit)" : null}
        </div>
      ) : null}

      <div className="flex justify-end">
        <SubmitButton>Record adjustment</SubmitButton>
      </div>
    </form>
  );
}
