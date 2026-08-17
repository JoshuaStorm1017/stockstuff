"use client";

import { useFormStatus } from "react-dom";

export function SubmitButton({
  children,
  variant = "primary",
  className = "",
  pendingLabel = "Working…",
}: {
  children: React.ReactNode;
  variant?: "primary" | "danger" | "secondary";
  className?: string;
  pendingLabel?: string;
}) {
  const { pending } = useFormStatus();

  const base =
    "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60";
  const variants: Record<string, string> = {
    primary: "bg-accent text-accent-foreground hover:opacity-90",
    danger: "bg-danger text-white hover:opacity-90",
    secondary: "border border-border bg-surface text-foreground hover:bg-surface-2",
  };

  return (
    <button
      type="submit"
      disabled={pending}
      className={`${base} ${variants[variant]} ${className}`}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
