import { formatCents } from "./money";

/** Human label for a movement's direction (from → to). */
export function movementDirection(m: {
  type: string;
  fromLocation?: { name: string } | null;
  toLocation?: { name: string } | null;
}): string {
  const from = m.fromLocation?.name;
  const to = m.toLocation?.name;
  if (from && to) return `${from} → ${to}`;
  if (to) return `→ ${to}`;
  if (from) return `${from} →`;
  return "—";
}

export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toISOString().slice(0, 10);
}

export function formatDateTime(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toISOString().slice(0, 16).replace("T", " ") + " UTC";
}

export { formatCents };
