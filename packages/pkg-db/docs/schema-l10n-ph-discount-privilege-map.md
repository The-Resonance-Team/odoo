# Philippines discount privilege storage map

Follow-up to slice S24 ([map](schema-l10n-asia-middle-east-africa-map.md)). It ports the non-tax columns of `l10n_ph_discount_privilege` (`l10n_ph_invoice`) and its category link table. The `fiscal_position_id` column (to `account_fiscal_position`) was added later by `t15_website_event_booth_sale_exhibitor__account_tax_columns`; see [the tax schema map](schema-tax-map.md). Storage only; a mapped field does not establish Odoo behavior parity.

## Evidence profile

- Source: `odoo-old` (Odoo 20) `addons/l10n_ph_invoice/models/l10n_ph_discount_privilege.py`. Live columns: `packages/pkg-db/docs/evidence/odoo20-capture/c2-columns.csv`.
- Not verified: no reference database was built; foreign key and constraint names are not compared with a real Odoo catalog.

## New tables (2)

| Odoo table | Rewrite model | Columns |
| --- | --- | ---: |
| `l10n_ph_discount_privilege` | `L10nPhDiscountPrivilege` | 9 |
| `l10n_ph_discount_privilege_product_category_rel` | `L10nPhDiscountPrivilegeProductCategory` | 2 |

Columns of `l10n_ph_discount_privilege`: `id`, `name`, `discount_type`, `discount_amount`, `account_id` (`AccountAccount`, restrict), `company_id` (`Company`, restrict), `active`, `created_at`, `updated_at`. Nullability follows the live capture (`active` is nullable). `create_uid` and `write_uid` are not stored, as for every table of S24. The relation table has a composite primary key and cascades from both ends.

## Constraints

- Unique `(name, company_id)` (Odoo `_l10n_ph_discount_privilege_name_company_uniq`), named `l10n_ph_discount_privilege__name_company_uniq`.
- `discount_type` is a closed selection (`pwd`, `sc`, `special`) with a CHECK (ADR 0005).
- The Python constraint `0 < discount_amount <= 1.0` is not ported (no `@api.constrains` is), so the database accepts other amounts. Decision: no CHECK is added, because the Odoo catalog has none and the rule stays in the application layer.

## Not ported

- `l10n_ph_discount_privilege.fiscal_position_id` -> `account.fiscal.position`: now stored by the tax-schema follow-up (nullable, `ON DELETE SET NULL`), not by this slice.
- `account_move_line.l10n_ph_discount_privilege_id` and `sale_order_line.l10n_ph_discount_privilege_id`, and the four wizard tables: not ported here.
