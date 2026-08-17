# SPEC: stockstuff

**Self-hosted inventory management — unlimited products & locations, no per-seat or per-SKU inventory tax.**

> Every product, stock level, and movement in one SQLite file you own forever.
> Open CSV/JSON export any time. No SKU caps, no location caps, no paywalled reports.

---

## 0. Snapshot

- **Slug:** `stockstuff`
- **Replaces:** inFlow Inventory, Sortly, Fishbowl (small-business / warehouse inventory management)
- **One-liner:** Self-hosted inventory management — unlimited products & locations, no per-seat or per-SKU inventory tax.
- **Anti-lock-in headline:** Every product, stock level, and movement lives in one SQLite file you own forever. Open CSV/JSON export any time. No SKU caps, no location caps, no paywalled reports.
- **License:** MIT.
- **Fleet note:** Claude-owned clone-build. Directory owner: the Claude clone-build
  loop under `/Users/joshstorm/Projects/claude-clone-builds`. This app does **not**
  duplicate any Codex-fleet or Claude-fleet product — it is a standalone inventory
  system, distinct from PacketHound (freight paperwork), CDS (shipping), the expense
  and hiring clone-builds, and every other fleet app. Self-contained repo, no shared
  infra, no shared database.

---

## 1. Paid product being replaced & exact pain

**inFlow Inventory, Sortly, and Fishbowl** all sell the same shape of lock-in to
small warehouses, makers, e-commerce shops, and field-service teams:

- **Per-seat pricing that scales with headcount, not value.** inFlow bills per
  user/month (roughly $89–$439/mo across tiers as of 2025–2026, with user counts
  capped per tier); Sortly bills per user with a hard user cap on cheaper plans;
  Fishbowl is a five-figure annual license plus per-seat add-ons. A stockroom with
  three people who each need to receive stock pays for three seats forever.
- **SKU / item caps on cheaper tiers.** Sortly caps the number of entries/items on
  its lower plans (e.g. a few hundred on the low tier, a few thousand mid-tier) and
  pushes you up a price band the moment you exceed it. inFlow caps sales-order and
  product counts per tier.
- **Location / warehouse caps.** Multi-location tracking — knowing the same SKU's
  on-hand split across a shop, a warehouse, and a van — is gated behind higher tiers
  on all three products. Small operators running two locations get pushed to a plan
  built for enterprises.
- **Paywalled purchase orders and receiving.** Creating POs, receiving against them
  (full or partial), and supplier management are higher-tier features, even though
  "order more before you run out" is the core job of inventory software.
- **Paywalled valuation & reporting.** Inventory valuation (qty × cost), low-stock
  reorder reports, and movement/audit history — the reports an owner actually needs
  for taxes, insurance, and reordering — are split across paid tiers or export-locked.
- **Cloud lock-in of stock history.** Every movement, every cycle count, every
  receiving record lives only in the vendor's cloud. Cancelling risks losing the
  audit trail. Export is deliberately lossy or CSV-only-on-request.

**stockstuff breaks all of it:** unlimited products, unlimited locations, unlimited
movements, unlimited users, forever, on hardware the operator already owns. The
entire audit trail *is* a SQLite file on the operator's disk, and full CSV + JSON
export of every entity ships in v1 — nothing is ever trapped.

---

## 2. Exact user workflows (numbered, per role)

Roles are **admin** and **staff**. Admin is a superset of staff (staff can do all
stock operations and purchasing; admin additionally manages catalog, users, and
settings). Every stock-changing action writes an immutable movement row.

### 2.1 Staff — stock operations
1. **Receive stock.** Pick a product and a destination location, enter quantity and
   unit cost, optional reference (PO number, packing slip) and note → creates a
   `receive` movement (`toLocation` set, `fromLocation` null) → on-hand for that
   product×location increases; product weighted-average cost is recomputed.
2. **Ship / consume stock.** Pick a product and a source location, enter quantity,
   optional reference and note → creates a `ship` movement (`fromLocation` set,
   `toLocation` null) → on-hand decreases. Blocked if it would drive on-hand negative
   (unless "allow negative" is enabled in settings).
