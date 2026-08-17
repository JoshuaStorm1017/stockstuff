/**
 * Money is always stored and passed around as integer cents to avoid floating
 * point rounding errors. These helpers are the only place conversion to/from a
 * human decimal string happens. `stockstuff` is single-currency; the currency is
 * a display symbol configured in Settings.
 */

/** Round-half-up division of two integers, returning an integer. */
export function roundHalfUpDiv(numerator: number, denominator: number): number {
  if (denominator === 0) {
    throw new Error("Division by zero");
  }
  // Work in a sign-aware way so half-up rounds toward +Infinity on ties for
  // positive results and behaves symmetrically.
  const sign = Math.sign(numerator) * Math.sign(denominator);
  const absN = Math.abs(numerator);
  const absD = Math.abs(denominator);
  const rounded = Math.floor((absN + absD / 2) / absD);
  return sign < 0 ? -rounded : rounded;
}

/** Format integer cents as a currency string using the given symbol. */
export function formatCents(cents: number, symbol = "$"): string {
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  const wholeStr = whole.toLocaleString("en-US");
  const fracStr = frac.toString().padStart(2, "0");
  return `${negative ? "-" : ""}${symbol}${wholeStr}.${fracStr}`;
}

/**
 * Parse a human-entered decimal amount ("12.5", "$12.50", "1,200.00") into
 * integer cents. Throws on invalid input.
 */
export function parseAmountToCents(input: string): number {
  const cleaned = input.replace(/[,$\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    throw new Error(`Invalid amount: "${input}"`);
  }
  const [wholePart, fractionPart = ""] = cleaned.split(".");
  const paddedFraction = (fractionPart + "00").slice(0, 2);
  const cents = Number(wholePart) * 100 + Number(paddedFraction);
  if (!Number.isFinite(cents) || cents < 0) {
    throw new Error(`Invalid amount: "${input}"`);
  }
  return Math.round(cents);
}

export function sumCents(amounts: number[]): number {
  return amounts.reduce((sum, a) => sum + a, 0);
}

/** Extended-value of a quantity at a unit cost, in integer cents (exact). */
export function extendedValue(qty: number, unitCostCents: number): number {
  return qty * unitCostCents;
}
