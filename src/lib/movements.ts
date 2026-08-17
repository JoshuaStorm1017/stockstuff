import type { Prisma } from "../../generated/prisma/client";

export type MovementFilter = {
  type?: string;
  product?: string;
  location?: string;
  user?: string;
  from?: string;
  to?: string;
  reference?: string;
};

const VALID_TYPES = new Set(["receive", "ship", "adjust", "transfer"]);

/** Build a Prisma where-clause for the movement ledger from URL filters. */
export function buildMovementWhere(f: MovementFilter): Prisma.StockMovementWhereInput {
  const where: Prisma.StockMovementWhereInput = {};

  if (f.type && VALID_TYPES.has(f.type)) {
    where.type = f.type as "receive" | "ship" | "adjust" | "transfer";
  }
  if (f.product) where.productId = f.product;
  if (f.user) where.userId = f.user;
  if (f.location) {
    where.OR = [{ fromLocationId: f.location }, { toLocationId: f.location }];
  }
  if (f.reference) {
    where.reference = { contains: f.reference };
  }
  if (f.from || f.to) {
    const createdAt: Prisma.DateTimeFilter = {};
    if (f.from) createdAt.gte = new Date(f.from);
    if (f.to) {
      const toDate = new Date(f.to);
      toDate.setUTCHours(23, 59, 59, 999);
      createdAt.lte = toDate;
    }
    where.createdAt = createdAt;
  }
  return where;
}

export function filterFromParams(
  sp: Record<string, string | string[] | undefined>,
): MovementFilter {
  const get = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  return {
    type: get("type"),
    product: get("product"),
    location: get("location"),
    user: get("user"),
    from: get("from"),
    to: get("to"),
    reference: get("reference"),
  };
}
