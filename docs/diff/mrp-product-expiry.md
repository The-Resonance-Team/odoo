# MRP product expiry

## Scope

Odoo 20 `mrp_product_expiry` extends `mrp.production` and the product-expiry
confirmation wizard so that marking a manufacturing order done warns about
expired component lots. Its code is in `addons/mrp_product_expiry/`:
`models/mrp_production.py` (39 lines) and `wizard/confirm_expiry.py` (43),
plus the inherited view and i18n. It has no JavaScript or static assets.

This slice adds `packages/addon-mrp-product-expiry`, a deep module with one
root entry point, `index.ts`, and `lib/` private. It sits in tier 6 of
`.dependency-cruiser.cjs`, beside `addon-mrp-account`, above `addon-mrp`
(tier 5) and `addon-product-expiry` (tier 4), the addons it extends in Odoo.
It currently imports no other package: every ported decision takes plain
values. Tests import the package through its root entry only.

Out of scope: the wizard view (`wizard/confirm_expiry_view.xml`), i18n,
`__manifest__.py` metadata, the TransientModel and its fields, the ORM
recordset traversal, opening the action, and the record calls
(`button_mark_done`, `record_production`). Pure functions take their results
as plain values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/mrp_product_expiry/` unless stated otherwise).

"Ported, verified" means the pure body is in `addon-mrp-product-expiry` and a
unit test asserts it; it does not mean the ORM wiring, views, wizard or DML
around it are ported.

## Method mapping

### `mrp.production` (`models/mrp_production.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `pre_button_mark_done` | `:10-14` | `computePreButtonMarkDone` | **Ported, verified**: the expiry action wins over the super result; without one the super result passes through. Evidence: `tests/mrp-production.test.ts`, 2 tests (Odoo cases: `test_01_product_produce`, `tests/test_mrp_product_expiry.py:64-85`; `test_02_product_produce_using_expired`, `:87-109`). |
| `_check_expired_lots` | `:16-31` | `computeExpiredLotsCheck` (the action or null), `computeExpiredLotIds` (`:21`), `buildExpiredLotsAction` (`:23-31`) | **Ported, verified**: `skip_expired` short-circuits, the alert lots of the raw move lines are deduplicated in line order, and the wizard action is built only when one exists. **Out of scope**: the `move_raw_ids.move_line_ids` traversal and opening the action. Evidence: `tests/mrp-production.test.ts`, 8 tests across the three entry points (Odoo cases: the two above). |
| `_get_expired_context` | `:33-39` | `computeExpiredContext` | **Ported, verified**: the caller context plus the `default_lot_ids` many2many command and `default_production_ids`, overriding existing keys. Evidence: `tests/mrp-production.test.ts`, 2 tests. |

### `expiry.picking.confirmation` (`wizard/confirm_expiry.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `production_ids`, `workorder_id` fields | `:10-11` | none | **Out of scope**: relational fields; their values are inputs of the helpers. |
| `_compute_descriptive_fields` | `:14-33` | `computeDescriptiveFields` | **Ported, verified**: with a production or a workorder, several lots are listed and one lot carries its product display name and name; without either, null delegates to the base compute. Gap: the description is a translation descriptor, not English text. Evidence: `tests/confirm-expiry.test.ts`, 5 tests. |
| `confirm_produce` | `:35-38` | `computeConfirmContext` | **Ported, verified**: `skip_expired` set and `default_lot_ids` removed. **Out of scope**: `button_mark_done`. Gap: Odoo's `pop` raises when the key is missing; the port removes it only when present. Evidence: `tests/confirm-expiry.test.ts`, 3 tests. |
| `confirm_workorder` | `:40-43` | `computeConfirmContext` | **Ported, verified** for the same context (shared entry point and tests). **Out of scope**: `record_production`. |

### Views, translations and Odoo tests

| Odoo 20 file | Rewrite entry point | Status |
| --- | --- | --- |
| `wizard/confirm_expiry_view.xml` | none | **Out of scope**: a QWeb view, button visibility and the production/workorder fields. |
| `i18n/mrp_product_expiry.pot` | none | **Out of scope**: translations; `ExpiryDescription` is the caller's translation key. |
| `tests/test_mrp_product_expiry.py` | the tests of the ported decisions | **Ported** for the pure expectations (no wizard with a good lot, the wizard with an expired lot); the rest is ORM setup. |

## Gaps

- **Base wizard compute not ported**: the `super()._compute_descriptive_fields()`
  branch belongs to product-expiry's `expiry.picking.confirmation`, which is
  already out of scope in `docs/diff/product-expiry.md`. `computeDescriptiveFields`
  returns null for it and the caller runs the base compute.
- **`default_lot_ids` removal**: Odoo's `ctx.pop('default_lot_ids')` raises a
  `KeyError` when the key is absent; `computeConfirmContext` removes it only
  when present. The wizard is normally opened with the key set.
- **ORM and record actions**: the many2many command is returned as plain data,
  the action is not opened, and `button_mark_done` / `record_production` are the
  caller's.
- **Translations**: `computeDescriptiveFields` returns a `kind` and its
  parameters instead of a translated message; the action name is a caller
  input defaulting to the English 'Confirmation'.
- **Odoo test coverage**: both Odoo tests exercise the ORM end to end with
  `Form` and `button_mark_done`; only their wizard/no-wizard expectation is
  expressible as a pure assertion.
