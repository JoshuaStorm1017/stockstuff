/**
 * Integrity tool: rebuilds every StockLevel row from the immutable
 * StockMovement ledger and reports any drift, proving the ledger — not the
 * cache — is the source of truth for on-hand quantities.
 *
 * Standalone Node script (run via `tsx`); cannot import anything that pulls
 * in the `server-only` package, so it builds its own Prisma client.
 */
import "dotenv/config";
import { PrismaClient } from "../generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { getDatabaseUrl } from "../src/lib/env";
import { signedQtyForLocation, type MovementLike } from "../src/lib/inventory";

const adapter = new PrismaBetterSqlite3({ url: getDatabaseUrl() });
const prisma = new PrismaClient({ adapter });

async function main() {
  const movements = await prisma.stockMovement.findMany({
    select: { type: true, productId: true, qty: true, fromLocationId: true, toLocationId: true },
  });
  const existingLevels = await prisma.stockLevel.findMany();

  // Compute expected on-hand for every (productId, locationId) pair that
  // appears anywhere in the ledger or the current cache.
  const pairKey = (productId: string, locationId: string) => `${productId}::${locationId}`;
  const pairs = new Set<string>();
  for (const m of movements) {
    if (m.fromLocationId) pairs.add(pairKey(m.productId, m.fromLocationId));
    if (m.toLocationId) pairs.add(pairKey(m.productId, m.toLocationId));
  }
  for (const lvl of existingLevels) {
    pairs.add(pairKey(lvl.productId, lvl.locationId));
  }

  const expected = new Map<string, number>();
  for (const key of pairs) {
    const [productId, locationId] = key.split("::");
    const relevant: MovementLike[] = movements.filter(
      (m) => m.productId === productId && (m.fromLocationId === locationId || m.toLocationId === locationId),
    );
    const total = relevant.reduce((sum, m) => sum + signedQtyForLocation(m, locationId), 0);
    expected.set(key, total);
  }

  const cached = new Map<string, { id: string; onHand: number }>();
  for (const lvl of existingLevels) {
    cached.set(pairKey(lvl.productId, lvl.locationId), { id: lvl.id, onHand: lvl.onHand });
  }

  let drifted = 0;
  const drifts: { productId: string; locationId: string; cached: number; ledger: number }[] = [];

  await prisma.$transaction(async (tx) => {
    for (const [key, ledgerValue] of expected) {
      const [productId, locationId] = key.split("::");
      const existing = cached.get(key);
      const cachedValue = existing?.onHand ?? 0;
      if (cachedValue !== ledgerValue) {
        drifted++;
        drifts.push({ productId, locationId, cached: cachedValue, ledger: ledgerValue });
      }
      if (existing) {
        if (existing.onHand !== ledgerValue) {
          await tx.stockLevel.update({ where: { id: existing.id }, data: { onHand: ledgerValue } });
        }
      } else {
        await tx.stockLevel.create({ data: { productId, locationId, onHand: ledgerValue } });
      }
    }

    // Any cached row whose pair isn't in `expected` at all (shouldn't happen,
    // but proves the recompute is authoritative) gets zeroed.
    for (const lvl of existingLevels) {
      const key = pairKey(lvl.productId, lvl.locationId);
      if (!expected.has(key) && lvl.onHand !== 0) {
        drifted++;
        drifts.push({ productId: lvl.productId, locationId: lvl.locationId, cached: lvl.onHand, ledger: 0 });
        await tx.stockLevel.update({ where: { id: lvl.id }, data: { onHand: 0 } });
      }
    }
  });

  console.log(`Recompute complete. Checked ${expected.size} product×location pair(s) from ${movements.length} ledger row(s).`);
  if (drifted === 0) {
    console.log("Drift: 0. StockLevel cache matches the ledger exactly.");
  } else {
    console.log(`Drift: ${drifted} row(s) corrected:`);
    for (const d of drifts) {
      console.log(`  product=${d.productId} location=${d.locationId} cached=${d.cached} ledger=${d.ledger}`);
    }
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
