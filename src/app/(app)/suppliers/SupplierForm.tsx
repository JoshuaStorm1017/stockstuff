"use client";

import { useActionState } from "react";
import { FormError, FormSuccess } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import type { ActionState } from "@/lib/action";

export type SupplierFormValues = {
  name: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  terms: string;
  active: boolean;
};

export function SupplierForm({
  action,
  values,
  submitLabel,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  values?: SupplierFormValues;
  submitLabel: string;
}) {
  const [state, formAction] = useActionState(action, undefined);
  const v = values ?? { name: "", contactName: "", contactEmail: "", contactPhone: "", terms: "", active: true };

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <FormError message={state && "error" in state ? state.error : undefined} />
      <FormSuccess message={state && "ok" in state && state.ok ? state.message : undefined} />
      <label className="flex flex-col gap-1 text-sm font-medium">
        Name *
        <input name="name" required defaultValue={v.name} className="input" placeholder="Acme Supply Co." />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Contact name
          <input name="contactName" defaultValue={v.contactName} className="input" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Contact email
          <input name="contactEmail" defaultValue={v.contactEmail} className="input" placeholder="orders@supplier.com" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Contact phone
          <input name="contactPhone" defaultValue={v.contactPhone} className="input" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Terms
          <input name="terms" defaultValue={v.terms} className="input" placeholder="Net 30" />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" name="active" value="true" defaultChecked={v.active} className="h-4 w-4" />
        Active
      </label>
      <div className="flex justify-end">
        <SubmitButton>{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}
