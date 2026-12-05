# pkg-db B5a — Naming Matrix / PG19 Candidates (doc-only)

Date: 2026-12-04
Branch: `main` (post B0-B4)
Status: evidence-backed notes only. **No schema/migration changes applied.**

## 1) Table naming split (observed)

This is a real, intentional/legacy split that needs to be treated as a contract risk when writing SQL/import/reporting tools.

| Area | Observed pattern | Evidence |
|---|---|---|
| Core/foundation/account/stock/purchase (sample) | Prisma model names map to quoted PascalCase table names (no `@@map`) | `packages/pkg-db/prisma/models/partners.prisma`, `stock_movement.prisma`, `purchase/purchase.prisma`, `account/account.prisma` (no `@@map`) |
| S11+ / sale + l10n sidecars (sample) | Explicit Odoo snake_case physical names via `@@map` | `packages/pkg-db/prisma/models/sale/sale.prisma` (`sale_order`, `sale_order_line`, join rel tables), `packages/pkg-db/prisma/models/l10n_ph/l10n_ph.prisma` (`l10n_ph_discount_privilege*`) |
| Historical rationale | Early slices kept quoted PascalCase table names while normalizing columns; later slices moved to exact Odoo physical names | [SQL naming and country-code check](../diff/modern-schema-rewrite.md#sql-naming-and-country-code-check), [S11–S24 naming rows](../diff/schema-port-stack-s11-s24.md) |

**Action (doc-only now):** keep a per-domain matrix when touching a domain; do not mass-rename physical tables (requires migration + compatibility plan + DIFF/ADR).

## 2) Safe PG19/Prisma optimization candidates

| Candidate | Evidence | Risk | Status |
|---|---|---|---|
| Keep `BIGINT GENERATED ALWAYS AS IDENTITY` + `TIMESTAMPTZ(6)` | ADR 0003/0004; migrations/models follow this pattern | Low (consistency guard) | Keep; no change |
| Trigram indexes for search-heavy text columns | Existing trigram migrations present (`t04_mail__trigram_indexes`, ..., `t12_website_sale__trigram_indexes`) | Medium (write overhead) | Only add with query evidence |
| `NULLS NOT DISTINCT` for unique semantics where NULL should collide | Existing example: `packages/pkg-db/prisma/migrations/20261128070000_foundation/migration.sql` (`CurrencyRate_scope_date_key`) | Medium/High (semantics change) | **Case-by-case only** with Odoo evidence + migration + DIFF/ADR |
| Partial indexes for nullable hot-path predicates | Audit reported existing partial indexes in schema/migrations; verify exact predicate per table before reuse | Medium | Add only with EXPLAIN/query evidence |
| Polymorphic `res_model/res_id` integrity | Indexed but cannot have DB FK by Odoo shape | Medium | No DB FK; enforce in app/write path if needed |
| ORM-default-only fields (no SQL default) | Common pattern noted in schema comments | Medium | Do not add SQL defaults without Odoo/storage evidence |

## 3) Explicit non-actions (B5 guardrails)

- No mass Prisma model reorder/format across 525 files.
- No migration history rewrite.
- No table renames/semantic SQL changes without evidence + migration + focused `docs/diff/*.md` ledger/ADR update.
- No blind index additions without workload evidence.

## 4) Suggested next evidence-backed step (if approved)

1. Pick one hot query/domain (e.g. mail/account move line/sale order line) and capture EXPLAIN evidence.
2. Propose at most 1-2 indexes/constraints with measured rationale.
3. If semantics differ from Odoo, record in the relevant focused `docs/diff/*.md` ledger (and ADR if system-wide).


## Core domain physical-name matrix

| Domain | Prisma file | Example models | `@@map` present? | Observed physical naming | Odoo-expected physical names (reference) | Notes |
|---|---|---|---:|---|---|---|
| base/partners | `packages/pkg-db/prisma/models/partners.prisma` | Partner, Company, User | No | PascalCase model/table names (quoted) | `res_partner`, `res_company`, `res_users` | Pre-S11 style; SQL columns are snake_case via `@map` (see DIFF naming entry). |
| account | `packages/pkg-db/prisma/models/account/account.prisma` | AccountAccount, AccountMove, AccountMoveLine | No | PascalCase model/table names | `account_account`, `account_move`, `account_move_line` | Core accounting tables remain PascalCase physical names. |
| purchase | `packages/pkg-db/prisma/models/purchase/purchase.prisma` | PurchaseOrder, PurchaseOrderLine | No | PascalCase model/table names | `purchase_order`, `purchase_order_line` | No table-map in this file. |
| sale | `packages/pkg-db/prisma/models/sale/sale.prisma` | SaleOrder, SaleOrderLine | Yes | snake_case Odoo physical names via `@@map` | `sale_order`, `sale_order_line` (+ join rel maps) | Example of S11+ exact-name direction. |
| stock | `packages/pkg-db/prisma/models/stock_movement.prisma` | StockMove, StockMoveLine, StockPicking | No | PascalCase model/table names | `stock_move`, `stock_move_line`, `stock_picking` | Core stock movement still PascalCase. |
| mail | `packages/pkg-db/prisma/models/mail.prisma` | MailMessage, MailFollower, MailMail | No | PascalCase model/table names | `mail_message`, `mail_followers`, `mail_mail` | Mail core still PascalCase. |


## Contract implication

- Any raw SQL/report/import tooling must not assume Odoo physical table names globally.
- Use Prisma model/client for app access where possible; when raw SQL is required, use the actual physical name per domain.
- A future rename to Odoo physical names would be a breaking migration project (requires staged migration, compatibility views/aliases decision, and DIFF/ADR).