3. **Adjust (cycle count correction).** Pick a product and location, enter the
   *counted* on-hand, pick a required reason (Damage, Loss, Found, Count correction,
   Expiry, Other) and note → creates an `adjust` movement whose signed qty equals
   (counted − current on-hand). Zero-delta counts are recorded as a movement with
   qty 0 for audit purposes but flagged so reports can ignore them.
4. **Transfer between locations.** Pick a product, a source and destination location,
   quantity, note → creates a single `transfer` movement (`fromLocation` and
   `toLocation` both set) → source on-hand decreases, destination on-hand increases.
   Blocked on insufficient source stock unless negatives allowed.

### 2.2 Staff — purchasing
5. **Create PO.** Pick a supplier, add line items (product, ordered qty, unit cost),
   set expected date and optional reference → saved as `draft`.
6. **Mark ordered.** Move a `draft` PO to `ordered` (locks the supplier; line items
   still editable until first receipt).
7. **Receive against PO.** For an `ordered` / `partially-received` PO, enter received
   qty per line (defaults to remaining outstanding qty). Receiving creates one
   `receive` movement per received line into a chosen destination location, at the
   line's unit cost, referencing the PO. PO status becomes `partially-received` if
   any line still has outstanding qty, else `received`.
8. **Close PO.** Move a `received` (or short-received) PO to `closed` — terminal
   state, no further receiving. A PO can be closed early (e.g. supplier can't fulfil
   the rest); remaining outstanding qty is simply left un-received.

### 2.3 Manager (staff or admin) — reporting
9. **Low-stock / reorder report.** List every product where total on-hand across all
   locations ≤ reorder point, showing on-hand, reorder point, reorder qty, preferred
   supplier, and a suggested order qty. Exportable; one-click "create draft PO from
   low-stock" groups suggested lines by supplier.
10. **Inventory valuation.** Total on-hand × unit cost, grouped by product, category,
    or location. Shows total units and total value; drill into any group.
11. **Movement history / audit trail.** The full ledger, filterable by product,
    location, type, date range, user, and reference. Read-only; never editable.

### 2.4 Admin — catalog & settings
12. **Manage products** — full CRUD (SKU, name, description, category, unit, cost,
    price, barcode, reorder point/qty, preferred supplier, status).
13. **Manage categories** — CRUD; deleting a category with products is blocked (must
    reassign or set null first).
14. **Manage locations/warehouses** — CRUD; deleting a location with non-zero on-hand
    is blocked.
15. **Manage suppliers** — CRUD (name, contact, terms); deleting a supplier
    referenced by any PO is blocked (deactivate instead).
16. **Manage users** — create/edit users, set role (admin/staff), deactivate
    (soft-delete; preserves their movement authorship), reset password.
17. **Settings** — org name, base currency symbol, allow-negative-stock toggle,
    low-stock digest preferences, default receiving location.

---

## 3. Data model

Persistence is Prisma + SQLite. **Invariants first:**

- **Money is integer cents.** Every cost/price/value is stored as an integer number
  of cents (`Int`). No floats anywhere in money math. Currency is a display symbol
  in settings; the app is single-currency.
- **Stock is an immutable movement ledger.** `StockMovement` rows are append-only and
  never updated or deleted through the UI. **On-hand is always derived** by summing
  signed movement quantities for a product×location — there is no authoritative
  mutable "quantity" column that can drift. A `StockLevel` row (below) is a *cache*
  of that derived value, recomputed transactionally on every movement, never the
  source of truth.
- **Weighted-average cost.** A product's `cost` (current unit cost) is recomputed as a
  moving weighted average on each `receive` (including PO receipts): 
  `newCost = (onHandValueBefore + receivedQty × receiptUnitCost) / (onHandQtyBefore + receivedQty)`,
  all in integer cents with round-half-up. Ships and transfers do not change unit cost.
