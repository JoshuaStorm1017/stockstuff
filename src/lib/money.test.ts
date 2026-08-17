import { describe, expect, it } from "vitest";
import {
  extendedValue,
  formatCents,
  parseAmountToCents,
  roundHalfUpDiv,
  sumCents,
} from "./money";

describe("parseAmountToCents", () => {
  it("parses whole dollar amounts", () => {
    expect(parseAmountToCents("12")).toBe(1200);
  });

  it("parses decimal amounts", () => {
    expect(parseAmountToCents("12.5")).toBe(1250);
    expect(parseAmountToCents("12.50")).toBe(1250);
    expect(parseAmountToCents("12.05")).toBe(1205);
  });

  it("strips currency symbols, commas, and whitespace", () => {
    expect(parseAmountToCents("$1,200.00")).toBe(120000);
    expect(parseAmountToCents(" 42.10 ")).toBe(4210);
  });

  it("throws on invalid input", () => {
    expect(() => parseAmountToCents("abc")).toThrow();
    expect(() => parseAmountToCents("-5")).toThrow();
    expect(() => parseAmountToCents("5.999")).toThrow();
  });
});

describe("roundHalfUpDiv", () => {
  it("rounds halves up", () => {
    expect(roundHalfUpDiv(5, 2)).toBe(3); // 2.5 -> 3
    expect(roundHalfUpDiv(7, 2)).toBe(4); // 3.5 -> 4
  });

  it("rounds below-half down", () => {
    expect(roundHalfUpDiv(4, 3)).toBe(1); // 1.33 -> 1
    expect(roundHalfUpDiv(5, 3)).toBe(2); // 1.66 -> 2
  });

  it("is exact on clean divisions", () => {
    expect(roundHalfUpDiv(100, 4)).toBe(25);
  });

  it("throws on division by zero", () => {
    expect(() => roundHalfUpDiv(1, 0)).toThrow();
  });
});

describe("formatCents", () => {
  it("formats cents with thousands separators", () => {
    expect(formatCents(120000)).toBe("$1,200.00");
    expect(formatCents(150)).toBe("$1.50");
    expect(formatCents(5)).toBe("$0.05");
  });

  it("respects a custom symbol", () => {
    expect(formatCents(2500, "€")).toBe("€25.00");
  });

  it("handles negatives", () => {
    expect(formatCents(-499)).toBe("-$4.99");
  });
});

describe("sumCents / extendedValue", () => {
  it("sums arrays", () => {
    expect(sumCents([100, 200, 300])).toBe(600);
    expect(sumCents([])).toBe(0);
  });

  it("computes extended value exactly", () => {
    expect(extendedValue(7, 349)).toBe(2443);
  });
});
