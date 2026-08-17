import { describe, expect, it } from "vitest";
import {
  adjustDirection,
  canRemoveStock,
  deriveOnHand,
  deriveTotalOnHand,
  inventoryValue,
  isLowStock,
  isOutOfStock,
  signedQtyForLocation,
  suggestedOrderQty,
  weightedAverageCost,
  type MovementLike,
} from "./inventory";

const A = "loc-a";
const B = "loc-b";

describe("signedQtyForLocation", () => {
  it("adds on receive at destination", () => {
    const m: MovementLike = { type: "receive", qty: 10, fromLocationId: null, toLocationId: A };
    expect(signedQtyForLocation(m, A)).toBe(10);
    expect(signedQtyForLocation(m, B)).toBe(0);
  });

  it("subtracts on ship at source", () => {
    const m: MovementLike = { type: "ship", qty: 4, fromLocationId: A, toLocationId: null };
    expect(signedQtyForLocation(m, A)).toBe(-4);
  });

  it("nets a transfer across both locations", () => {
    const m: MovementLike = { type: "transfer", qty: 3, fromLocationId: A, toLocationId: B };
    expect(signedQtyForLocation(m, A)).toBe(-3);
    expect(signedQtyForLocation(m, B)).toBe(3);
  });
});

describe("deriveOnHand", () => {
  const movements: MovementLike[] = [
    { type: "receive", qty: 20, fromLocationId: null, toLocationId: A },
    { type: "ship", qty: 5, fromLocationId: A, toLocationId: null },
    { type: "transfer", qty: 8, fromLocationId: A, toLocationId: B },
    { type: "adjust", qty: 2, fromLocationId: null, toLocationId: A }, // found +2
    { type: "adjust", qty: 1, fromLocationId: B, toLocationId: null }, // loss -1
  ];

  it("derives per-location on-hand from the ledger", () => {
    expect(deriveOnHand(movements, A)).toBe(20 - 5 - 8 + 2); // 9
    expect(deriveOnHand(movements, B)).toBe(8 - 1); // 7
  });

  it("derives total on-hand ignoring transfers", () => {
    // total = 20 -5 +2 -1 = 16 ; transfer nets zero
    expect(deriveTotalOnHand(movements)).toBe(16);
    expect(deriveOnHand(movements, A) + deriveOnHand(movements, B)).toBe(16);
  });
});

describe("adjustDirection", () => {
  it("sets destination for a positive correction", () => {
    expect(adjustDirection(5, A)).toEqual({ qty: 5, fromLocationId: null, toLocationId: A });
  });

  it("sets source for a negative correction", () => {
    expect(adjustDirection(-3, A)).toEqual({ qty: 3, fromLocationId: A, toLocationId: null });
  });

  it("treats zero as a (zero-qty) destination adjust", () => {
    expect(adjustDirection(0, A)).toEqual({ qty: 0, fromLocationId: null, toLocationId: A });
  });
});

describe("weightedAverageCost", () => {
  it("blends existing value with a new receipt", () => {
    // 10 @ 100c = 1000 ; receive 10 @ 200c = 2000 ; total 3000/20 = 150
    expect(
      weightedAverageCost({
        onHandQtyBefore: 10,
        currentCostCents: 100,
        receivedQty: 10,
        receiptUnitCostCents: 200,
      }),
    ).toBe(150);
  });

  it("uses the receipt cost when starting from zero", () => {
    expect(
      weightedAverageCost({
        onHandQtyBefore: 0,
        currentCostCents: 0,
        receivedQty: 5,
        receiptUnitCostCents: 349,
      }),
    ).toBe(349);
  });

  it("rounds half up in integer cents", () => {
    // 1 @ 100 = 100 ; +2 @ 101 = 202 ; total 302/3 = 100.67 -> 101
    expect(
      weightedAverageCost({
        onHandQtyBefore: 1,
        currentCostCents: 100,
        receivedQty: 2,
        receiptUnitCostCents: 101,
      }),
    ).toBe(101);
  });

  it("leaves cost unchanged for a zero receipt", () => {
    expect(
      weightedAverageCost({
        onHandQtyBefore: 4,
        currentCostCents: 250,
        receivedQty: 0,
        receiptUnitCostCents: 999,
      }),
    ).toBe(250);
  });

  it("falls back to receipt cost when prior on-hand is negative", () => {
    expect(
      weightedAverageCost({
        onHandQtyBefore: -3,
        currentCostCents: 100,
        receivedQty: 2,
        receiptUnitCostCents: 500,
      }),
    ).toBe(500);
  });
});

describe("canRemoveStock", () => {
  it("blocks removal that would go negative", () => {
    expect(canRemoveStock(3, 5, false)).toBe(false);
  });

  it("permits removal down to exactly zero", () => {
    expect(canRemoveStock(5, 5, false)).toBe(true);
  });

  it("permits going negative when allowed", () => {
    expect(canRemoveStock(3, 5, true)).toBe(true);
  });
});

describe("low-stock / out-of-stock predicates", () => {
  it("flags low stock at or below reorder point", () => {
    expect(isLowStock(5, 5)).toBe(true);
    expect(isLowStock(4, 5)).toBe(true);
    expect(isLowStock(6, 5)).toBe(false);
  });

  it("ignores products with no reorder point", () => {
    expect(isLowStock(0, 0)).toBe(false);
  });

  it("flags out of stock at or below zero", () => {
    expect(isOutOfStock(0)).toBe(true);
    expect(isOutOfStock(-2)).toBe(true);
    expect(isOutOfStock(1)).toBe(false);
  });
});

describe("suggestedOrderQty", () => {
  it("uses the reorder qty when it clears the gap", () => {
    expect(suggestedOrderQty(2, 5, 20)).toBe(20);
  });

  it("closes the gap when reorder qty is too small", () => {
    expect(suggestedOrderQty(0, 100, 10)).toBe(100);
  });

  it("returns zero when not below reorder point", () => {
    expect(suggestedOrderQty(10, 5, 0)).toBe(0);
  });
});

describe("inventoryValue", () => {
  it("multiplies qty by unit cost exactly", () => {
    expect(inventoryValue(12, 833)).toBe(9996);
  });
});