- **Quantities are integers** in the product's `unit` (each, box, kg-as-grams, etc.).
  The app does not do fractional units in v1; operators pick a unit granularity.
- **Every movement is attributed** to a user and a UTC timestamp.

### 3.1 Entities

**User**
- `id` (cuid, pk)
- `email` (unique, string)
- `name` (string)
- `passwordHash` (string, bcrypt)
- `role` (enum: `admin` | `staff`)
- `active` (bool, default true — soft-delete)
- `createdAt`, `updatedAt` (datetime)
- Relations: authors many `StockMovement`, creates many `PurchaseOrder`.

**Category**
- `id` (cuid, pk)
- `name` (unique, string)
- `description` (string, nullable)
- `createdAt`, `updatedAt`
- Relations: has many `Product`.

**Location**
- `id` (cuid, pk)
- `name` (unique, string)
- `address` (string, nullable)
- `active` (bool, default true)
- `createdAt`, `updatedAt`
- Relations: referenced by `StockLevel`, and as from/to on `StockMovement`.

**Supplier**
- `id` (cuid, pk)
- `name` (string)
- `contactName` (string, nullable)
- `contactEmail` (string, nullable)
- `contactPhone` (string, nullable)
- `terms` (string, nullable — e.g. "Net 30")
- `active` (bool, default true)
- `createdAt`, `updatedAt`
- Relations: has many `Product` (as preferred supplier), has many `PurchaseOrder`.

**Product**
- `id` (cuid, pk)
- `sku` (unique, string)
- `name` (string)
- `description` (string, nullable)
- `categoryId` (fk → Category, nullable)
- `unit` (string, e.g. "each", "box", "kg")
- `cost` (Int cents — current weighted-average unit cost)
- `price` (Int cents — sell price, nullable/0 allowed)
- `barcode` (string, nullable, indexed)
- `reorderPoint` (Int, default 0)
- `reorderQty` (Int, default 0)
- `preferredSupplierId` (fk → Supplier, nullable)
- `status` (enum: `active` | `archived`, default active)
- `createdAt`, `updatedAt`
- Relations: has many `StockLevel`, `StockMovement`, `PurchaseOrderLine`.
- Invariant: `sku` immutable-friendly (editable but unique-checked); archived products
  cannot be added to new POs or new movements but remain in history.

**StockLevel** (derived cache — one row per product×location)
- `id` (cuid, pk)
- `productId` (fk → Product)
- `locationId` (fk → Location)
- `onHand` (Int — signed sum of movement qtys for this product×location)
- `updatedAt`
- Unique constraint: (`productId`, `locationId`).
- Invariant: `onHand` MUST equal the summed ledger for that pair at all times; a
  `db:recompute` script can rebuild every row from `StockMovement` to prove it.

**StockMovement** (the immutable ledger)
- `id` (cuid, pk)
- `type` (enum: `receive` | `ship` | `adjust` | `transfer`)
- `productId` (fk → Product)
- `fromLocationId` (fk → Location, nullable)
- `toLocationId` (fk → Location, nullable)
- `qty` (Int — always positive magnitude moved; sign is implied by type/direction)
- `unitCost` (Int cents, nullable — set on receive; snapshot of cost at time)
- `reason` (enum, nullable — required on `adjust`: `damage` | `loss` | `found` | `count` | `expiry` | `other`)
- `reference` (string, nullable — PO number, packing slip, etc.)
- `note` (string, nullable)
- `purchaseOrderId` (fk → PurchaseOrder, nullable — set when created by PO receipt)
- `userId` (fk → User — author)
- `createdAt` (datetime, UTC — the ledger timestamp)
- **Direction rules by type:**
  - `receive` → `toLocationId` set, `fromLocationId` null (+qty at destination)
  - `ship` → `fromLocationId` set, `toLocationId` null (−qty at source)
  - `adjust` → exactly one of from/to set depending on sign of correction; a positive
    correction sets `toLocationId`, a negative correction sets `fromLocationId`
  - `transfer` → both set (−qty at from, +qty at to)
- Invariant: rows are append-only; no update/delete path exists in the app.

