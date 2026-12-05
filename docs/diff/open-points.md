# Open points, scope and compatibility decisions

## Open points

- **Third priority country ("Anh").** The user listed Vietnamese, Chinese and "Anh". It is unclear whether this means the UK, the US, or English-language support. For tax work the user has since named the UK and the US as priority countries alongside Vietnam and China. Outside tax work it is not decided; do not assume.
- Per-tenant migration runner, connection pooling and tenant provisioning are not designed (ADR 0007).
- Whether addon CHECKs must carry catalog tests, and whether the experimental Prisma `tables.external` option is acceptable, are not decided.
- Which of the decision-gated merges (71 more tables) to adopt after the K02 pilot is not decided.
- Whether one union schema serves all deployments or each deployment profile gets its own build is not decided; ADR 0006 assumes one schema per build.
- Tax owner tables and selected sidecars are stored ([ADR 0010](../adr/0010-odoo-shaped-tax-storage.md), [tax ledger](tax.md)). Tax computation, import, default-data loading, and complete accounting behavior remain separate work.

## Scope and open decisions

- V1 targets all discoverable Community addons, including country localizations, in verified slices. The approximately 670 discovered addons are a scope inventory, **not** a claim that they are implemented or can all be installed together.
- Enterprise capabilities are planned for v2 as an independent implementation. Their full inventory and requirements are not verified from the Community checkout.
- Editable company tax configuration is required to preserve Odoo behavior. The team rule `rule:prisma:no-runtime-statutory-config` does not apply to this repository ([ADR 0010](../adr/0010-odoo-shaped-tax-storage.md)). Tax owner tables and selected sidecars are stored; default-data loading, import, and behavior remain unimplemented.
- Existing Odoo deployments may contain custom addons, fields, data, and PostgreSQL objects not represented by the base snapshot. Their compatibility is unknown until inventoried.

## Compatibility decisions to verify

These are preservation goals, not confirmed differences:

- Preserve Odoo monetary results and rounding when observable behavior is compared. Use Odoo's exchange-rate fallback, including its earliest-available and missing-rate behavior. See `docs/adr/0001-odoo-money-compatibility.md`.
- Preserve one canonical identity for each migrated Odoo partner, including contact and address uses. Odoo address selection and synchronization require behavioral oracle tests.
- Preserve a shared accounting-move and accounting-line identity for invoices, refunds, receipts, and journal entries, including drafts. Splitting data into facets must not create a second accounting identity or line set.
- The first foundation schema is mapped in `packages/pkg-db/docs/schema-foundation-map.md`. Its deferred fields and unenforced invariants remain open; schema validation is not behavioral equivalence.
- A schema and successful migration alone do not prove authorization, import, accounting, or addon behavior. Record oracle results and any approved differences as those services are implemented.
