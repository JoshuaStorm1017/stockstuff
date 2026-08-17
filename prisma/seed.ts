/**
 * Realistic demo dataset for stockstuff.
 *
 * Loads ~40 products across 6 categories, 3 locations, 4 suppliers, ~200
 * historical movements (receives, ships, adjusts, transfers) spread over the
 * last 90 days, and 3 purchase orders in varied states (draft,
 * partially-received, closed).
 *
 * Idempotent: no-ops if a User already exists, unless run with --force, which
 * wipes every table and reseeds from scratch.
 *
 * This is a standalone Node script (run via `tsx`), NOT part of the Next.js
 * server bundle, so it cannot import anything that pulls in the `server-only`
 * package (e.g. src/lib/db.ts, src/lib/auth.ts, src/lib/stock.ts). It builds
 * its own Prisma client and duplicates the small amount of ledger-application
 * logic it needs, reusing the pure (server-only-free) modules in src/lib.
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient, Prisma } from "../generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { getDatabaseUrl } from "../src/lib/env";
import { weightedAverageCost, adjustDirection, type MovementType } from "../src/lib/inventory";

const adapter = new PrismaBetterSqlite3({ url: getDatabaseUrl() });
const prisma = new PrismaClient({ adapter });

type Tx = Prisma.TransactionClient;

const FORCE = process.argv.includes("--force");

// ---------------------------------------------------------------------------
// Movement application (mirrors src/lib/stock.ts applyMovementTx, minus the
// `server-only` guard, so it can run from a plain Node script).
// ---------------------------------------------------------------------------

async function onHandFor(tx: Tx, productId: string, locationId: string): Promise<number> {
  const row = await tx.stockLevel.findUnique({
    where: { productId_locationId: { productId, locationId } },
  });
  return row?.onHand ?? 0;
}

async function totalOnHandFor(tx: Tx, productId: string): Promise<number> {
  const agg = await tx.stockLevel.aggregate({
    where: { productId },
    _sum: { onHand: true },
  });
  return agg._sum.onHand ?? 0;
}

async function bumpLevel(tx: Tx, productId: string, locationId: string, delta: number): Promise<void> {
  const existing = await tx.stockLevel.findUnique({
    where: { productId_locationId: { productId, locationId } },
  });
  if (existing) {
    await tx.stockLevel.update({ where: { id: existing.id }, data: { onHand: existing.onHand + delta } });
  } else {
    await tx.stockLevel.create({ data: { productId, locationId, onHand: delta } });
  }
}

type MovementInput = {
  type: MovementType;
  productId: string;
  qty: number;
  fromLocationId: string | null;
  toLocationId: string | null;
  unitCost?: number | null;
  reason?: "damage" | "loss" | "found" | "count" | "expiry" | "other" | null;
  reference?: string | null;
  note?: string | null;
  purchaseOrderId?: string | null;
  userId: string;
  createdAt: Date;
};

async function applyMovement(tx: Tx, input: MovementInput): Promise<void> {
  if (input.type === "receive" && input.qty > 0 && input.unitCost != null) {
    const product = await tx.product.findUnique({ where: { id: input.productId } });
    if (!product) throw new Error("Product not found");
    const onHandQtyBefore = await totalOnHandFor(tx, input.productId);
    const newCost = weightedAverageCost({
      onHandQtyBefore,
      currentCostCents: product.cost,
      receivedQty: input.qty,
      receiptUnitCostCents: input.unitCost,
    });
    if (newCost !== product.cost) {
      await tx.product.update({ where: { id: input.productId }, data: { cost: newCost } });
    }
  }

  await tx.stockMovement.create({
    data: {
      type: input.type,
      productId: input.productId,
      fromLocationId: input.fromLocationId,
      toLocationId: input.toLocationId,
      qty: input.qty,
      unitCost: input.unitCost ?? null,
      reason: input.reason ?? null,
      reference: input.reference ?? null,
      note: input.note ?? null,
      purchaseOrderId: input.purchaseOrderId ?? null,
      userId: input.userId,
      createdAt: input.createdAt,
    },
  });

  if (input.toLocationId) await bumpLevel(tx, input.productId, input.toLocationId, input.qty);
  if (input.fromLocationId) await bumpLevel(tx, input.productId, input.fromLocationId, -input.qty);
}

// ---------------------------------------------------------------------------
// Deterministic-ish RNG so reseeds are stable in shape (not required, but
// makes local debugging saner).
// ---------------------------------------------------------------------------

let seedState = 42;
function rand(): number {
  // xorshift32
  seedState ^= seedState << 13;
  seedState ^= seedState >>> 17;
  seedState ^= seedState << 5;
  seedState |= 0;
  return ((seedState >>> 0) % 1_000_000) / 1_000_000;
}
function randInt(min: number, max: number): number {
  return Math.floor(rand() * (max - min + 1)) + min;
}
function pick<T>(arr: T[]): T {
  return arr[randInt(0, arr.length - 1)];
}
function daysAgo(n: number, hourJitter = true): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  if (hourJitter) {
    d.setHours(randInt(7, 18), randInt(0, 59), randInt(0, 59), 0);
  }
  return d;
}

// ---------------------------------------------------------------------------
// Fixture data
// ---------------------------------------------------------------------------

const CATEGORIES = [
  { name: "Electronics", description: "Components, cables, and small devices" },
  { name: "Hardware", description: "Fasteners, tools, and mechanical parts" },
  { name: "Packaging", description: "Boxes, tape, and shipping materials" },
  { name: "Office Supplies", description: "Consumables for the front office" },
  { name: "Raw Materials", description: "Bulk inputs for assembly" },
  { name: "Safety Equipment", description: "PPE and warehouse safety gear" },
];

const LOCATIONS = [
  { name: "Main Warehouse", address: "1200 Industrial Pkwy, Springfield" },
  { name: "Downtown Storefront", address: "48 Market St, Springfield" },
  { name: "Mobile Van Stock", address: "Rolling stock — Van #3" },
];

const SUPPLIERS = [
  { name: "Meridian Components Co.", contactName: "Dana Wu", contactEmail: "orders@meridiancomponents.com", contactPhone: "555-0110", terms: "Net 30" },
  { name: "Ironclad Fasteners LLC", contactName: "Ray Ortiz", contactEmail: "sales@ironcladfasteners.com", contactPhone: "555-0142", terms: "Net 45" },
  { name: "Boxwright Packaging", contactName: "Nell Farrow", contactEmail: "hello@boxwright.co", contactPhone: "555-0173", terms: "Net 15" },
  { name: "Summit Safety Supply", contactName: "Priya Nair", contactEmail: "accounts@summitsafety.com", contactPhone: "555-0199", terms: "Net 30" },
];

type ProductSeed = {
  sku: string;
  name: string;
  description: string;
  category: string;
  unit: string;
  baseCost: number; // cents, starting weighted-avg cost before movements
  price: number; // cents
  barcode: string;
  reorderPoint: number;
  reorderQty: number;
  supplier: string;
};

function buildProducts(): ProductSeed[] {
  const specs: [string, string, string, string, number, number][] = [
    // [namePrefix, category, unit, supplier, baseCost, price]
    ["USB-C Cable 1m", "Electronics", "each", "Meridian Components Co.", 180, 599],
    ["USB-C Cable 2m", "Electronics", "each", "Meridian Components Co.", 240, 799],
    ["HDMI Cable 6ft", "Electronics", "each", "Meridian Components Co.", 320, 999],
    ["9V Battery Pack (4ct)", "Electronics", "box", "Meridian Components Co.", 450, 1199],
    ["AA Battery Case (24ct)", "Electronics", "box", "Meridian Components Co.", 650, 1499],
    ["LED Indicator Light", "Electronics", "each", "Meridian Components Co.", 90, 299],
    ["Circuit Board Standoff", "Electronics", "each", "Meridian Components Co.", 15, 49],
    ["Cooling Fan 80mm", "Electronics", "each", "Meridian Components Co.", 520, 1499],
    ["Power Adapter 12V", "Electronics", "each", "Meridian Components Co.", 780, 1999],
    ["Ribbon Cable 10-pin", "Electronics", "each", "Meridian Components Co.", 210, 599],
    ["M4 Hex Bolt (100ct)", "Hardware", "box", "Ironclad Fasteners LLC", 890, 1899],
    ["M6 Hex Bolt (100ct)", "Hardware", "box", "Ironclad Fasteners LLC", 1050, 2199],
    ["Wood Screw #8 (200ct)", "Hardware", "box", "Ironclad Fasteners LLC", 620, 1399],
    ["Washer Assortment Kit", "Hardware", "kit", "Ironclad Fasteners LLC", 340, 899],
    ["Cable Ties 8in (500ct)", "Hardware", "box", "Ironclad Fasteners LLC", 480, 1199],
    ["Threaded Rod 12in", "Hardware", "each", "Ironclad Fasteners LLC", 260, 699],
    ["Hinge Bracket Steel", "Hardware", "each", "Ironclad Fasteners LLC", 175, 449],
    ["Adjustable Wrench 10in", "Hardware", "each", "Ironclad Fasteners LLC", 940, 2299],
    ["Corrugated Box Small", "Packaging", "each", "Boxwright Packaging", 45, 129],
    ["Corrugated Box Medium", "Packaging", "each", "Boxwright Packaging", 68, 189],
    ["Corrugated Box Large", "Packaging", "each", "Boxwright Packaging", 95, 259],
    ["Packing Tape Roll", "Packaging", "each", "Boxwright Packaging", 220, 499],
    ["Bubble Wrap Roll 12in", "Packaging", "each", "Boxwright Packaging", 380, 899],
    ["Poly Mailer 10x13", "Packaging", "each", "Boxwright Packaging", 12, 39],
    ["Shipping Label Roll (500ct)", "Packaging", "roll", "Boxwright Packaging", 650, 1399],
    ["Void Fill Peanuts (bag)", "Packaging", "bag", "Boxwright Packaging", 410, 999],
    ["Copy Paper Ream", "Office Supplies", "each", "Boxwright Packaging", 340, 799],
    ["Ballpoint Pens (12ct)", "Office Supplies", "box", "Boxwright Packaging", 210, 549],
    ["Sticky Notes (12pk)", "Office Supplies", "box", "Boxwright Packaging", 380, 899],
    ["Stapler Heavy Duty", "Office Supplies", "each", "Boxwright Packaging", 620, 1399],
    ["File Folders (100ct)", "Office Supplies", "box", "Boxwright Packaging", 520, 1199],
    ["Aluminum Sheet 4x8", "Raw Materials", "each", "Ironclad Fasteners LLC", 3200, 6999],
    ["Steel Rod 1in x 6ft", "Raw Materials", "each", "Ironclad Fasteners LLC", 2100, 4599],
    ["PVC Pipe 2in x 10ft", "Raw Materials", "each", "Ironclad Fasteners LLC", 850, 1899],
    ["Plywood Sheet 3/4in", "Raw Materials", "each", "Ironclad Fasteners LLC", 4200, 8999],
    ["Rubber Gasket Sheet", "Raw Materials", "each", "Meridian Components Co.", 560, 1299],
    ["Nitrile Gloves (100ct)", "Safety Equipment", "box", "Summit Safety Supply", 780, 1799],
    ["Safety Glasses", "Safety Equipment", "each", "Summit Safety Supply", 320, 899],
    ["Hard Hat", "Safety Equipment", "each", "Summit Safety Supply", 1250, 2999],
    ["Hi-Vis Safety Vest", "Safety Equipment", "each", "Summit Safety Supply", 890, 1999],
    ["First Aid Kit Compact", "Safety Equipment", "each", "Summit Safety Supply", 1450, 3299],
  ];

  return specs.map(([name, category, unit, supplier, baseCost, price], i) => {
    const skuPrefix = category.slice(0, 3).toUpperCase();
    return {
      sku: `${skuPrefix}-${String(i + 1).padStart(4, "0")}`,
      name,
      description: `${name} — ${category.toLowerCase()} stock item.`,
      category,
      unit,
      baseCost,
      price,
      barcode: `0${String(100000000 + i * 7919).slice(0, 11)}`,
      reorderPoint: randInt(5, 30),
      reorderQty: randInt(20, 80),
      supplier,
    };
  });
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function wipeAll() {
  console.log("--force passed: wiping existing data...");
  await prisma.$transaction([
    prisma.stockMovement.deleteMany(),
    prisma.purchaseOrderLine.deleteMany(),
    prisma.purchaseOrder.deleteMany(),
    prisma.stockLevel.deleteMany(),
    prisma.session.deleteMany(),
    prisma.product.deleteMany(),
    prisma.location.deleteMany(),
    prisma.supplier.deleteMany(),
    prisma.category.deleteMany(),
    prisma.settings.deleteMany(),
    prisma.user.deleteMany(),
  ]);
}

async function main() {
  const existingUsers = await prisma.user.count();
  if (existingUsers > 0 && !FORCE) {
    console.log(
      `Seed skipped: ${existingUsers} user(s) already exist. Re-run with "npm run db:seed -- --force" to wipe and reseed.`,
    );
    return;
  }
  if (existingUsers > 0 && FORCE) {
    await wipeAll();
  }

  console.log("Seeding stockstuff demo data...");

  // --- Settings -------------------------------------------------------
  await prisma.settings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      orgName: "Springfield Supply Co.",
      currencySymbol: "$",
      allowNegativeStock: false,
      lowStockDigest: false,
    },
  });

  // --- Users ------------------------------------------------------------
  const adminPassword = "AdminDemo123!";
  const staffPassword = "StaffDemo123!";
  const admin = await prisma.user.create({
    data: {
      email: "admin@stockstuff.local",
      name: "Alex Rivera",
      passwordHash: await bcrypt.hash(adminPassword, 12),
      role: "admin",
      active: true,
    },
  });
  const staff = await prisma.user.create({
    data: {
      email: "staff@stockstuff.local",
      name: "Jordan Lee",
      passwordHash: await bcrypt.hash(staffPassword, 12),
      role: "staff",
      active: true,
    },
  });
  const users = [admin, staff];

  // --- Categories, locations, suppliers ---------------------------------
  const categoryByName = new Map<string, string>();
  for (const c of CATEGORIES) {
    const row = await prisma.category.create({ data: c });
    categoryByName.set(c.name, row.id);
  }

  const locations: Awaited<ReturnType<typeof prisma.location.create>>[] = [];
  for (const l of LOCATIONS) {
    const row = await prisma.location.create({ data: l });
    locations.push(row);
  }

  const supplierByName = new Map<string, string>();
  for (const s of SUPPLIERS) {
    const row = await prisma.supplier.create({ data: s });
    supplierByName.set(s.name, row.id);
  }

  await prisma.settings.update({
    where: { id: 1 },
    data: { defaultReceiveLocationId: locations[0].id },
  });

  // --- Products -----------------------------------------------------------
  const productSeeds = buildProducts();
  const products: (Awaited<ReturnType<typeof prisma.product.create>> & { baseCost: number })[] = [];
  for (const p of productSeeds) {
    const row = await prisma.product.create({
      data: {
        sku: p.sku,
        name: p.name,
        description: p.description,
        categoryId: categoryByName.get(p.category)!,
        unit: p.unit,
        cost: 0, // will be set by the first receive movement (weighted-average)
        price: p.price,
        barcode: p.barcode,
        reorderPoint: p.reorderPoint,
        reorderQty: p.reorderQty,
        preferredSupplierId: supplierByName.get(p.supplier)!,
        status: "active",
      },
    });
    products.push({ ...row, baseCost: p.baseCost });
  }
  // Archive a couple of products so the "archived" status and its guards are
  // exercised in the demo data too.
  const archivedProducts = products.slice(-2);
  for (const p of archivedProducts) {
    await prisma.product.update({ where: { id: p.id }, data: { status: "archived" } });
  }

  // --- Historical movements (~200, over the last 90 days) -----------------
  let movementCount = 0;
  await prisma.$transaction(
    async (tx) => {
      for (const product of products) {
        const isArchived = archivedProducts.some((a) => a.id === product.id);
        // Initial stock-up: 1-2 receives into 1-2 locations, 60-90 days ago.
        const initialReceives = randInt(1, 2);
        for (let i = 0; i < initialReceives; i++) {
          const loc = pick(locations);
          const qty = randInt(30, 150);
          // Small cost jitter around the base cost so weighted-average has
          // something real to compute across multiple receives.
          const jitter = randInt(-8, 8);
          const unitCost = Math.max(1, product.baseCost + jitter);
          await applyMovement(tx, {
            type: "receive",
            productId: product.id,
            qty,
            fromLocationId: null,
            toLocationId: loc.id,
            unitCost,
            reference: `INIT-${product.sku}`,
            note: "Initial stock-up",
            userId: pick(users).id,
            createdAt: daysAgo(randInt(75, 90)),
          });
          movementCount++;
        }

        if (isArchived) continue; // no further activity for archived items

        // A steady trickle of ships/adjusts/transfers/re-receives across the
        // last 75 days.
        const activityCount = randInt(3, 6);
        for (let i = 0; i < activityCount; i++) {
          const day = randInt(1, 74);
          const roll = rand();
          const loc = pick(locations);
          const onHand = await onHandFor(tx, product.id, loc.id);

          if (roll < 0.45 && onHand > 5) {
            // Ship some out.
            const qty = Math.min(onHand, randInt(1, Math.max(1, Math.floor(onHand / 3) || 1)));
            if (qty > 0) {
              await applyMovement(tx, {
                type: "ship",
                productId: product.id,
                qty,
                fromLocationId: loc.id,
                toLocationId: null,
                reference: `SO-${randInt(1000, 9999)}`,
                note: "Customer order fulfillment",
                userId: pick(users).id,
                createdAt: daysAgo(day),
              });
              movementCount++;
            }
          } else if (roll < 0.65) {
            // Re-receive (restock).
            const qty = randInt(10, 60);
            const jitter = randInt(-10, 15);
            const unitCost = Math.max(1, product.baseCost + jitter);
            await applyMovement(tx, {
              type: "receive",
              productId: product.id,
              qty,
              fromLocationId: null,
              toLocationId: loc.id,
              unitCost,
              reference: `PKG-${randInt(1000, 9999)}`,
              note: "Restock delivery",
              userId: pick(users).id,
              createdAt: daysAgo(day),
            });
            movementCount++;
          } else if (roll < 0.85) {
            // Transfer between two locations.
            const otherLocs = locations.filter((l) => l.id !== loc.id);
            const dest = pick(otherLocs);
            const srcOnHand = await onHandFor(tx, product.id, loc.id);
            const qty = Math.min(srcOnHand, randInt(1, 20));
            if (qty > 0) {
              await applyMovement(tx, {
                type: "transfer",
                productId: product.id,
                qty,
                fromLocationId: loc.id,
                toLocationId: dest.id,
                note: "Rebalance stock between locations",
                userId: pick(users).id,
                createdAt: daysAgo(day),
              });
              movementCount++;
            }
          } else {
            // Cycle-count adjustment.
            const current = await onHandFor(tx, product.id, loc.id);
            const reasons = ["damage", "loss", "found", "count", "expiry", "other"] as const;
            const delta = randInt(-4, 4);
            const counted = Math.max(0, current + delta);
            const dir = adjustDirection(counted - current, loc.id);
            if (dir.qty > 0) {
              await applyMovement(tx, {
                type: "adjust",
                productId: product.id,
                qty: dir.qty,
                fromLocationId: dir.fromLocationId,
                toLocationId: dir.toLocationId,
                reason: pick([...reasons]),
                note: "Cycle count correction",
                userId: pick(users).id,
                createdAt: daysAgo(day),
              });
              movementCount++;
            }
          }
        }
      }
    },
    { timeout: 60_000 },
  );

  console.log(`Created ${movementCount} stock movements.`);

  // --- Purchase orders in varied states -----------------------------------
  const activeProducts = products.filter((p) => !archivedProducts.some((a) => a.id === p.id));
  const supplierIds = [...supplierByName.values()];

  // PO 1: draft, untouched.
  {
    const po = await prisma.purchaseOrder.create({
      data: {
        number: "PO-0001",
        supplierId: supplierIds[0],
        status: "draft",
        expectedDate: daysAgo(-10, false),
        reference: "Q3 restock",
        createdById: admin.id,
      },
    });
    const lines = pickN(activeProducts.filter((p) => p.preferredSupplierId === supplierIds[0]), 3);
    for (const p of lines) {
      await prisma.purchaseOrderLine.create({
        data: {
          purchaseOrderId: po.id,
          productId: p.id,
          orderedQty: randInt(20, 60),
          unitCost: p.cost || p.baseCost,
        },
      });
    }
  }

  // PO 2: ordered -> partially received.
  {
    const supplierId = supplierIds[1];
    const po = await prisma.purchaseOrder.create({
      data: {
        number: "PO-0002",
        supplierId,
        status: "ordered",
        expectedDate: daysAgo(-3, false),
        reference: "Fastener top-up",
        createdById: staff.id,
        orderedAt: daysAgo(12),
      },
    });
    const lineProducts = pickN(activeProducts.filter((p) => p.preferredSupplierId === supplierId), 2);
    const createdLines: {
      line: Awaited<ReturnType<typeof prisma.purchaseOrderLine.create>>;
      product: (typeof lineProducts)[number];
    }[] = [];
    for (const p of lineProducts) {
      const line = await prisma.purchaseOrderLine.create({
        data: {
          purchaseOrderId: po.id,
          productId: p.id,
          orderedQty: 50,
          unitCost: p.cost || p.baseCost,
        },
      });
      createdLines.push({ line, product: p });
    }
    // Fully receive the first line, partially receive the second.
    await prisma.$transaction(async (tx) => {
      const [first, second] = createdLines;
      await applyMovement(tx, {
        type: "receive",
        productId: first.product.id,
        qty: first.line.orderedQty,
        fromLocationId: null,
        toLocationId: locations[0].id,
        unitCost: first.line.unitCost,
        reference: po.number,
        note: `Received against ${po.number}`,
        purchaseOrderId: po.id,
        userId: staff.id,
        createdAt: daysAgo(4),
      });
      await tx.purchaseOrderLine.update({
        where: { id: first.line.id },
        data: { receivedQty: first.line.orderedQty },
      });

      const partialQty = Math.floor(second.line.orderedQty / 2);
      await applyMovement(tx, {
        type: "receive",
        productId: second.product.id,
        qty: partialQty,
        fromLocationId: null,
        toLocationId: locations[0].id,
        unitCost: second.line.unitCost,
        reference: po.number,
        note: `Received against ${po.number}`,
        purchaseOrderId: po.id,
        userId: staff.id,
        createdAt: daysAgo(2),
      });
      await tx.purchaseOrderLine.update({
        where: { id: second.line.id },
        data: { receivedQty: partialQty },
      });

      await tx.purchaseOrder.update({
        where: { id: po.id },
        data: { status: "partially_received" },
      });
    });
  }

  // PO 3: ordered -> fully received -> closed.
  {
    const supplierId = supplierIds[2];
    const po = await prisma.purchaseOrder.create({
      data: {
        number: "PO-0003",
        supplierId,
        status: "ordered",
        expectedDate: daysAgo(20, false),
        reference: "Packaging bulk order",
        createdById: admin.id,
        orderedAt: daysAgo(30),
      },
    });
    const lineProducts = pickN(activeProducts.filter((p) => p.preferredSupplierId === supplierId), 3);
    const createdLines: {
      line: Awaited<ReturnType<typeof prisma.purchaseOrderLine.create>>;
      product: (typeof lineProducts)[number];
    }[] = [];
    for (const p of lineProducts) {
      const line = await prisma.purchaseOrderLine.create({
        data: {
          purchaseOrderId: po.id,
          productId: p.id,
          orderedQty: 40,
          unitCost: p.cost || p.baseCost,
        },
      });
      createdLines.push({ line, product: p });
    }
    await prisma.$transaction(async (tx) => {
      for (const { line, product } of createdLines) {
        await applyMovement(tx, {
          type: "receive",
          productId: product.id,
          qty: line.orderedQty,
          fromLocationId: null,
          toLocationId: locations[1].id,
          unitCost: line.unitCost,
          reference: po.number,
          note: `Received against ${po.number}`,
          purchaseOrderId: po.id,
          userId: admin.id,
          createdAt: daysAgo(25),
        });
        await tx.purchaseOrderLine.update({ where: { id: line.id }, data: { receivedQty: line.orderedQty } });
      }
      await tx.purchaseOrder.update({
        where: { id: po.id },
        data: { status: "received" },
      });
    });
    await prisma.purchaseOrder.update({
      where: { id: po.id },
      data: { status: "closed", closedAt: daysAgo(24) },
    });
  }

  const finalMovementCount = await prisma.stockMovement.count();
  console.log("\nSeed complete.");
  console.log(`  Categories: ${CATEGORIES.length}`);
  console.log(`  Locations: ${locations.length}`);
  console.log(`  Suppliers: ${SUPPLIERS.length}`);
  console.log(`  Products: ${products.length} (${archivedProducts.length} archived)`);
  console.log(`  Stock movements: ${finalMovementCount}`);
  console.log(`  Purchase orders: 3 (draft, partially-received, closed)`);
  console.log("\nDemo login credentials:");
  console.log(`  Admin:  admin@stockstuff.local / ${adminPassword}`);
  console.log(`  Staff:  staff@stockstuff.local / ${staffPassword}`);
}

function pickN<T>(arr: T[], n: number): T[] {
  const copy = [...arr];
  const out: T[] = [];
  while (out.length < n && copy.length > 0) {
    const idx = randInt(0, copy.length - 1);
    out.push(copy.splice(idx, 1)[0]);
  }
  return out;
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
