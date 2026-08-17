# stockstuff

**Self-hosted inventory management — unlimited products & locations, no per-seat or per-SKU inventory tax.**

Every product, stock level, and movement lives in **one SQLite file you own forever**. Open CSV/JSON export any time. No SKU caps, no location caps, no paywalled reports.

## What it replaces

stockstuff is a self-hosted clone of the small-warehouse inventory stack sold by **inFlow Inventory, Sortly, and Fishbowl**, minus the lock-in:

| Pain in the paid tools | stockstuff |
| --- | --- |
| Per-seat pricing ($89–$439/mo on inFlow; per-user caps on Sortly; five-figure Fishbowl licenses) | Unlimited users, forever, free |
| SKU / item caps on cheaper tiers | Unlimited products |
| Location/warehouse caps behind higher tiers | Unlimited locations |
| Purchase orders & receiving paywalled | Full PO lifecycle included |
| Valuation & reorder reports split across paid tiers | Free, real-time reports |
| Audit trail trapped in vendor cloud, lossy export | Immutable local ledger, full CSV/JSON export, one-click full-database dump |

The entire audit trail is a SQLite file on disk. Cancel nothing, lose nothing — it's already yours.

## Feature list

- **Full catalog CRUD** — products, categories, locations, suppliers, users, with referential-integrity guards (no orphaning; deletes are blocked or soft where history exists).
- **Four stock operations** — Receive, Ship, Adjust (cycle count), Transfer — each writes an immutable `StockMovement` row and atomically updates the on-hand cache in a single Prisma transaction.
- **Weighted-average costing** — unit cost recomputes on every receive, in integer cents, round-half-up. Unit-tested.
- **Negative-stock guard** — ships/transfers that would drive on-hand negative are blocked unless explicitly allowed in Settings.
- **Purchase order lifecycle** — draft → ordered → receive (full or partial) → partially-received/received → closed, with per-line outstanding tracking and PO-linked receipt movements.
- **Search, filter, sort** — Products list (name/SKU/barcode search, category/status/low-stock filters, multi-column sort) and the Movements ledger (date/product/location/type/user/reference).
- **Dashboard** — total SKUs, on-hand value, low-stock count, out-of-stock count, recent movements, top-value products — all computed live, never hard-coded.
- **Reports** — low-stock/reorder (with one-click "create draft PO from low-stock"), inventory valuation (by product/category/location), movement summary by type and date range.
- **CSV + JSON export** on every list and report, plus a full-database `GET /api/export/all.json` dump — the "you own your data" escape hatch.
- **Immutable audit trail** — every stock change is attributed to a user with a UTC timestamp, never editable or deletable through the app. A `db:recompute` script rebuilds the on-hand cache from the ledger and proves zero drift.
- **Role-based access** — staff run stock ops and purchasing; only admins manage catalog metadata, users, and settings. The last remaining admin can't be demoted or deactivated.
- **Responsive, barcode-friendly UI** — usable on a phone in the stockroom; the product picker auto-selects on an exact SKU/barcode scan.

## Quick start

```bash
npm install                       # install deps
npx prisma generate               # generate the Prisma client
npm run db:migrate                # apply the schema (prisma migrate dev)
npm run db:seed                   # load realistic demo data (idempotent; --force to reset)
npm run db:recompute               # rebuild StockLevel from the ledger — should report zero drift
npm run dev                       # start the dev server on http://localhost:3000
```

Sign in with the demo accounts printed by `npm run db:seed`:

```
Admin:  admin@stockstuff.local / AdminDemo123!
Staff:  staff@stockstuff.local / StaffDemo123!
```

On a brand-new (unseeded) instance, visiting the app with zero users redirects to `/setup`, which walks you through creating the first admin and org settings.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Next.js dev server |
| `npm run build` | Production build |
| `npm run start` | Run the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Vitest — the pure inventory/money/PO logic suite |
| `npm run db:migrate` | Apply Prisma migrations (`prisma migrate dev`) |
| `npm run db:seed` | Load demo data (add `-- --force` to wipe and reseed) |
| `npm run db:recompute` | Rebuild `StockLevel` from the `StockMovement` ledger; reports any drift |
| `npm run db:studio` | Open Prisma Studio against the local database |

## Data ownership

All data lives in a single SQLite file: `prisma/stockstuff.db` (path configurable via `DATABASE_URL`). Back up the whole app by copying that one file. There's no object storage, no external services, and no telemetry required to run the core app.

Every list, report, and the movements ledger offers **CSV and JSON** export of the current filtered view. For a full escape hatch, `GET /api/export/all.json` dumps every entity in the database as a single JSON document — the shape mirrors the Prisma models in `prisma/schema.prisma`, so it's directly re-importable by a script that walks Users → Categories → Locations → Suppliers → Products → StockMovements/StockLevel → PurchaseOrders/PurchaseOrderLines → Settings, respecting those foreign-key dependencies in that order.

## Architecture

- **Framework:** Next.js 16 (App Router), Server Actions for all mutations, React 19, TypeScript (strict), Tailwind CSS.
- **ORM / DB:** Prisma 7 + SQLite via `@prisma/adapter-better-sqlite3`. Every stock-changing operation runs inside a single `$transaction`, so the movement row and the `StockLevel` cache update atomically.
- **Auth:** email + password with bcrypt hashing; sessions are a signed, HTTP-only, SameSite=Lax cookie (HMAC with `SESSION_SECRET`) — no external auth provider. Middleware guards every route except `/sign-in` and `/setup`; role checks (`admin` vs `staff`) are enforced in Server Actions, not just the UI.
- **Validation:** Zod schemas shared between client and server; the server is always authoritative.
- **Domain logic:** `src/lib/money.ts` (integer-cents arithmetic, round-half-up) and `src/lib/inventory.ts` / `src/lib/po.ts` (weighted-average cost, movement direction rules, on-hand derivation, PO status transitions) are pure, I/O-free modules — the riskiest math in the app — and are the modules covered by the Vitest suite.
- **Invariants:** money is always integer cents; stock is an append-only `StockMovement` ledger; `StockLevel` is a derived cache that must always equal the summed ledger (`npm run db:recompute` proves it).

## Self-hosting

Runs anywhere Node runs — a laptop, a NAS, a $5 VPS, a Raspberry Pi. No Docker required.

Environment variables (see `.env.example`):

| Var | Required | Default | Purpose |
| --- | --- | --- | --- |
| `DATABASE_URL` | No | `file:./prisma/stockstuff.db` | SQLite file location |
| `SESSION_SECRET` | Recommended | dev-only insecure default (with a console warning) | HMAC key for signing session cookies — set a long random string in any real deployment |

```bash
npm install && npm run db:migrate && npm run db:seed && npm run dev
```

## License

MIT — see [LICENSE](./LICENSE).
