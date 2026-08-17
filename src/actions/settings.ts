"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { settingsSchema } from "@/lib/validation";
import { type ActionState, toActionError } from "@/lib/action";

export async function updateSettingsAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await requireAdmin();
    const parsed = settingsSchema.parse({
      orgName: formData.get("orgName"),
      currencySymbol: formData.get("currencySymbol"),
      allowNegativeStock: formData.get("allowNegativeStock") ? "true" : "false",
      defaultReceiveLocationId: formData.get("defaultReceiveLocationId"),
      lowStockDigest: formData.get("lowStockDigest") ? "true" : "false",
    });
    await prisma.settings.upsert({
      where: { id: 1 },
      create: {
        id: 1,
        orgName: parsed.orgName,
        currencySymbol: parsed.currencySymbol,
        allowNegativeStock: parsed.allowNegativeStock,
        defaultReceiveLocationId: parsed.defaultReceiveLocationId,
        lowStockDigest: parsed.lowStockDigest,
      },
      update: {
        orgName: parsed.orgName,
        currencySymbol: parsed.currencySymbol,
        allowNegativeStock: parsed.allowNegativeStock,
        defaultReceiveLocationId: parsed.defaultReceiveLocationId,
        lowStockDigest: parsed.lowStockDigest,
      },
    });
    revalidatePath("/admin/settings");
    revalidatePath("/dashboard");
    return { ok: true, message: "Settings saved." };
  } catch (err) {
    return toActionError(err);
  }
}
