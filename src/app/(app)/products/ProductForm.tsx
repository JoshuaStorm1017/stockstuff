"use client";

import { useActionState } from "react";
import { FormError } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import type { ActionState } from "@/lib/action";

type Option = { id: string; name: string };

export type ProductFormValues = {
  sku: string;
  name: string;
  description: string;
  categoryId: string;
  unit: string;
  cost: string;
  price: string;
  barcode: string;
  reorderPoint: number;
  reorderQty: number;
  preferredSupplierId: string;
  status: "active" | "archived";
};

export function ProductForm({
  action,
  categories,
  suppliers,
  values,
  submitLabel,
  costLocked,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  categories: Option[];
  suppliers: Option[];
  values?: Partial<ProductFormValues>;
  submitLabel: string;
  costLocked?: boolean;
}) {
  const [state, formAction] = useActionState(action, undefined);
  const v = values ?? {};

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <FormError message={state && "error" in state ? state.error : undefined} />

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium">
          SKU *
          <input name="sku" required defaultValue={v.sku ?? ""} className="input" placeholder="WIDGET-001" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Name *
          <input name="name" required defaultValue={v.name ?? ""} className="input" placeholder="Widget" />
        </label>
      </div>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Description
        <textarea name="description" defaultValue={v.description ?? ""} className="textarea" rows={2} />
      </label>

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Category
          <select name="categoryId" defaultValue={v.categoryId ?? ""} className="select">
            <option value="">Uncategorized</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Unit *
          <input name="unit" required defaultValue={v.unit ?? "each"} className="input" placeholder="each" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Barcode
          <input name="barcode" defaultValue={v.barcode ?? ""} className="input" placeholder="Optional" />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Unit cost {costLocked ? <span className="text-xs font-normal text-muted">(auto weighted-avg — locked)</span> : null}
          <input
            name="cost"
            defaultValue={v.cost ?? "0.00"}
            className="input"
            placeholder="0.00"
            readOnly={costLocked}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Sell price
          <input name="price" defaultValue={v.price ?? "0.00"} className="input" placeholder="0.00" />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Reorder point
          <input type="number" name="reorderPoint" min={0} defaultValue={v.reorderPoint ?? 0} className="input" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Reorder qty
          <input type="number" name="reorderQty" min={0} defaultValue={v.reorderQty ?? 0} className="input" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Preferred supplier
          <select name="preferredSupplierId" defaultValue={v.preferredSupplierId ?? ""} className="select">
            <option value="">None</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </label>
      </div>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Status
        <select name="status" defaultValue={v.status ?? "active"} className="select">
          <option value="active">Active</option>
          <option value="archived">Archived</option>
        </select>
      </label>

      <div className="flex justify-end">
        <SubmitButton>{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}
