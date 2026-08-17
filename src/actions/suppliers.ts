"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { supplierSchema } from "@/lib/validation";
import { type ActionState, toActionError, isRedirectError } from "@/lib/action";

function parseSupplier(formData: FormData) {
  return supplierSchema.parse(Object.fromEntries(formData));
}

export async function createSupplierAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let newId = "";
  try {
    await requireAdmin();
    const parsed = parseSupplier(formData);
    const created = await prisma.supplier.create({
      data: {
        name: parsed.name,
        contactName: parsed.contactName,
        contactEmail: parsed.contactEmail,
        contactPhone: parsed.contactPhone,
        terms: parsed.terms,
        active: parsed.active,
      },
    });
    newId = created.id;
    revalidatePath("/suppliers");
  } catch (err) {
    if (isRedirectError(err)) throw err;
    return toActionError(err);
  }
  redirect(`/suppliers/${newId}`);
}

export async function updateSupplierAction(
  id: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await requireAdmin();
    const parsed = parseSupplier(formData);
    await prisma.supplier.update({
      where: { id },
      data: {
        name: parsed.name,
        contactName: parsed.contactName,
        contactEmail: parsed.contactEmail,
        contactPhone: parsed.contactPhone,
        terms: parsed.terms,
        active: parsed.active,
      },
    });
    revalidatePath("/suppliers");
    revalidatePath(`/suppliers/${id}`);
    return { ok: true, message: "Supplier updated." };
  } catch (err) {
    return toActionError(err);
  }
}

export async function deleteSupplierAction(id: string): Promise<ActionState> {
  try {
    await requireAdmin();
    const poCount = await prisma.purchaseOrder.count({ where: { supplierId: id } });
    if (poCount > 0) {
      // Referenced by POs — deactivate instead of delete.
      await prisma.supplier.update({ where: { id }, data: { active: false } });
      revalidatePath("/suppliers");
      return {
        ok: true,
        message: "Supplier is referenced by purchase orders; deactivated instead of deleted.",
      };
    }
    // Null out preferred-supplier references first to avoid orphaning.
    await prisma.product.updateMany({
      where: { preferredSupplierId: id },
      data: { preferredSupplierId: null },
    });
    await prisma.supplier.delete({ where: { id } });
    revalidatePath("/suppliers");
  } catch (err) {
    if (isRedirectError(err)) throw err;
    return toActionError(err);
  }
  redirect("/suppliers?flash=deleted");
}
