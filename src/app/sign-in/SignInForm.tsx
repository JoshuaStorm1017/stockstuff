"use client";

import { useActionState } from "react";
import { signInAction } from "@/actions/auth";
import { FormError } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export function SignInForm() {
  const [state, formAction] = useActionState(signInAction, undefined);

  return (
    <form action={formAction} className="mt-6 flex flex-col gap-4">
      <FormError message={state && "error" in state ? state.error : undefined} />
      <label className="flex flex-col gap-1 text-sm font-medium">
        Email
        <input type="email" name="email" required className="input" placeholder="you@company.com" />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Password
        <input type="password" name="password" required className="input" placeholder="Your password" />
      </label>
      <SubmitButton className="mt-2 w-full">Sign in</SubmitButton>
    </form>
  );
}
