import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { SignInForm } from "./SignInForm";

export default async function SignInPage() {
  const userCount = await prisma.user.count();
  if (userCount === 0) redirect("/setup");

  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  const settings = await getSettings();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-accent">stockstuff</h1>
        <p className="mt-1 text-sm text-muted">
          Sign in to {settings?.orgName ?? "your inventory"}
        </p>
        <SignInForm />
      </div>
    </div>
  );
}
