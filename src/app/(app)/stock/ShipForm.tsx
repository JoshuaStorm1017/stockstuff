"use client";

import { useActionState, useState } from "react";
import { shipAction } from "@/actions/stock";
import { ProductPicker, type PickerProduct } from "@/components/ProductPicker";
import { FormError } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import type { StockFormData } from "@/lib/stockFormData";

export function ShipForm({ data, defaultProductId }: { data: StockFormData; defaultProductId?: string }) {
  const [state, formAction] = useActionState(shipAction, undefined);
  const [product, setProduct] = useState<PickerProduct | null>(
    defaultProductId ? data.products.find((p) => p.id === defaultProductId) ?? null : null,
  );
  const [locationId, setLocationId] = useState("");
  const [qty, setQty] = useState("");

  const current = product && locationId ? data.onHand[product.id]?.[locationId] ?? 0 : 0;
  const qtyNum = Number(qty) || 0;
  const preview = current - qtyNum;
  const wouldGoNegative = preview < 0 && !data.allowNegativeStock;

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <FormError message={state && "error" in state ? state.error : undefined} />

      <label className="flex flex-col gap-1 text-sm font-medium">
        Product *
        <ProductPicker products={data.products} name="productId" defaultProductId={defaultProductId} onSelect={setProduct} />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Source location *
          <select name="locationId" required value={locationId} onChange={(e) => setLocationId(e.target.value)} className="select">
            <option value="">Select…</option>
            {data.locations.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Quantity *
          <input type="number" name="qty" min={1} step={1} required value={qty} onChange={(e) => setQty(e.target.value)} className="input" placeholder="0" />
        </label>
      </div>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Reference
        <input name="reference" className="input" placeholder="Order number, customer…" />
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Note
        <textarea name="note" rows={2} className="textarea" />
      </label>

      {product && locationId ? (
        <div className={`rounded-lg border px-3 py-2 text-sm ${wouldGoNegative ? "border-danger/40 bg-danger/10 text-danger" : "border-border bg-surface-2"}`}>
          On-hand at this location: <span className="font-mono">{current}</span> →{" "}
          <span className="font-mono font-semibold">{preview}</span>
          {wouldGoNegative ? " — insufficient stock (negatives disabled in settings)" : null}
        </div>
      ) : null}

      <div className="flex justify-end">
        <SubmitButton>Ship stock</SubmitButton>
      </div>
    </form>
  );
}
