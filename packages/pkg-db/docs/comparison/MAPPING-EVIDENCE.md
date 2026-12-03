# Mapping evidence used by the comparison module

Unless noted otherwise, line references point to committed files at commit
`e9f07de8cd1012c0218c4e59e157dffb78e7efc8`. A mapping means the rewrite has
documented storage for a source concept. It does **not** mean equal physical
tables, import support, or behavior parity. All twelve mappings apply only to
the `public` schema, the schema measured by the reference profile
(`packages/pkg-db/docs/odoo-reference-core.md:46`). Same-named relations in
`archive` or any other schema stay `unknown`.

| Odoo table (`public`) | Rewrite table (`public`) | Evidence                                                               | Evidenced identity column | Recorded difference                    |
| --------------------- | ------------------------ | ---------------------------------------------------------------------- | ------------------------- | -------------------------------------- |
| `res_company`         | `Company`                | `packages/pkg-db/docs/schema-foundation-map.md:13`                     | `id`                      | generated BigInt ID                    |
| `res_partner`         | `Partner`                | `packages/pkg-db/docs/schema-foundation-map.md:14`                     | `id`                      | generated BigInt ID                    |
| `res_users`           | `User`                   | `packages/pkg-db/docs/schema-foundation-map.md:18`, `docs/DIFF.md:430` | `id`                      | BigInt ID, `default_company_id` naming |
| `res_groups`          | `Role`                   | `packages/pkg-db/docs/schema-foundation-map.md:20`                     | `id`                      | generated BigInt ID                    |
| `res_country`         | `Country`                | `packages/pkg-db/docs/schema-foundation-map.md:23`                     | `id`                      | generated BigInt ID                    |
| `uom_uom`             | `UnitOfMeasure`          | `packages/pkg-db/docs/schema-uom-map.md:14`                            | `id`                      | generated BigInt ID                    |
| `product_template`    | `ProductTemplate`        | `packages/pkg-db/docs/schema-product-map.md:31`                        | `id`                      | generated BigInt ID                    |
| `product_product`     | `ProductVariant`         | `packages/pkg-db/docs/schema-product-map.md:18-22,32`                  | `id`                      | BigInt ID, inheritance facet           |
| `utm_campaign`        | `UtmCampaign`            | `packages/pkg-db/docs/schema-utm-map.md:33`                            | `id`                      | generated BigInt ID                    |
| `utm_tag_rel`         | `UtmTagRel`              | `packages/pkg-db/docs/schema-utm-map.md:38,58-68`                      | none (composite key)      | intentional semantic column rename     |
| `stock_location`      | `StockLocation`          | `packages/pkg-db/docs/schema-stock-map.md:44`                          | `id`                      | generated BigInt ID                    |
| `ir_actions`          | `Action`                 | `packages/pkg-db/docs/schema-actions-map.md` (updated in this change)  | `id`                      | BigInt ID, inheritance facet           |

Identity-column evidence: `docs/DIFF.md:448` and
`packages/pkg-db/docs/schema-foundation-map.md:9` state that target record IDs
are generated 64-bit values and legacy integer IDs are not copied. That claim
is emitted only when the documented identity column itself widens from
`integer` to `bigint`. An arbitrary `integer` to `bigint` change on another
column is labelled an unknown identity translation, with no BigInt-ID evidence
attached.

## Global caveats

- Intentional naming: `docs/DIFF.md:430` and
  `schema-utm-map.md:58-68`. SQL column names and semantic join names differ by
  design; a physical column diff here is expected, not a defect or parity proof.
- Inheritance: `schema-actions-map.md:3-8` and
  `schema-product-map.md:18-22`. Odoo parent/child tables become one canonical
  identity with facets; table-for-table equality is not the target.
- Partial profiles: `odoo-reference-core.md:3`,
  `community-schema-scope.md:1-4`, `schema-utm-map.md:19-22`. Absence in a
  profile is not evidence that an addon or field was removed.
- Behavior: `packages/pkg-db/docs/README.md:3-5` and `docs/DIFF.md:17`. A
  matching catalog shape proves nothing about import, access rules, computed
  values, or addon behavior.

Mappings not listed here remain `unknown`; the module never infers a mapping
from similar names, including when both catalogs contain the same unrecognized
relation name. Such a pair stays two separate one-sided `unknown` entries. The
reference profile prepared by another worker may install a different addon set,
so `unknown` is the expected default for most tables in a full Odoo profile.
