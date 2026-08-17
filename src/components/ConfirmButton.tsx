"use client";

import { useFormStatus } from "react-dom";

export function ConfirmButton({
  children,
  confirm,
  variant = "secondary",
  className = "",
}: {
  children: React.ReactNode;
  confirm: string;
  variant?: "primary" | "danger" | "secondary";
  className?: string;
}) {
  const { pending } = useFormStatus();
  const variants: Record<string, string> = {
    primary: "bg-accent text-accent-foreground hover:opacity-90",
    danger: "border border-danger/40 text-danger hover:bg-danger/10",
    secondary: "border border-border bg-surface text-foreground hover:bg-surface-2",
  };
  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(e) => {
        if (!window.confirm(confirm)) e.preventDefault();
      }}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors disabled:opacity-60 ${variants[variant]} ${className}`}
    >
      {pending ? "Working…" : children}
    </button>
  );
}
