# Complete schema inventory: plan and coverage (issue #5)

This is a source-backed plan and coverage ledger. It does not add missing
inventory data and does not claim that a roadmap implements behavior. Issue #5
asks for a complete schema inventory of a snapshot PostgreSQL schema and data:
`information_schema`, `pg_catalog`, the Odoo registry, installed addons,
`ir.model`, `ir.model.fields`, and custom modules. It asks for classification
into static, dynamic, custom, dead, unknown, raw-SQL-only, and
Prisma-unsupported, plus constraints, enums, sequences, collations, `NULL`
behavior, transaction isolation, generated columns, partial and expression
indexes, exclusion constraints, RLS, triggers, views, materialized views,
extensions, custom types, functions and procedures, `LISTEN`/`NOTIFY`, and
advisory locks. The deliverable is `SCHEMA-INVENTORY.md`.

## What exists now

| Artifact                                                           | What it covers                                                                                            | Status                                                                                                                                             |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`SCHEMA-INVENTORY.md`](SCHEMA-INVENTORY.md)                       | One historical base-only snapshot: 136 physical tables, 136 Prisma models, 18 CHECKs, two SQL views       | Historical claim. The snapshot artifacts are not published. Reproduce on a fresh isolated profile; see [`evidence/README.md`](evidence/README.md). |
| [`community-schema-scope.md`](community-schema-scope.md)           | 670 source manifests, dependency graph, 63/136 mapped base tables, 73 unmapped, addon coverage counts     | Inventory and triage only. Not a complete per-addon schema or contract.                                                                            |
| [`odoo-reference-core.md`](odoo-reference-core.md)                 | One 67-addon no-demo profile: 521 tables, 5,020 columns, 8,680 registry fields, four SQL views, `pg_trgm` | One profile. Not Community-wide. Country was US; no localization installed.                                                                        |
| [`odoo-product-reference-pg17.md`](odoo-product-reference-pg17.md) | One no-demo `product` profile on PostgreSQL 17 and its comparison with PostgreSQL 19                      | One profile. No business oracle.                                                                                                                   |
| Storage maps                                                       | Partial fields, constraints, indexes, and FKs for seven addon slices                                      | Storage only. No import, behavior, or extension parity.                                                                                            |

`docs/CONTRACT-MAP.md` is a boundary inventory for 20 requested surfaces. It is
not evidence of a complete contract for each addon, and it does not close this
inventory.

## Coverage status

- Base snapshot: 136 tables; 63 have partial target mappings; 73 do not. The
  73 are listed in `community-schema-scope.md:74-92`. Many are joins, wizards,
  or internal objects and may not need a separate production model.
- Addons: 7 of 632 production candidates have partial storage. 625 have no
  mapped storage. None has verified complete behavior.
- Localizations: 237 production candidates, none implemented. The 67-addon
  profile installed no `l10n_` addon, so it cannot establish localization
  schema or behavior.
- Other source objects: 36 test-only addons, one development tool, and one
  non-installable manifest need disposition, not silent omission.
- The source scan found 1,643 named class declarations and 2,601 extension
  declarations. These are not physical tables. The 690 registry records in the
  base snapshot are not reconciled with the 670-manifest scan.
- Database object classes beyond tables and views are recorded only for the
  profiles that captured them. Full cross-addon raw-SQL, trigger, function, and
  extension coverage is not claimed.

## Inventory procedure

Run each step against a fresh, uniquely named disposable profile. Never attach
to an existing Odoo database or snapshot. Publish only metadata queries and
their output; never copy a data dump, credential, or customer addon body.

1. Pin the source commit and the exact module list. Record installed addons
   from `ir_module_module`. Do not infer installation from a manifest alone.
2. Capture `information_schema` and `pg_catalog` with read-only queries: tables,
   columns, defaults, nullability, domains, collations, generated columns,
   sequences, constraints (primary, foreign, unique, CHECK, exclusion),
   indexes (partial, expression, `NULLS NOT DISTINCT`), triggers, views,
   materialized views, functions, procedures, custom types, and extensions.
   Use the pattern in [`evidence/utm-ref.sql`](evidence/utm-ref.sql) and the
   query list in `odoo-reference-core.md:97-132`.
3. Capture registry state: `ir.model`, `ir.model.fields`, `state`, `store`,
   `ttype`, `relation`, and `manual` fields. Record the analytic-plan generated
   fields separately; they are Odoo behavior, not customer customization.
4. Scan source for raw SQL and lifecycle calls: `cr.execute`,
   `env.execute_query`, DDL in `ir_model.py` and `ir_sequence.py`, advisory
   locks, and `LISTEN`/`NOTIFY`. Record file and line for each class.
5. Classify every object as static, dynamic, custom, dead, unknown,
   raw-SQL-only, or Prisma-unsupported. Use `unknown` when a boundary is not
   traced. Do not use `drop` as a default.
6. Extend `SCHEMA-INVENTORY.md` with a coverage table per addon and per object
   class: source path, observed value, target mapping, status, and evidence
   path. Keep snapshot-derived rows marked reported and unverified.
7. Link each completed slice to its contracts, DTOs, tests, and oracle evidence
   in the per-slice handoff described in `docs/PHASED-HANDOFF.md`.

## Dependency order for inventory slices

Follow manifests, not the family table. Verified dependencies in the read-only
checkout:

- `analytic` → `base`, `mail`, `uom` (`addons/analytic/__manifest__.py:7`).
- `account` → `base_setup`, `onboarding`, `product`, `analytic`, `portal`,
  `digest` (`addons/account/__manifest__.py:16`).
- `sale` → `sales_team`, `account_payment`, `utm`
  (`addons/sale/__manifest__.py:11-15`).
- `stock` → `product`, `barcodes_gs1_nomenclature`, `digest`
  (`addons/stock/__manifest__.py:8`).

Inventory order: base metadata and access, `mail`, `uom`, `product`,
`analytic`, `account`, `sales_team`/`utm`, `sale`, `stock` and its dependent
addons, remaining platform families, then each localization in its own country
profile. Test-purpose addons are classified by purpose and are not shipped as
production addons.

## Stop lines

- Stop a claim when the source profile does not include the addon or country.
- Stop a claim when the artifact cannot be published safely. Keep it reported
  and unverified and give a reproduction path.
- Stop a claim when a generated field, legacy ID, or link direction is
  ambiguous. Fail closed.
- Stop a parity claim when only storage exists. A schema and a migration do not
  prove authorization, import, accounting, or addon behavior.
- Do not squash migration history or weaken upgrade and rollback checks without
  a separate decision.
- Preserve all addon and localization scope. No family is dropped here.
