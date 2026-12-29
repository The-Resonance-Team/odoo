# POS account python tax bridge

## Scope

Odoo 20 `pos_account_tax_python` is the auto-installed bridge between
`account_tax_python` and `point_of_sale`: it lets POS evaluate python-formula
taxes by loading the decoded formula and by bundling the account-tax-python JS
helper into the POS assets.

The rewrite adds `packages/addon-pos-account-tax-python`: one root entry point,
`packages/addon-pos-account-tax-python/index.ts`, with `lib/` private. Tests
import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-pos-account-tax-python` sits in tier 5,
above `addon-account-tax-python` (tier 1) and `addon-point-of-sale` (tier 4).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_account_tax_python/` unless stated otherwise).
Line numbers are that checkout's.

"Ported" means the pure body is in `addon-pos-account-tax-python` and
unit-tested; it does not mean the ORM wiring, POS assets, JS helpers, views or
frontend runtime around it are ported.

## Method mapping

### `account.tax` (`models/account_tax.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_load_pos_data_fields` | `8-10` | `POS_TAX_PYTHON_LOADED_FIELD`, `posTaxPythonLoadedFields` | **Ported**: the super POS-loaded field list is extended with `formula_decoded_info` so python-formula taxes carry their decoded formula into POS. The ORM `super()` call and config argument are the caller's. Odoo cases: `tests/test_taxes_tax_totals_summary.py` (`test_point_of_sale_custom_tax_with_extra_product_field`, `test_point_of_sale_custom_tax_with_extra_product_uom_field`, `@tagged('post_install', '-at_install', 'post_install_l10n')`, `_test_user_groups = None  # FIXME list needed groups`). Evidence: `tests/pos-tax-python.test.ts` (field extension and decoded-formula/evaluation intent using `@odoo/addon-account-tax-python`). |

### Manifest / assets (`__manifest__.py`)

| Odoo 20 item | Source | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| `depends = ['account_tax_python', 'point_of_sale']` | `__manifest__.py:6` | package deps on `@odoo/addon-account-tax-python` and `@odoo/addon-point-of-sale`; dep-cruiser tier 5 | **Ported as package boundary**. |
| `auto_install: True` | `__manifest__.py:18` | none | **Out of scope**: module auto-install is an Odoo module system concern, not a runtime decision in this repo. |
| `point_of_sale._assets_pos` includes `account_tax_python/static/src/helpers/*.js` | `__manifest__.py:7-11` | none | **Out of scope**: POS asset bundling is not ported; the JS helper belongs to `account_tax_python`. |
| `web.assets_unit_tests` / `web.assets_tests` | `__manifest__.py:12-17` | none | **Out of scope**: Odoo JS test assets. |

## Unknown

- The Odoo POS frontend evaluates `formula_decoded_info` through the
  `account_tax_python` JS helper wired by this addon's assets. This rewrite
  ports only the backend field-loading decision; end-to-end POS frontend formula
  evaluation is untested here and depends on the unported JS/POS runtime.
- The Odoo tours rely on POS product/UoM field loading (`weight`,
  `relative_factor`) and the full POS order/tax total pipeline. The unit test
  verifies the decoded formula and evaluation through `addon-account-tax-python`
  but not the POS session/order wiring.
- `_load_pos_data_fields` receives `config` in Odoo; the port exposes the
  pure field-list extension and leaves config-specific field selection to the
  caller. No config-dependent behavior exists in the source.

## Intentional differences

- The method becomes a pure function `posTaxPythonLoadedFields(baseFields)`
  instead of an ORM model extension; the caller supplies the `super()` field
  list and POS config context.
- The field name is also exported as `POS_TAX_PYTHON_LOADED_FIELD` so callers do
  not duplicate the string literal.
- The Odoo source appends without deduplication; the port preserves append
  order and does not dedupe either (it matches Odoo's list concatenation).
