# Community addons are compiled in; sidecar tables extend core tables

Odoo builds its schema with DDL when an addon is installed. The rewrite keeps one
Prisma project and one migration history, and community addons are compiled into
a build. Each addon owns a model folder `packages/pkg-db/prisma/models/<addon>/`
and migration directories named `t<NN>_<addon>__<name>`, where `<NN>` is the declared tier
zero-padded to two digits (`t01_`, `t09_`, `t10_`; text order then equals tier order up to tier 99). The tier is a declared
integer, and a check validates it against the addon's declared dependencies (a
dependency must have a lower tier). There is no runtime DDL and no schema per
addon.

To add typed columns to a **core table**, an addon creates a **sidecar table**: a
1:1 table keyed by the core primary key. Third-party addons add only their own
tables. Core-semantic columns that need `NOT NULL` or a `CHECK` together with the
core table stay in the core file. JSONB is for sparse or user-defined data only:
the column has `CHECK (jsonb_typeof(ext) = 'object')`, one index per queried key,
and a typed registry that describes the keys.

Addon-owned schema files inside addon packages, assembled by a script outside
`packages/` (called B2 in the design exploration), are not adopted. The model
folders stay in `pkg-db` (B1). Revisit B2 when a real external addon exists. It
needs a layering exception under `packages/README.md`, and that question goes to
the user instead of being bypassed.

## Considered options

- **Per-addon folders merged at build, sidecar default, JSONB for sparse data
  (selected):** keeps the static drift gate, gives each addon an owner, and an
  addon never changes a core table. The design exploration merged 1,000
  synthetic models in 100 files: `prisma validate` 0.9 s, `generate` 6.9 s,
  `migrate diff --from-migrations` 3.3 s.
- **One union schema (today):** simplest, but every addon change is a core change
  and `res_company` would grow to 381 columns.
- **Schema per addon (`multiSchema`):** isolation and `DROP SCHEMA`, but
  `@@schema` on every model and cross-schema foreign keys block the drop.
- **Runtime DDL as in Odoo:** closest to Odoo, but the client cannot see runtime
  tables and any table outside the schema shows as drift and plans `DROP TABLE`.
- **JSONB for every extension:** no DDL, but no typed columns or foreign keys,
  and Prisma types the field as untyped `Json`.
- **B2 (addon packages plus assembly script):** deferred, see above.

## Consequences

Prisma 7.10.1 has no model-extension syntax. A relation from an addon model to a
core model needs a back-relation field written in the core model, so a sidecar
costs one line in the core file. A sidecar costs a join on read: 8.4 ms for 983
rows on a 1 M-row table, against 0.11 ms for a native column (indicative, one
machine). Removing an addon directory leaves its tables in place, so uninstall
needs an explicit drop migration. A migration whose directory name sorts before
an applied one is applied silently, which is why the tier prefix and a ledger
check are needed. The drift gate does not see CHECK constraints, views or
expression indexes, so addon CHECKs and JSONB key indexes need catalog tests.
The ledger check and the tier validation are proposals and are not built.
Runtime installation, per-tenant addon sets and runtime `x_` models stay outside
the design, consistent with the "Addon schema" row in `docs/DIFF.md`. Evidence for
all timings and Prisma limits: experiments E1 to E14 in the design exploration
(design exploration, local workflow notes, not committed, section 3).

## DIFF.md entries

- [Addon set as schema, tier naming, sidecar default](../DIFF.md#addon-set-as-schema-adr-0006)
