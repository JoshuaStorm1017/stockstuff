import { describe, expect, it } from "vitest";
import {
  canClose,
  canEditLines,
  canReceive,
  lineOutstanding,
  nextPoNumber,
  poReceivedProgress,
  poStatusAfterReceipt,
  poTotalCost,
  validateReceiveQty,
  type PoLineLike,
} from "./po";

const lines = (): PoLineLike[] => [
  { orderedQty: 10, receivedQty: 0, unitCost: 500 },
  { orderedQty: 4, receivedQty: 0, unitCost: 1250 },
];

describe("lineOutstanding", () => {
  it("computes remaining", () => {
    expect(lineOutstanding({ orderedQty: 10, receivedQty: 3, unitCost: 0 })).toBe(7);
  });
  it("floors at zero on over-receipt", () => {
    expect(lineOutstanding({ orderedQty: 10, receivedQty: 12, unitCost: 0 })).toBe(0);
  });
});

describe("poTotalCost", () => {
  it("sums ordered value in cents", () => {
    // 10*500 + 4*1250 = 5000 + 5000 = 10000
    expect(poTotalCost(lines())).toBe(10000);
  });
});

describe("poStatusAfterReceipt", () => {
  it("stays ordered when nothing received", () => {
    expect(poStatusAfterReceipt(lines())).toBe("ordered");
  });

  it("is partially_received when some received", () => {
    const l = lines();
    l[0].receivedQty = 5;
    expect(poStatusAfterReceipt(l)).toBe("partially_received");
  });

  it("is received when all lines complete", () => {
    const l = lines();
    l[0].receivedQty = 10;
    l[1].receivedQty = 4;
    expect(poStatusAfterReceipt(l)).toBe("received");
  });
});

describe("poReceivedProgress", () => {
  it("reports fractional progress", () => {
    const l = lines();
    l[0].receivedQty = 7; // 7 of 14 total
    expect(poReceivedProgress(l)).toBeCloseTo(0.5, 5);
  });
});

describe("transition guards", () => {
  it("only receives against ordered / partially_received", () => {
    expect(canReceive("ordered")).toBe(true);
    expect(canReceive("partially_received")).toBe(true);
    expect(canReceive("draft")).toBe(false);
    expect(canReceive("received")).toBe(false);
    expect(canReceive("closed")).toBe(false);
  });

  it("only edits lines while draft", () => {
    expect(canEditLines("draft")).toBe(true);
    expect(canEditLines("ordered")).toBe(false);
  });

  it("closes any active-past-draft state", () => {
    expect(canClose("ordered")).toBe(true);
    expect(canClose("partially_received")).toBe(true);
    expect(canClose("received")).toBe(true);
    expect(canClose("draft")).toBe(false);
    expect(canClose("closed")).toBe(false);
  });
});

describe("validateReceiveQty", () => {
  const line: PoLineLike = { orderedQty: 10, receivedQty: 3, unitCost: 100 };

  it("accepts within outstanding", () => {
    expect(validateReceiveQty(line, 7, false).ok).toBe(true);
  });

  it("rejects over outstanding without over-receipt", () => {
    const res = validateReceiveQty(line, 8, false);
    expect(res.ok).toBe(false);
  });

  it("allows over-receipt when permitted", () => {
    expect(validateReceiveQty(line, 100, true).ok).toBe(true);
  });

  it("rejects negatives", () => {
    expect(validateReceiveQty(line, -1, true).ok).toBe(false);
  });
});

describe("nextPoNumber", () => {
  it("zero-pads sequentially", () => {
    expect(nextPoNumber(0)).toBe("PO-0001");
    expect(nextPoNumber(41)).toBe("PO-0042");
  });
});
