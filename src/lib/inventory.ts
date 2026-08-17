/**
 * Pure inventory domain logic — the risky math. No I/O, no Prisma. Everything
 * here is unit-tested (see inventory.test.ts).
 *
 * Conventions:
 *   * All money is integer cents.
 *   * `qty` on a movement is a positive magnitude; direction/sign is implied by
 *     the movement type and which of from/to locations is set.
 */

import { extendedValue, roundHalfUpDiv } from "./money";

export type MovementType = "receive" | "ship" | "adjust" | "transfer";

export type MovementLike = {
  type: MovementType;
  qty: number;
  fromLocationId: string | null;
  toLocationId: string | null;
};

/**
 * The signed contribution of a movement to on-hand at a specific location.
 *   receive  → +qty at toLocation
 *   ship     → −qty at fromLocation
 *   adjust   → +qty at toLocation OR −qty at fromLocation (whichever is set)
 *   transfer → −qty at fromLocation, +qty at toLocation
 */
export function signedQtyForLocation(
  movement: MovementLike,
  locationId: string,
): number {
  let delta = 0;
  if (movement.toLocationId === locationId) delta += movement.qty;
  if (movement.fromLocationId === locationId) delta -= movement.qty;
  return delta;
}

/** Derive on-hand for a product×location by summing the ledger. */
export function deriveOnHand(
  movements: MovementLike[],
  locationId: string,
): number {
  return movements.reduce(
    (sum, m) => sum + signedQtyForLocation(m, locationId),
    0,
  );
}

/** Derive total on-hand across every location for a product. */
export function deriveTotalOnHand(movements: MovementLike[]): number {
  return movements.reduce((sum, m) => {
    if (m.type === "receive") return sum + m.qty;
    if (m.type === "ship") return sum - m.qty;
    if (m.type === "transfer") return sum; // net zero across locations
    // adjust: + if to set, − if from set
    if (m.toLocationId) return sum + m.qty;
    if (m.fromLocationId) return sum - m.qty;
    return sum;
  }, 0);
}

/**
 * Given a signed on-hand correction (counted − current), return the movement
 * direction fields for an `adjust`.
 *   delta >= 0 → toLocation set (stock added / found)
 *   delta <  0 → fromLocation set (stock removed / lost)
 * The stored qty is the magnitude.
 */
export function adjustDirection(
  delta: number,
  locationId: string,
): { qty: number; fromLocationId: string | null; toLocationId: string | null } {
  if (delta >= 0) {
    return { qty: delta, fromLocationId: null, toLocationId: locationId };
  }
  return { qty: -delta, fromLocationId: locationId, toLocationId: null };
}

/**
 * Weighted-average unit cost recomputation on receive.
 *   newCost = (onHandValueBefore + receivedQty × receiptUnitCost)
 *             / (onHandQtyBefore + receivedQty)     [round-half-up, integer cents]
 * where onHandValueBefore = onHandQtyBefore × currentCost.
 *
 * Edge cases:
 *   * denominator ≤ 0 (e.g. was negative and stays ≤0) → fall back to the receipt
 *     unit cost, which is the only reliable signal.
 *   * receivedQty ≤ 0 → cost unchanged.
 */
export function weightedAverageCost(params: {
  onHandQtyBefore: number;
  currentCostCents: number;
  receivedQty: number;
  receiptUnitCostCents: number;
}): number {
  const {
    onHandQtyBefore,
    currentCostCents,
    receivedQty,
    receiptUnitCostCents,
  } = params;

  if (receivedQty <= 0) return currentCostCents;

  const denominator = onHandQtyBefore + receivedQty;
  if (denominator <= 0) return receiptUnitCostCents;

  const valueBefore = extendedValue(
    Math.max(onHandQtyBefore, 0),
    currentCostCents,
  );
  const valueReceived = extendedValue(receivedQty, receiptUnitCostCents);
  const effectiveDenom = Math.max(onHandQtyBefore, 0) + receivedQty;
  return roundHalfUpDiv(valueBefore + valueReceived, effectiveDenom);
}

/**
 * Whether a ship/transfer of `qty` from a location with `onHand` on hand is
 * permitted. Blocked when it would drive on-hand negative unless negatives are
 * explicitly allowed.
 */
export function canRemoveStock(
  onHand: number,
  qty: number,
  allowNegative: boolean,
): boolean {
  if (allowNegative) return true;
  return onHand - qty >= 0;
}

/** A product is low-stock when it has a reorder point set and is at/below it. */
export function isLowStock(totalOnHand: number, reorderPoint: number): boolean {
  return reorderPoint > 0 && totalOnHand <= reorderPoint;
}

/** A product is out of stock when total on-hand is at or below zero. */
export function isOutOfStock(totalOnHand: number): boolean {
  return totalOnHand <= 0;
}

/**
 * Suggested reorder quantity for a low-stock product: enough to clear the gap
 * back to the reorder point, but never less than the configured reorder qty.
 */
export function suggestedOrderQty(
  totalOnHand: number,
  reorderPoint: number,
  reorderQty: number,
): number {
  const gap = Math.max(0, reorderPoint - totalOnHand);
  return Math.max(reorderQty, gap);
}

/** Inventory value for a line: qty × unit cost (integer cents). */
export function inventoryValue(qty: number, unitCostCents: number): number {
  return extendedValue(qty, unitCostCents);
}
