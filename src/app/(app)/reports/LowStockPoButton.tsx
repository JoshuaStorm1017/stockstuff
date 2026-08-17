"use client";

import { useActionState } from "react";
import { createDraftPosFromLowStockAction } from "@/actions/purchaseOrders";
import { FormError, FormSuccess } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export function LowStockPoButton() {
  const [state, formAction] = useActionState(
    async () => createDraftPosFromLowStockAction(),
    undefined,
  );
  return (
    <form action={formAction} className="flex flex-col items-end gap-2">
      <SubmitButton>Create draft POs from low-stock</SubmitButton>
      <div className="w-full max-w-md">
        <FormError message={state && "error" in state ? state.error : undefined} />
        <FormSuccess message={state && "ok" in state && state.ok ? state.message : undefined} />
      </div>
    </form>
  );
}
