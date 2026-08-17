"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { parseAmountToCents } from "@/lib/money";
import { receiveStock, shipStock, adjustStock, transferStock } from "@/lib/stock";
import {
  receiveSchema,
  shipSchema,
  adjustSchema,
  transferSchema,
} from "@/lib/validation";
import { type ActionState, toActionError, isRedirectError } from "@/lib/action";

export async function receiveAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let productId = "";
  try {
    const user = await requireUser();
    const parsed = receiveSchema.parse(Object.fromEntries(formData));
    productId = parsed.productId;
    const unitCost = parseAmountToCents(parsed.unitCost);
    await receiveStock({
      productId: parsed.productId,
      locationId: parsed.locationId,
      qty: parsed.qty,
      unitCost,
      reference: parsed.reference,
      note: parsed.note,
      userId: user.id,
    });
    revalidatePath("/dashboard");
    revalidatePath("/products");
  } catch (err) {
    if (isRedirectError(err)) throw err;
    return toActionError(err);
  }
  redirect(`/products/${productId}?flash=received`);
}

export async function shipAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let productId = "";
  try {
    const user = await requireUser();
    const parsed = shipSchema.parse(Object.fromEntries(formData));
    productId = parsed.productId;
    await shipStock({
      productId: parsed.productId,
      locationId: parsed.locationId,
      qty: parsed.qty,
      reference: parsed.reference,
      note: parsed.note,
      userId: user.id,
    });
    revalidatePath("/dashboard");
    revalidatePath("/products");
  } catch (err) {
    if (isRedirectError(err)) throw err;
    return toActionError(err);
  }
  redirect(`/products/${productId}?flash=shipped`);
}

export async function adjustAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let productId = "";
  try {
    const user = await requireUser();
    const parsed = adjustSchema.parse(Object.fromEntries(formData));
    productId = parsed.productId;
    await adjustStock({
      productId: parsed.productId,
      locationId: parsed.locationId,
      countedOnHand: parsed.countedOnHand,
      reason: parsed.reason,
      note: parsed.note,
      userId: user.id,
    });
    revalidatePath("/dashboard");
    revalidatePath("/products");
  } catch (err) {
    if (isRedirectError(err)) throw err;
    return toActionError(err);
  }
  redirect(`/products/${productId}?flash=adjusted`);
}

export async function transferAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let productId = "";
  try {
    const user = await requireUser();
    const parsed = transferSchema.parse(Object.fromEntries(formData));
    productId = parsed.productId;
    if (parsed.fromLocationId === parsed.toLocationId) {
      return { error: "Source and destination locations must differ." };
    }
    await transferStock({
      productId: parsed.productId,
      fromLocationId: parsed.fromLocationId,
      toLocationId: parsed.toLocationId,
      qty: parsed.qty,
      note: parsed.note,
      userId: user.id,
    });
    revalidatePath("/dashboard");
    revalidatePath("/products");
  } catch (err) {
    if (isRedirectError(err)) throw err;
    return toActionError(err);
  }
  redirect(`/products/${productId}?flash=transferred`);
}
