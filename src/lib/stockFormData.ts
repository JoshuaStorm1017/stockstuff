import "server-only";
import { prisma } from "./db";
import { requireSettings } from "./settings";
import type { PickerProduct } from "@/components/ProductPicker";

export type StockFormData = {
  products: PickerProduct[];
  locations: { id: string; name: string }[];
  onHand: Record<string, Record<string, number>>; // productId -> locationId -> onHand
  defaultReceiveLocationId: string | null;
  allowNegativeStock: boolean;
  currencySymbol: string;
};

export async function loadStockFormData(): Promise<StockFormData> {
  const [products, locations, levels, settings] = await Promise.all([
    prisma.product.findMany({
      where: { status: "active" },
      orderBy: { name: "asc" },
      select: { id: true, sku: true, name: true, barcode: true, unit: true },
    }),
    prisma.location.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.stockLevel.findMany({
      select: { productId: true, locationId: true, onHand: true },
    }),
    requireSettings(),
  ]);

  const onHand: Record<string, Record<string, number>> = {};
  for (const l of levels) {
    (onHand[l.productId] ??= {})[l.locationId] = l.onHand;
  }

  return {
    products,
    locations,
    onHand,
    defaultReceiveLocationId: settings.defaultReceiveLocationId,
    allowNegativeStock: settings.allowNegativeStock,
    currencySymbol: settings.currencySymbol,
  };
}