**PurchaseOrder**
- `id` (cuid, pk)
- `number` (string, unique, human-readable — e.g. `PO-0001`, generated)
- `supplierId` (fk → Supplier)
- `status` (enum: `draft` | `ordered` | `partially-received` | `received` | `closed`)
- `expectedDate` (datetime, nullable)
- `reference` (string, nullable)
- `note` (string, nullable)
- `createdById` (fk → User)
- `orderedAt` (datetime, nullable), `closedAt` (datetime, nullable)
- `createdAt`, `updatedAt`
- Relations: has many `PurchaseOrderLine`, has many `StockMovement` (its receipts).
- Derived: `totalCost` = Σ(line.orderedQty × line.unitCost).

**PurchaseOrderLine**
- `id` (cuid, pk)
- `purchaseOrderId` (fk → PurchaseOrder, cascade delete with parent while draft)
- `productId` (fk → Product)
- `orderedQty` (Int)
- `receivedQty` (Int, default 0 — running total received against this line)
- `unitCost` (Int cents)
- Invariant: `receivedQty` ≤ `orderedQty` unless settings allow over-receipt; a line
  is "outstanding" while `receivedQty < orderedQty`; PO is `received` when no line is
  outstanding.

**Settings** (single-row table, `id = 1`)
- `orgName` (string), `currencySymbol` (string, default "$")
- `allowNegativeStock` (bool, default false)
- `defaultReceiveLocationId` (fk → Location, nullable)
- `lowStockDigest` (bool, default false)
- `updatedAt`

### 3.2 Key relationships
- Product ↔ Category (many-to-one, nullable).
- Product ↔ Supplier (preferred, many-to-one, nullable).
- StockLevel: (Product, Location) unique; cache of ledger.
- StockMovement → Product, from/to Location, User, optional PurchaseOrder.
- PurchaseOrder → Supplier, User; PurchaseOrderLine → Product.

---

## 4. Must-have screens

Every screen defines **empty / loading / error** states. No dead buttons, no "coming
soon". All mutations run through Server Actions with server-side validation and
optimistic-safe revalidation.

### 4.1 Auth — Sign-in & first-run setup
- **Purpose:** gate the app; bootstrap the first admin.
- **Elements:** sign-in form (email, password, submit); first-run wizard when zero
  users exist (create admin: name, email, password, org name, base currency).
- **States:** empty = first-run wizard; loading = spinner on submit; error = inline
  "invalid credentials" / validation messages; never leaks whether an email exists
  beyond generic failure.

### 4.2 Dashboard
- **Purpose:** at-a-glance health of the whole inventory.
- **Elements:** stat tiles — **total SKUs** (active products), **total on-hand value**
  (Σ onHand × cost, cents→currency), **low-stock count** (products at/below reorder
  point), **out-of-stock count** (total on-hand ≤ 0); **recent movements** table (last
  10, with type badge, product, qty, location, user, time); **top value products**
  (top 8 by onHand × cost); quick-action buttons to Receive / Ship / Adjust / Transfer.
- **States:** empty = "No products yet — add your first product" CTA and zeroed tiles;
  loading = skeleton tiles; error = retry banner. All numbers are **real computed
  analytics**, never hard-coded.

### 4.3 Products list
- **Purpose:** find and manage the catalog.
- **Elements:** search (name/SKU/barcode), filters (category, status, low-stock-only),
  sort (name, SKU, on-hand, value, updated), paginated table (SKU, name, category,
  total on-hand, unit, cost, value, status, low-stock badge), "New product" button,
  CSV/JSON export of the current filtered view.
- **States:** empty (no products / no matches — distinct copy), loading skeleton,
  error banner with retry.

### 4.4 Product detail
- **Purpose:** everything about one product.
- **Elements:** header (name, SKU, status, edit button, archive toggle); reorder info
  (reorder point/qty, preferred supplier, suggested order); **per-location stock**
  table (location, on-hand); **movement history** for this product (filterable);
  inline quick actions (Receive/Ship/Adjust/Transfer pre-filled to this product).
