import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export default async function RootPage() {
  const userCount = await prisma.user.count();
  if (userCount === 0) redirect("/setup");

  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  redirect("/dashboard");
}
