# Differences from Odoo 20: index

This is the living ledger of known and intended differences between the rewrite and Odoo Server 20. Record new differences when they are found or approved. For each entry, state the Odoo behavior, the rewrite behavior, its status, and the evidence. Do not describe a planned behavior as implemented or an untested behavior as equivalent.

The physical schema and behavior inventory is **not yet complete**. The source manifest classification and remaining base tables are in `packages/pkg-db/docs/community-schema-scope.md`. The original snapshot covers a base installation; the separate profile in `packages/pkg-db/docs/odoo-reference-core.md` covers selected accounting, sales, and stock addons. Neither covers all Community addons or customer customizations. `packages/pkg-db/docs/SCHEMA-INVENTORY.md` describes the original snapshot at capture time; its notes about the rewrite's setup and CI may be stale. The source checkout referred to below is `odoo-old/`, a sibling of this repository.

The historical snapshot artifacts contain sensitive data and are not included
in the public PR. Claims based on them cannot be independently reproduced from
the PR alone. The [contract map](../CONTRACT-MAP.md) lists external boundaries and
their current disposition; it does not establish behavioral parity.

## Files

Each file holds whole sections moved from the former single `docs/DIFF.md`. `Headings` counts the sections of the file. `Rows` counts table rows (one difference each); prose sections have none; `Bullets` counts list items in the same file. The status columns group rows by the first word of the Status cell (for example "Implemented and tested" counts as Implemented); the cells keep their full wording.

| File | Scope | Packages cited | Lines | Headings | Rows | Bullets | Implemented | Verified | Decided | Not built | Open | Other |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [foundation-storage.md](foundation-storage.md) | Implemented-or-current summary table and the first storage slices: scheduled actions, base and UI actions, mail, notifications, sales team, UTM, stock, sequences, attachments, technical metadata, product catalog. | `pkg-db`, `apps/api` | 363 | 15 | 8 | 0 | 0 | 0 | 0 | 0 | 0 | 8 |
| [currency-uom.md](currency-uom.md) | Unit of measure storage, pure unit conversion and rounding, pure currency-rate selection and conversion. | `pkg-currency`, `addon-uom`, `pkg-db` | 50 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| [modern-schema-rewrite.md](modern-schema-rewrite.md) | Role metadata, SQL naming, the six modern schema rewrite migrations (identity, timestamptz, CHECKs) and planned PostgreSQL 19 syntax. | `pkg-db` | 156 | 10 | 63 | 4 | 34 | 4 | 1 | 21 | 2 | 1 |
| [schema-port-stack-s01-s10.md](schema-port-stack-s01-s10.md) | Port stack slices S1 to S10 (tiers 0 to 9 and early sidecars). | none | 212 | 11 | 141 | 0 | 81 | 5 | 3 | 26 | 4 | 22 |
| [schema-port-stack-s11-s24.md](schema-port-stack-s11-s24.md) | Port stack slices S11 to S24, plus the Q4 trigram and Q2 secrets decisions (tiers 10 to 15, exact Odoo physical names). | `pkg-secrets` | 293 | 15 | 193 | 0 | 108 | 27 | 4 | 41 | 11 | 2 |
| [tax.md](tax.md) | Tax design (ADRs 0010 to 0013): tax storage, `pkg-tax` computation, fiscal positions, formula evaluator, test oracle. | `pkg-tax`, `pkg-currency` | 56 | 1 | 50 | 0 | 29 | 4 | 12 | 1 | 1 | 3 |
| [db-design.md](db-design.md) | Database design decisions: addon set as schema, tenancy, localization, Prisma version, consolidation, schema generation, live capture. | `pkg-db` | 49 | 8 | 11 | 0 | 0 | 1 | 8 | 1 | 0 | 1 |
| [approved-targets.md](approved-targets.md) | Approved target differences (database and IDs, passwords, addon schema, analytic plans, access rules, API, scheduled work, test-only addons). | `pkg-db` | 12 | 1 | 8 | 0 | 0 | 0 | 4 | 1 | 0 | 3 |
| [open-points.md](open-points.md) | Open points, scope and open decisions, compatibility decisions to verify. | `pkg-db` | 27 | 4 | 0 | 15 | 0 | 0 | 0 | 0 | 0 | 0 |
| **Total** |  |  |  |  | 474 | 19 | 252 | 41 | 32 | 91 | 18 | 40 |

Counts were produced from the files at the time of the split and are not updated automatically. Update the row for a file when you add or remove rows in it.

## Where new rows go

Add a row to the file whose scope matches the change. Keep one row per difference with Odoo behavior, rewrite behavior, status and evidence.

| Change | File |
| --- | --- |
| `pkg-tax` computation, fiscal positions, formula evaluator, tax storage or tax test oracle | [tax.md](tax.md) |
| `pkg-currency`, `addon-uom`, rounding, unit conversion, currency-rate selection | [currency-uom.md](currency-uom.md) |
| A new port stack slice (migration family `tNN_<addon>__*`) with a number up to S10 | [schema-port-stack-s01-s10.md](schema-port-stack-s01-s10.md) |
| A new port stack slice S11 or later, or a decision that spans slices (Q2, Q4) | [schema-port-stack-s11-s24.md](schema-port-stack-s11-s24.md); when it passes about 400 lines, start `schema-port-stack-s25-<last>.md` and add a row to the table above |
| Storage of base, UI, mail, stock, product or metadata tables outside a port stack slice | [foundation-storage.md](foundation-storage.md) |
| Cross-cutting rewrite of identity, timestamps or CHECKs; SQL naming; PostgreSQL 19 syntax | [modern-schema-rewrite.md](modern-schema-rewrite.md) |
| A design decision recorded by an ADR that is not tax (addons, tenancy, generation, capture) | [db-design.md](db-design.md) |
| A target difference the team approved on purpose | [approved-targets.md](approved-targets.md) |
| An undecided question, a scope note or a compatibility goal still to verify | [open-points.md](open-points.md) |

A new domain gets its own file and a row in the table above. Keep each file under about 400 lines. Do not describe a planned behavior as implemented or an untested behavior as equivalent; mark unknown behavior as unknown.

Tickets that port behavior or change schema cite the child file, not only this index. `docs/DIFF.md` is a stub that keeps old links working; do not add rows to it.