- **States:** loading skeleton; error 404 for unknown id; empty movement/stock states
  ("No stock movements yet").

### 4.5 Stock operations (Receive / Ship / Adjust / Transfer)
- **Purpose:** the four ledger-writing forms.
- **Elements:** product picker (typeahead by name/SKU/barcode), location picker(s) per
  operation, qty, unit cost (receive), reason (adjust, required), reference, note,
  submit. Live preview of resulting on-hand. Barcode-scan-friendly input focus.
- **States:** validation errors inline (negative result blocked unless allowed,
  insufficient stock, missing reason); loading on submit; success toast + redirect to
  the affected product; error banner on server failure (transaction rolled back).

### 4.6 Locations list + detail
- **Purpose:** manage warehouses/locations and see what's in each.
- **List elements:** table (name, address, active, total on-hand value), new/edit,
  deactivate. **Detail:** per-product on-hand at this location, value subtotal,
  movements in/out of this location.
- **States:** empty ("No locations — add one to start receiving stock"), loading,
  error; delete blocked with explanation when on-hand non-zero.

### 4.7 Suppliers list + detail
- **Purpose:** manage vendors and see their POs and supplied products.
- **List:** table (name, contact, terms, active, open-PO count), new/edit, deactivate.
- **Detail:** contact/terms, products where this is preferred supplier, PO history.
- **States:** empty, loading, error; delete blocked when referenced by any PO.

### 4.8 Purchase Orders list + PO detail
- **Purpose:** order and receive stock.
- **List:** table (PO number, supplier, status badge, expected date, total, received
  progress), filters (status, supplier, date), "New PO".
- **Detail:** header (supplier, status, expected date, reference); editable line items
  while draft (add/remove product, qty, cost); actions by status — **Mark ordered**
  (draft→ordered), **Receive** (opens receive-against-PO form with per-line remaining
  qty and destination location), **Close**; per-line ordered/received/outstanding;
  receipt history linked to the resulting movements.
- **States:** empty list CTA, loading, error; guard rails so actions only appear for
  valid transitions (no "Receive" on a draft, no editing lines after first receipt).

### 4.9 Movements ledger
- **Purpose:** the immutable audit trail.
- **Elements:** filterable table (date range, product, location, type, user,
  reference), type badges, from→to columns, qty, unit cost, note; CSV/JSON export of
  the filtered ledger; read-only (no edit/delete controls exist).
- **States:** empty ("No movements yet"), loading, error, "no matches for filters".

### 4.10 Reports
- **Purpose:** the paywalled-elsewhere reports, free here.
- **Elements:** three tabs — **Low-stock / reorder** (product, on-hand, reorder point,
  reorder qty, suggested qty, preferred supplier; "create draft PO from selection"),
  **Valuation** (group-by toggle: product / category / location; units, value, %),
  **Movement summary** (by type and date range: counts, in/out qty, net). Each report
  exportable CSV/JSON.
- **States:** empty (no qualifying rows — e.g. "Nothing below reorder point"), loading,
  error.

### 4.11 Admin (categories, users, settings)
- **Purpose:** catalog metadata, access, config.
- **Elements:** **Categories** CRUD table; **Users** table (name, email, role, active,
  reset password, deactivate; create) — admin-only; **Settings** form (org name,
  currency symbol, allow-negative-stock, default receive location, low-stock digest).
- **States:** empty, loading, error; destructive actions confirm; last-admin cannot be
  demoted or deactivated (guarded).

---

## 5. Local / self-hosted behavior

- **Single SQLite file.** All data lives in `prisma/stockstuff.db` (path configurable
  via `DATABASE_URL`, default `file:./prisma/stockstuff.db`). Back up = copy one file.
- **Local disk only.** No object storage, no external services required to run the
  core app. No S3, no cloud, no telemetry.
- **Zero external secrets to run core.** The only required env var is `SESSION_SECRET`
  (for signing the session cookie); if unset in dev, a warning is printed and a
  dev-only default is used. `DATABASE_URL` defaults to the local file. Nothing else is
  needed to boot — no API keys, no third-party accounts.
