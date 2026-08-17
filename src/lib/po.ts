/**
 * Pure purchase-order domain logic — status transitions, outstanding tracking,
 * totals. No I/O. Unit-tested (see po.test.ts).
 */

import { extendedValue, sumCents } from "./money";

export type PoStatus =
  | "draft"
  | "ordered"
  | "partially_received"
  | "received"
  | "closed";

export type PoLineLike = {
  orderedQty: number;
  receivedQty: number;
  unitCost: number;
};

/** Outstanding (not-yet-received) quantity on a line, floored at zero. */
export function lineOutstanding(line: PoLineLike): number {
  return Math.max(0, line.orderedQty - line.receivedQty);
}

/** True while a line still has outstanding quantity. */
export function isLineOutstanding(line: PoLineLike): boolean {
  return lineOutstanding(line) > 0;
}

/** Total ordered value of a PO (Σ orderedQty × unitCost), integer cents. */
export function poTotalCost(lines: PoLineLike[]): number {
  return sumCents(lines.map((l) => extendedValue(l.orderedQty, l.unitCost)));
}

/** Total received value of a PO (Σ receivedQty × unitCost), integer cents. */
export function poReceivedCost(lines: PoLineLike[]): number {
  return sumCents(lines.map((l) => extendedValue(l.receivedQty, l.unitCost)));
}

/** Fraction (0..1) of ordered units received across all lines. */
export function poReceivedProgress(lines: PoLineLike[]): number {
  const ordered = lines.reduce((s, l) => s + l.orderedQty, 0);
  if (ordered <= 0) return 0;
  const received = lines.reduce((s, l) => s + Math.min(l.receivedQty, l.orderedQty), 0);
  return Math.min(1, received / ordered);
}

/**
 * Compute the status a PO should hold after a receipt, given its line state.
 * Only meaningful for POs currently in `ordered` / `partially_received`.
 *   * every line fully received  → received
 *   * some but not all received  → partially_received
 *   * nothing received yet       → ordered
 */
export function poStatusAfterReceipt(lines: PoLineLike[]): PoStatus {
  const anyReceived = lines.some((l) => l.receivedQty > 0);
  const allReceived = lines.every((l) => l.receivedQty >= l.orderedQty);
  if (allReceived) return "received";
  if (anyReceived) return "partially_received";
  return "ordered";
}

/** Whether receiving is permitted against a PO in the given status. */
export function canReceive(status: PoStatus): boolean {
  return status === "ordered" || status === "partially_received";
}

/** Whether a PO's lines may still be edited (only while draft). */
export function canEditLines(status: PoStatus): boolean {
  return status === "draft";
}

/** Whether a PO can be marked ordered. */
export function canMarkOrdered(status: PoStatus): boolean {
  return status === "draft";
}

/** Whether a PO can be closed (any non-terminal state past draft). */
export function canClose(status: PoStatus): boolean {
  return (
    status === "ordered" ||
    status === "partially_received" ||
    status === "received"
  );
}

/**
 * Validate and clamp a per-line received quantity. Receiving more than
 * outstanding is rejected unless over-receipt is allowed.
 */
export function validateReceiveQty(
  line: PoLineLike,
  qty: number,
  allowOverReceipt: boolean,
): { ok: true } | { ok: false; error: string } {
  if (!Number.isInteger(qty) || qty < 0) {
    return { ok: false, error: "Received quantity must be a non-negative integer." };
  }
  if (!allowOverReceipt && qty > lineOutstanding(line)) {
    return {
      ok: false,
      error: `Cannot receive ${qty}; only ${lineOutstanding(line)} outstanding.`,
    };
  }
  return { ok: true };
}

/** Generate the next human-readable PO number from a running count. */
export function nextPoNumber(existingCount: number): string {
  return `PO-${String(existingCount + 1).padStart(4, "0")}`;
}

const STATUS_LABELS: Record<PoStatus, string> = {
  draft: "Draft",
  ordered: "Ordered",
  partially_received: "Partially received",
  received: "Received",
  closed: "Closed",
};

export function poStatusLabel(status: PoStatus): string {
  return STATUS_LABELS[status] ?? status;
}
