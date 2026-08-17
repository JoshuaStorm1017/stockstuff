"use client";

import { useActionState } from "react";
import { addPoLineAction } from "@/actions/purchaseOrders";
import { ProductPicker, type PickerProduct } from "@/components/ProductPicker";
import { FormError } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export function AddLineForm({ poId, products }: { poId: string; products: PickerProduct[] }) {
  const boundAction = addPoLineAction.bind(null, poId);
  const [state, formAction] = useActionState(boundAction, undefined);

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <FormError message={state && "error" in state ? state.error : undefined} />
      <label className="flex flex-col gap-1 text-sm font-medium">
        Product *
        <ProductPicker products={products} name="productId" />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Ordered qty *
          <input type="number" name="orderedQty" min={1} step={1} required className="input" placeholder="0" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Unit cost *
          <input name="unitCost" required className="input" placeholder="0.00" />
        </label>
      </div>
      <div className="flex justify-end">
        <SubmitButton>Add line</SubmitButton>
      </div>
    </form>
  );
}
