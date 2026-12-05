# Unit of measure schema coverage

This slice maps source declarations from the Odoo 20 `uom` addon. It is not a
complete installed-addon schema inventory or a claim of behavior parity.
Evidence: `odoo-old/addons/uom/models/uom_uom.py:17-54` and
`odoo-old/odoo/orm/fields_numeric.py:128-136`. The later fresh product profile
in `packages/pkg-db/docs/schema-product-map.md` independently verifies this addon's installed
physical schema. `product` extends `uom.uom` with a packaging-barcode relation;
that relation is stored as `ProductUnit` in the product slice, not as a second
UOM identity.

| Odoo model | Rewrite model   | Mapped fields                                                                                                                  | Deferred                                                                                                                                                                                                                  |
| ---------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `uom.uom`  | `UnitOfMeasure` | Translated `name`, `sequence`, `relative_factor`, stored `factor`, `active`, `parent_path`, `relative_uom_id`, and timestamps. | Stored computation of factors and sequences, hierarchy maintenance and cycle prevention, default values, master-data protection, rounding and conversions, import, access checks, and fields contributed by other addons. |

`relative_factor` and `factor` use unbounded PostgreSQL `numeric` because the
source declares `digits=0`. The new migration keeps the source SQL constraint
`relative_factor != 0`; this is not a positivity rule. The rewrite's reference
index covers all rows instead of using Odoo's declared non-null index. Prisma
cannot express the check; the PostgreSQL integration test verifies it.

Creating these records does not calculate unit conversions. The source addon
also validates reference-unit choices through the ORM, which the rewrite does
not yet implement. Its installed physical schema, addon combinations, and
behavioral equivalence still need independent verification.

## Modern rewrite (migration `20261128400000_modern_technical_product`)

`UnitOfMeasure.id` is `GENERATED ALWAYS AS IDENTITY` and its timestamps are
`timestamptz(6)`. No selection or index change. Details, evidence and status: [the modern schema ledger](../../../docs/diff/modern-schema-rewrite.md#modern-schema-rewrite-technical-metadata-and-products-migration-20261128400000_modern_technical_product).
