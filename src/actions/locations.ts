"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { locationSchema } from "@/lib/validation";
import { type ActionState, toActionError, isRedirectError } from "@/lib/action";

export async function createLocationAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let newId = "";
  try {
    await requireAdmin();
    const parsed = locationSchema.parse(Object.fromEntries(formData));
    const dupe = await prisma.location.findUnique({ where: { name: parsed.name } });
    if (dupe) return { error: `Location "${parsed.name}" already exists.` };
    const created = await prisma.location.create({
      data: { name: parsed.name, address: parsed.address, active: parsed.active },
    });
    newId = created.id;
    revalidatePath("/locations");
  } catch (err) {
    if (isRedirectError(err)) throw err;
    return toActionError(err);
  }
  redirect(`/locations/${newId}`);
}

export async function updateLocationAction(
  id: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await requireAdmin();
    const parsed = locationSchema.parse(Object.fromEntries(formData));
    const dupe = await prisma.location.findFirst({
      where: { name: parsed.name, NOT: { id } },
    });
    if (dupe) return { error: `Location "${parsed.name}" already exists.` };
    await prisma.location.update({
      where: { id },
      data: { name: parsed.name, address: parsed.address, active: parsed.active },
    });
    revalidatePath("/locations");
    revalidatePath(`/locations/${id}`);
    return { ok: true, message: "Location updated." };
  } catch (err) {
    return toActionError(err);
  }
}

export async function deleteLocationAction(id: string): Promise<ActionState> {
  try {
    await requireAdmin();
    const nonZero = await prisma.stockLevel.count({
      where: { locationId: id, NOT: { onHand: 0 } },
    });
    if (nonZero > 0) {
      return {
        error: "Cannot delete a location that still holds stock. Transfer it out first.",
      };
    }
    const movements = await prisma.stockMovement.count({
      where: { OR: [{ fromLocationId: id }, { toLocationId: id }] },
    });
    if (movements > 0) {
      // Preserve movement history — deactivate instead of hard delete.
      await prisma.location.update({ where: { id }, data: { active: false } });
      revalidatePath("/locations");
      return { ok: true, message: "Location has history; deactivated instead of deleted." };
    }
    await prisma.stockLevel.deleteMany({ where: { locationId: id } });
    await prisma.location.delete({ where: { id } });
    revalidatePath("/locations");
  } catch (err) {
    if (isRedirectError(err)) throw err;
    return toActionError(err);
  }
  redirect("/locations?flash=deleted");
}
