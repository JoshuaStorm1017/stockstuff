"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { categorySchema } from "@/lib/validation";
import { type ActionState, toActionError } from "@/lib/action";

export async function createCategoryAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await requireAdmin();
    const parsed = categorySchema.parse(Object.fromEntries(formData));
    const dupe = await prisma.category.findUnique({ where: { name: parsed.name } });
    if (dupe) return { error: `Category "${parsed.name}" already exists.` };
    await prisma.category.create({
      data: { name: parsed.name, description: parsed.description },
    });
    revalidatePath("/admin/categories");
    return { ok: true, message: "Category created." };
  } catch (err) {
    return toActionError(err);
  }
}

export async function updateCategoryAction(
  id: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await requireAdmin();
    const parsed = categorySchema.parse(Object.fromEntries(formData));
    const dupe = await prisma.category.findFirst({
      where: { name: parsed.name, NOT: { id } },
    });
    if (dupe) return { error: `Category "${parsed.name}" already exists.` };
    await prisma.category.update({
      where: { id },
      data: { name: parsed.name, description: parsed.description },
    });
    revalidatePath("/admin/categories");
    return { ok: true, message: "Category updated." };
  } catch (err) {
    return toActionError(err);
  }
}

export async function deleteCategoryAction(id: string): Promise<ActionState> {
  try {
    await requireAdmin();
    const inUse = await prisma.product.count({ where: { categoryId: id } });
    if (inUse > 0) {
      return {
        error: `Cannot delete: ${inUse} product(s) still use this category. Reassign them first.`,
      };
    }
    await prisma.category.delete({ where: { id } });
    revalidatePath("/admin/categories");
    return { ok: true, message: "Category deleted." };
  } catch (err) {
    return toActionError(err);
  }
}
