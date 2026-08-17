"use client";

import { useActionState, useState } from "react";
import { transferAction } from "@/actions/stock";
import { ProductPicker, type PickerProduct } from "@/components/ProductPicker";
import { FormError } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import type { StockFormData } from "@/lib/stockFormData";

export function TransferForm({ data, defaultProductId }: { data: StockFormData; defaultProductId?: string }) {
  const [state, formAction] = useActionState(transferAction, undefined);
  const [product, setProduct] = useState<PickerProduct | null>(
    defaultProductId ? data.products.find((p) => p.id === defaultProductId) ?? null : null,
  );
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [qty, setQty] = useState("");

  const fromOnHand = product && fromId ? data.onHand[product.id]?.[fromId] ?? 0 : 0;
  const toOnHand = product && toId ? data.onHand[product.id]?.[toId] ?? 0 : 0;
  const qtyNum = Number(qty) || 0;
  const sameLocation = fromId && toId && fromId === toId;
  const wouldGoNegative = fromOnHand - qtyNum < 0 && !data.allowNegativeStock;

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <FormError message={state && "error" in state ? state.error : undefined} />

      <label className="flex flex-col gap-1 text-sm font-medium">
        Product *
        <ProductPicker products={data.products} name="productId" defaultProductId={defaultProductId} onSelect={setProduct} />
      </label>

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm font-medium">
          From *
          <select name="fromLocationId" required value={fromId} onChange={(e) => setFromId(e.target.value)} className="select">
            <option value="">Select…</option>
            {data.locations.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          To *
          <select name="toLocationId" required value={toId} onChange={(e) => setToId(e.target.value)} className="select">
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
        Note
        <textarea name="note" rows={2} className="textarea" />
      </label>

      {sameLocation ? (
        <div className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
          Source and destination must be different locations.
        </div>
      ) : product && fromId && toId ? (
        <div className={`rounded-lg border px-3 py-2 text-sm ${wouldGoNegative ? "border-danger/40 bg-danger/10 text-danger" : "border-border bg-surface-2"}`}>
          Source: <span className="font-mono">{fromOnHand}</span> → <span className="font-mono">{fromOnHand - qtyNum}</span>
          {" · "}Destination: <span className="font-mono">{toOnHand}</span> → <span className="font-mono">{toOnHand + qtyNum}</span>
          {wouldGoNegative ? " — insufficient source stock" : null}
        </div>
      ) : null}

      <div className="flex justify-end">
        <SubmitButton>Transfer stock</SubmitButton>
      </div>
    </form>
  );
}
