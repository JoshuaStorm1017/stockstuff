"use client";

import { useActionState } from "react";
import { FormError, FormSuccess } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import type { ActionState } from "@/lib/action";

export function LocationForm({
  action,
  values,
  submitLabel,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  values?: { name: string; address: string; active: boolean };
  submitLabel: string;
}) {
  const [state, formAction] = useActionState(action, undefined);
  const v = values ?? { name: "", address: "", active: true };

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <FormError message={state && "error" in state ? state.error : undefined} />
      <FormSuccess message={state && "ok" in state && state.ok ? state.message : undefined} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Name *
          <input name="name" required defaultValue={v.name} className="input" placeholder="Main Warehouse" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Address
          <input name="address" defaultValue={v.address} className="input" placeholder="Optional" />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" name="active" value="true" defaultChecked={v.active} className="h-4 w-4" />
        Active (available for stock operations)
      </label>
      <div className="flex justify-end">
        <SubmitButton>{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}
