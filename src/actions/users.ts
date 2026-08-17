"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { createUserSchema, updateUserSchema, resetPasswordSchema } from "@/lib/validation";
import { type ActionState, toActionError } from "@/lib/action";

async function activeAdminCount(exceptId?: string): Promise<number> {
  return prisma.user.count({
    where: { role: "admin", active: true, ...(exceptId ? { NOT: { id: exceptId } } : {}) },
  });
}

export async function createUserAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await requireAdmin();
    const parsed = createUserSchema.parse(Object.fromEntries(formData));
    const dupe = await prisma.user.findUnique({
      where: { email: parsed.email.toLowerCase() },
    });
    if (dupe) return { error: "A user with that email already exists." };
    const passwordHash = await hashPassword(parsed.password);
    await prisma.user.create({
      data: {
        name: parsed.name,
        email: parsed.email.toLowerCase(),
        passwordHash,
        role: parsed.role,
      },
    });
    revalidatePath("/admin/users");
    return { ok: true, message: "User created." };
  } catch (err) {
    return toActionError(err);
  }
}

export async function updateUserAction(
  id: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await requireAdmin();
    const parsed = updateUserSchema.parse(Object.fromEntries(formData));
    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) return { error: "User not found." };
    // Guard: don't allow demoting the last active admin.
    if (target.role === "admin" && parsed.role !== "admin") {
      if ((await activeAdminCount(id)) === 0) {
        return { error: "Cannot demote the last active admin." };
      }
    }
    await prisma.user.update({
      where: { id },
      data: { name: parsed.name, role: parsed.role },
    });
    revalidatePath("/admin/users");
    return { ok: true, message: "User updated." };
  } catch (err) {
    return toActionError(err);
  }
}

export async function setUserActiveAction(id: string, active: boolean): Promise<ActionState> {
  try {
    await requireAdmin();
    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) return { error: "User not found." };
    if (!active && target.role === "admin") {
      if ((await activeAdminCount(id)) === 0) {
        return { error: "Cannot deactivate the last active admin." };
      }
    }
    await prisma.user.update({ where: { id }, data: { active } });
    if (!active) {
      await prisma.session.deleteMany({ where: { userId: id } });
    }
    revalidatePath("/admin/users");
    return { ok: true, message: active ? "User reactivated." : "User deactivated." };
  } catch (err) {
    return toActionError(err);
  }
}

export async function resetPasswordAction(
  id: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await requireAdmin();
    const parsed = resetPasswordSchema.parse(Object.fromEntries(formData));
    const passwordHash = await hashPassword(parsed.password);
    await prisma.user.update({ where: { id }, data: { passwordHash } });
    // Invalidate existing sessions so the reset takes effect everywhere.
    await prisma.session.deleteMany({ where: { userId: id } });
    revalidatePath("/admin/users");
    return { ok: true, message: "Password reset." };
  } catch (err) {
    return toActionError(err);
  }
}
