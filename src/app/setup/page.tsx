import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { SetupForm } from "./SetupForm";

export default async function SetupPage() {
  const userCount = await prisma.user.count();
  if (userCount > 0) redirect("/sign-in");

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-accent">stockstuff</h1>
        <p className="mt-1 text-sm text-muted">
          Unlimited products. Unlimited locations. Zero per-seat fees.
        </p>
        <h2 className="mt-6 text-lg font-semibold">Set up your instance</h2>
        <p className="mt-1 text-sm text-muted">
          First-run bootstrap — creates your organization settings and the first
          admin account. No login wall until this is done.
        </p>
        <SetupForm />
      </div>
    </div>
  );
}
