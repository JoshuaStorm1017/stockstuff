"use client";

import { useActionState } from "react";
import { setupAction } from "@/actions/auth";
import { FormError } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export function SetupForm() {
  const [state, formAction] = useActionState(setupAction, undefined);

  return (
    <form action={formAction} className="mt-6 flex flex-col gap-4">
      <FormError message={state && "error" in state ? state.error : undefined} />
      <label className="flex flex-col gap-1 text-sm font-medium">
        Organization name
        <input name="orgName" required className="input" placeholder="Acme Warehouse" />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Currency symbol
        <input
          name="currencySymbol"
          defaultValue="$"
          maxLength={4}
          className="input"
          placeholder="$"
        />
      </label>
      <div className="border-t border-border pt-4" />
      <label className="flex flex-col gap-1 text-sm font-medium">
        Your name
        <input name="name" required className="input" placeholder="Alex Warehouse" />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Email
        <input type="email" name="email" required className="input" placeholder="you@company.com" />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Password
        <input
          type="password"
          name="password"
          required
          minLength={8}
          className="input"
          placeholder="At least 8 characters"
        />
      </label>
      <SubmitButton className="mt-2 w-full">Create admin & continue</SubmitButton>
    </form>
  );
}
