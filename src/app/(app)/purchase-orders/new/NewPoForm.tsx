"use client";

import { useActionState } from "react";
import { createPoAction } from "@/actions/purchaseOrders";
import { FormError } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export function NewPoForm({ suppliers }: { suppliers: { id: string; name: string }[] }) {
  const [state, formAction] = useActionState(createPoAction, undefined);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <FormError message={state && "error" in state ? state.error : undefined} />
      <label className="flex flex-col gap-1 text-sm font-medium">
        Supplier *
        <select name="supplierId" required className="select" defaultValue="">
          <option value="" disabled>Select a supplier…</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Expected date
          <input type="date" name="expectedDate" className="input" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Reference
          <input name="reference" className="input" placeholder="Optional" />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Note
        <textarea name="note" rows={2} className="textarea" />
      </label>
      <div className="flex justify-end">
        <SubmitButton>Create draft PO</SubmitButton>
      </div>
    </form>
  );
}
