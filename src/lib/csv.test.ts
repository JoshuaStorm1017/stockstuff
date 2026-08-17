import { describe, expect, it } from "vitest";
import { toCsv } from "./csv";

describe("toCsv", () => {
  it("returns empty string for no rows", () => {
    expect(toCsv([])).toBe("");
  });

  it("emits a header row from the first object's keys", () => {
    const csv = toCsv([{ sku: "A1", name: "Widget" }]);
    expect(csv).toBe("sku,name\r\nA1,Widget");
  });

  it("quotes cells containing commas, quotes, and newlines", () => {
    const csv = toCsv([{ note: 'a,b', desc: 'she said "hi"', extra: "line1\nline2" }]);
    expect(csv).toBe(
      'note,desc,extra\r\n"a,b","she said ""hi""","line1\nline2"',
    );
  });

  it("renders null/undefined as empty cells", () => {
    const csv = toCsv([{ a: null, b: undefined, c: 0 }]);
    expect(csv).toBe("a,b,c\r\n,,0");
  });
});
