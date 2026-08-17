"use client";

import { useActionState } from "react";
import { ConfirmButton } from "./ConfirmButton";
import { FormError, FormSuccess } from "./ui";
import type { ActionState } from "@/lib/action";

export function DeleteButton({
  action,
  confirm,
  label = "Delete",
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  confirm: string;
  label?: string;
}) {
  const [state, formAction] = useActionState(action, undefined);
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <FormError message={state && "error" in state ? state.error : undefined} />
      <FormSuccess message={state && "ok" in state && state.ok ? state.message : undefined} />
      <ConfirmButton variant="danger" confirm={confirm}>{label}</ConfirmButton>
    </form>
  );
}