- **First-run setup.** On boot with an empty `User` table, all routes redirect to
  `/setup`, which creates the first admin and writes the `Settings` singleton. After
  setup, `/setup` 404s.
- **Seed demo data.** `npm run db:seed` loads a realistic demo dataset: ~40 products
  across ~6 categories, 3 locations, 4 suppliers, ~200 historical movements (receives,
  ships, adjusts, transfers spread over 90 days), 3 POs in varied states (draft,
  partially-received, closed), and 2 users (one admin, one staff, known passwords
  printed to console). Seed is idempotent (safe to re-run: wipes + reseeds behind a
  `--force` flag; otherwise no-ops if data exists).
- **Recompute integrity tool.** `npm run db:recompute` rebuilds every `StockLevel` row
  from the `StockMovement` ledger and reports any drift — proving the ledger is the
  source of truth. Runs clean on seeded data.
- **Runs anywhere Node runs.** `npm install && npm run db:migrate && npm run db:seed &&
  npm run dev` on a laptop, a NAS, a $5 VPS, or a Raspberry Pi. No Docker required
  (a `Dockerfile` is provided for convenience but not needed).

---

## 6. Tech stack

- **Framework:** Next.js 15 (App Router) with **Server Actions** for all mutations.
- **UI:** React 19, TypeScript (strict), Tailwind CSS. Server Components for data
  fetching; client components only where interactivity requires it (form pickers,
  filters).
- **ORM / DB:** Prisma + SQLite. All stock-changing operations run inside a single
  Prisma **`$transaction`** so the movement row and the `StockLevel` cache update
  atomically (and PO receipts create movement + bump `receivedQty` + status together).
- **Auth:** email + password with **bcrypt** hashing; sessions via a **signed,
  HTTP-only, SameSite=Lax cookie** (JWT-style HMAC with `SESSION_SECRET`, no external
  auth provider). Middleware guards all routes except `/signin` and `/setup`. Role
  checks (`admin` vs `staff`) enforced in Server Actions, not just the UI.
- **Validation:** Zod schemas shared between client and server; server is authoritative.
- **Money & stock math:** a small pure `lib/money.ts` (integer-cents arithmetic,
  round-half-up) and `lib/inventory.ts` (weighted-average cost, on-hand derivation,
  movement direction rules). These pure modules are the **risky logic** and are
  unit-tested.
- **Testing:** **Vitest** for the pure logic — weighted-average cost recomputation,
  movement sign/direction rules, on-hand derivation, negative-stock guard, PO
  received/outstanding/status transitions, low-stock predicate, valuation rollups.
- **Export:** every list/report offers **CSV and JSON** export server-side (streamed);
  a global `GET /api/export/all.json` dumps the entire database (all entities) for the
  ultimate "you own your data" escape hatch.
- **Formatting/lint:** ESLint + Prettier; `tsc --noEmit` for typecheck.

---

## 7. Acceptance criteria

An implementation is done when **all** of the following hold:

- [ ] **Full CRUD** for Products, Categories, Locations, Suppliers, Users, Purchase
      Orders (and PO lines) — create, read, update, and delete/deactivate — each with
      server-side Zod validation and referential-integrity guards (no orphaning).
- [ ] **All four stock operations** (receive, ship, adjust, transfer) write correct
      immutable `StockMovement` rows and atomically update the `StockLevel` cache; the
      cache always matches `db:recompute` output (zero drift).
- [ ] **Weighted-average cost** recomputes correctly on every receive (verified by
      Vitest), in integer cents, with round-half-up.
- [ ] **Negative-stock guard** blocks ships/transfers that would go negative unless
      `allowNegativeStock` is enabled; adjustments always allowed (they *are* the fix).
- [ ] **Purchase order lifecycle** works end to end: draft → ordered → receive (full &
      partial) → partially-received/received → closed, with per-line outstanding
      tracking and PO-generated receive movements referencing the PO.
