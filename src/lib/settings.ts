import "server-only";
import { prisma } from "./db";

export type AppSettings = {
  id: number;
  orgName: string;
  currencySymbol: string;
  allowNegativeStock: boolean;
  defaultReceiveLocationId: string | null;
  lowStockDigest: boolean;
};

const DEFAULTS: Omit<AppSettings, "id"> = {
  orgName: "stockstuff",
  currencySymbol: "$",
  allowNegativeStock: false,
  defaultReceiveLocationId: null,
  lowStockDigest: false,
};

/** The single Settings row, or null if the instance hasn't been bootstrapped. */
export async function getSettings(): Promise<AppSettings | null> {
  const row = await prisma.settings.findUnique({ where: { id: 1 } });
  if (!row) return null;
  return {
    id: row.id,
    orgName: row.orgName,
    currencySymbol: row.currencySymbol,
    allowNegativeStock: row.allowNegativeStock,
    defaultReceiveLocationId: row.defaultReceiveLocationId,
    lowStockDigest: row.lowStockDigest,
  };
}

/** Settings with defaults filled in — safe to call anywhere post-setup. */
export async function requireSettings(): Promise<AppSettings> {
  const s = await getSettings();
  if (!s) return { id: 1, ...DEFAULTS };
  return s;
}

/** Currency symbol for formatting; falls back to "$". */
export async function getCurrencySymbol(): Promise<string> {
  const s = await getSettings();
  return s?.currencySymbol ?? "$";
}
