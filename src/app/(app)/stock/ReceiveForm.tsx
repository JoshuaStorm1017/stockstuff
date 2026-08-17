"use client";

import { useActionState, useState } from "react";
import { receiveAction } from "@/actions/stock";
import { ProductPicker, type PickerProduct } from "@/components/ProductPicker";
import { FormError } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import type { StockFormData } from "@/lib/stockFormData";

export function ReceiveForm({ data, defaultProductId }: { data: StockFormData; defaultProductId?: string }) {
  const [state, formAction] = useActionState(receiveAction, undefined);
  const [product, setProduct] = useState<PickerProduct | null>(
    defaultProductId ? data.products.find((p) => p.id === defaultProductId) ?? null : null,
  );
  const [locationId, setLocationId] = useState(data.defaultReceiveLocationId ?? "");
  const [qty, setQty] = useState("");

  const current = product && locationId ? data.onHand[product.id]?.[locationId] ?? 0 : 0;
  const qtyNum = Number(qty) || 0;
  const preview = current + qtyNum;

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <FormError message={state && "error" in state ? state.error : undefined} />

      <label className="flex flex-col gap-1 text-sm font-medium">
        Product *
        <ProductPicker products={data.products} name="productId" defaultProductId={defaultProductId} onSelect={setProduct} />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Destination location *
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

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Unit cost *
          <input name="unitCost" required className="input" placeholder="0.00" defaultValue="" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Reference
          <input name="reference" className="input" placeholder="PO number, packing slip…" />
        </label>
      </div>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Note
        <textarea name="note" rows={2} className="textarea" />
      </label>

      {product && locationId ? (
        <div className="rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
          On-hand at this location: <span className="font-mono">{current}</span> →{" "}
          <span className="font-mono font-semibold text-success">{preview}</span>
        </div>
      ) : null}

      <div className="flex justify-end">
        <SubmitButton>Receive stock</SubmitButton>
      </div>
    </form>
  );
}