- [ ] **Search, filter, and sort** work on the Products list (search by name/SKU/
      barcode; filter by category/status/low-stock; sort by multiple columns) and on
      the Movements ledger (date/product/location/type/user/reference).
- [ ] **Dashboard shows real computed analytics** — total SKUs, on-hand value,
      low-stock count, out-of-stock count, recent movements, top value products — all
      derived from live data, none hard-coded.
- [ ] **Reports** produce correct results: low-stock/reorder (on-hand ≤ reorder point),
      valuation grouped by product/category/location, movement summary by type/date;
      each exportable.
- [ ] **CSV + JSON export** available on every list and report, plus a full-database
      JSON dump endpoint. Re-importable shape documented.
- [ ] **Audit / activity history** is complete and immutable: every stock change is
      attributable to a user with a UTC timestamp and is never editable or deletable
      through the app.
- [ ] **Roles enforced** server-side: staff can do stock ops + purchasing; only admin
      manages catalog metadata, users, and settings; last admin is protected.
- [ ] **Auth & first-run** work: empty DB routes to `/setup`; sign-in/out via signed
      cookie; protected routes redirect unauthenticated users.
- [ ] **Responsive UI** usable on a phone/tablet in the stockroom (forms, tables, and
      pickers reflow; barcode-input friendly).
- [ ] **No dead buttons, no placeholders, no lorem ipsum, no "TODO" screens.** Every
      control does what it says; every empty/loading/error state is implemented.
- [ ] **Seed data** loads a realistic multi-location dataset; app is explorable
      immediately after `db:seed`.
- [ ] **Vitest suite passes**; `tsc --noEmit` clean; ESLint clean; `next build` succeeds.

---

## 8. Validation commands

```bash
npm install                       # install deps
npx prisma generate               # generate Prisma client
npm run db:migrate                # prisma migrate deploy (or dev) — create schema
npm run db:seed                   # load realistic demo data (idempotent; --force to reset)
npm run db:recompute              # rebuild StockLevel from ledger; must report ZERO drift
npm run typecheck                 # tsc --noEmit — clean
npm run lint                      # eslint — clean
npm run test                      # vitest run — all pure-logic tests pass
npm run build                     # next build — succeeds
npm run dev                       # dev smoke: boot, sign in as seeded admin, receive/ship/adjust/transfer,
                                  # create+receive a PO, view dashboard + reports, export CSV/JSON
```

`package.json` scripts must include: `dev`, `build`, `start`, `typecheck`, `lint`,
`test`, `db:migrate`, `db:seed`, `db:recompute`.

---

## 9. GitHub publishing expectations

- **Repo:** public, under **JoshuaStorm1017** (this is an open-source clone-build meant
  to be shared — public is correct here and overrides the default-private rule *for
  this repo specifically*, matching the StuffSuite / building-with-ai public posture).
  Repo name: `stockstuff`.
- **License:** MIT, `LICENSE` file at repo root.
- **README** must include: one-line positioning, the anti-lock-in headline, a feature
  list mapped to what inFlow/Sortly/Fishbowl paywall, a screenshots/GIF section, a
  **Quick start** (the exact commands from §8), the "one SQLite file you own" data-
  ownership pitch, export instructions, the tech stack, and a "Self-hosting" note
  (env vars: `DATABASE_URL`, `SESSION_SECRET`).
- **Secret-scan clean:** no `.env`, no real credentials, no API keys, no `*.db` files
  committed. `.gitignore` excludes `node_modules`, `.next`, `.env*`, `prisma/*.db*`.
  Seeded demo passwords are printed to console at seed time, never committed as secrets.
- **Git author** matches the active profile per Josh's pre-deploy rules; verify
  `gh api user --jq .login` = `JoshuaStorm1017` before pushing and set local git
  `user.name`/`user.email` accordingly.
- **CI-friendly:** the §8 commands all run from a clean checkout with only `npm install`
  + migrate + seed — no external services, so a GitHub Action can run typecheck / lint /
  test / build on every push.
```
