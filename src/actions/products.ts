"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parseAmountToCents } from "@/lib/money";
import { productSchema } from "@/lib/validation";
import { type ActionState, toActionError, isRedirectError } from "@/lib/action";

function parseProduct(formData: FormData) {
  const parsed = productSchema.parse(Object.fromEntries(formData));
  return {
    sku: parsed.sku,
    name: parsed.name,
    description: parsed.description,
    categoryId: parsed.categoryId,
    unit: parsed.unit,
    cost: parseAmountToCents(parsed.cost || "0"),
    price: parseAmountToCents(parsed.price || "0"),
    barcode: parsed.barcode,
    reorderPoint: parsed.reorderPoint,
    reorderQty: parsed.reorderQty,
    preferredSupplierId: parsed.preferredSupplierId,
    status: parsed.status,
  };
}

export async function createProductAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let newId = "";
  try {
    await requireAdmin();
    const data = parseProduct(formData);
    const dupe = await prisma.product.findUnique({ where: { sku: data.sku } });
    if (dupe) return { error: `SKU "${data.sku}" is already in use.` };
    const created = await prisma.product.create({ data });
    newId = created.id;
    revalidatePath("/products");
  } catch (err) {
    if (isRedirectError(err)) throw err;
    return toActionError(err);
  }
  redirect(`/products/${newId}`);
}

export async function updateProductAction(
  id: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await requireAdmin();
    const data = parseProduct(formData);
    const dupe = await prisma.product.findFirst({
      where: { sku: data.sku, NOT: { id } },
    });
    if (dupe) return { error: `SKU "${data.sku}" is already in use.` };
    // `cost` is a derived weighted-average — don't let a manual edit clobber it
    // once the product has movement history; only seed it when there's none.
    const movementCount = await prisma.stockMovement.count({
      where: { productId: id },
    });
    const { cost, ...rest } = data;
    await prisma.product.update({
      where: { id },
      data: movementCount > 0 ? rest : { ...rest, cost },
    });
    revalidatePath("/products");
    revalidatePath(`/products/${id}`);
  } catch (err) {
    if (isRedirectError(err)) throw err;
    return toActionError(err);
  }
  redirect(`/products/${id}`);
}

export async function setProductStatusAction(id: string, status: "active" | "archived") {
  await requireAdmin();
  await prisma.product.update({ where: { id }, data: { status } });
  revalidatePath("/products");
  revalidatePath(`/products/${id}`);
}

export async function deleteProductAction(id: string) {
  await requireAdmin();
  const movements = await prisma.stockMovement.count({ where: { productId: id } });
  const poLines = await prisma.purchaseOrderLine.count({ where: { productId: id } });
  if (movements > 0 || poLines > 0) {
    // Preserve history — archive instead of hard delete.
    await prisma.product.update({ where: { id }, data: { status: "archived" } });
    revalidatePath("/products");
    redirect(`/products/${id}?flash=archived-in-use`);
  }
  await prisma.stockLevel.deleteMany({ where: { productId: id } });
  await prisma.product.delete({ where: { id } });
  revalidatePath("/products");
  redirect("/products?flash=deleted");
}
