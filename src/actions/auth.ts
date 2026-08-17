"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { setupSchema, signInSchema } from "@/lib/validation";
import { type ActionState, toActionError, isRedirectError } from "@/lib/action";

export async function setupAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const existing = await prisma.user.count();
    if (existing > 0) {
      return { error: "This instance is already set up." };
    }

    const parsed = setupSchema.parse({
      orgName: formData.get("orgName"),
      currencySymbol: formData.get("currencySymbol") || "$",
      name: formData.get("name"),
      email: formData.get("email"),
      password: formData.get("password"),
    });

    const passwordHash = await hashPassword(parsed.password);

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: parsed.email.toLowerCase(),
          name: parsed.name,
          passwordHash,
          role: "admin",
        },
      });
      await tx.settings.upsert({
        where: { id: 1 },
        create: {
          id: 1,
          orgName: parsed.orgName,
          currencySymbol: parsed.currencySymbol,
        },
        update: {
          orgName: parsed.orgName,
          currencySymbol: parsed.currencySymbol,
        },
      });
      return created;
    });

    await createSession(user.id);
  } catch (err) {
    if (isRedirectError(err)) throw err;
    return toActionError(err);
  }
  redirect("/dashboard");
}

export async function signInAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const parsed = signInSchema.parse({
      email: formData.get("email"),
      password: formData.get("password"),
    });

    const user = await prisma.user.findUnique({
      where: { email: parsed.email.toLowerCase() },
    });
    if (!user || !user.active) {
      return { error: "Invalid email or password." };
    }
    const valid = await verifyPassword(parsed.password, user.passwordHash);
    if (!valid) {
      return { error: "Invalid email or password." };
    }

    await createSession(user.id);
  } catch (err) {
    if (isRedirectError(err)) throw err;
    return toActionError(err);
  }
  redirect("/dashboard");
}

export async function signOutAction() {
  await destroySession();
  redirect("/sign-in");
}
