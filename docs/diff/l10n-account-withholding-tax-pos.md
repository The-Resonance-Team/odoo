# Withholding tax POS localization behavior

`packages/addon-l10n-account-withholding-tax-pos` ports the pure part of Odoo
20's `l10n_account_withholding_tax_pos`. The addon depends on
`l10n_account_withholding_tax` and `point_of_sale`, auto-installs, and its whole
Python side is a single 13-line file, `models/account_tax.py`: one override of
`_load_pos_data_fields` on `account.tax`. There are no data files, views,
security rules, tests or translations; the manifest only also declares an asset
bundle.

The rewrite lives in `packages/addon-l10n-account-withholding-tax-pos`: one
root entry point, `index.ts`, with `lib/pos-tax-fields.ts` private. Tests import
only the root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_account_withholding_tax_pos/` unless stated
otherwise). Line numbers are that checkout's.

"Ported" means the pure body is in `addon-l10n-account-withholding-tax-pos`
and unit-tested; it does not mean the ORM, the POS client or the assets around
it are ported.

## Method mapping

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `account.tax._load_pos_data_fields` | `models/account_tax.py:8-13` | `posTaxDataFields`, `POS_WITHHOLDING_TAX_FIELD` | **Ported**: `is_withholding_tax` is appended after the `super()` list, unconditionally, so a base list that already has it gets a duplicate. The base list is an input because `point_of_sale` is not ported. Odoo mutates the `super()` list; the port returns a new list with the same values. The unused `config` argument is not carried. Evidence `tests/pos-tax-fields.test.ts`. |
| `account.tax.is_withholding_tax` field | `l10n_account_withholding_tax/models/account_tax.py:13-16` | `POS_WITHHOLDING_TAX_FIELD`, `isWithholdingTax` | **Out of scope** for storage, views and access; the field name and its Boolean read are the payload contract the POS client uses. Absent reads false, like the field default. Evidence `tests/pos-tax-fields.test.ts`. |
| `point_of_sale` `account.tax._load_pos_data_fields` (`super()`) | `point_of_sale/models/account_tax.py:57-63` | none | **Out of scope**: the base field list belongs to the unported `point_of_sale`. It is an input; the exact list at the pin is transcribed in the test. |
| `pos.load.mixin._load_pos_data_read` (consumer) | `point_of_sale/models/pos_load_mixin.py:26-31` | none | **Out of scope**: ORM `read`. It appends `write_date` after this addon's field when the base list lacks it, so the addon's append position is preserved. |
| Withholding filter in `batch_for_taxes_computation` | `l10n_account_withholding_tax/models/account_tax.py:73-82` | `withholding-taxes-excluded-from-totals` option of `@odoo/pkg-tax` | **Ported elsewhere**: the comment in `models/account_tax.py:11` says the field is loaded for this computation; `pkg-tax`'s `optionLineFilter` implements the filter (see [Tax storage and behavior](tax.md)). |
| POS helper patch `add_tax_details_in_base_line` | `l10n_account_withholding_tax/static/src/helpers/account_tax.js:4-10`, loaded into POS by `__manifest__.py:7-11` | none | **Out of scope**: JavaScript asset patch; the same decision is the `pkg-tax` option above. |
| Manifest `depends`, `auto_install`, `assets` | `__manifest__.py:6-12` | none | **Out of scope**: module metadata, asset bundle and the auto-install flag. The ported code imports no addon. |
| Data files, views, security, tests, i18n | none at the pin | none | n/a: the addon has none. |

## Verified versus unknown

Verified by `packages/addon-l10n-account-withholding-tax-pos/tests/`:

- The field is appended after the exact `point_of_sale` base list, keeping its
  order and duplicates.
- An empty base list yields only the field; an already-present field is
  duplicated; the input list is not mutated.
- The field name is `is_withholding_tax`.
- The Boolean read: true and false pass through, absent reads false.

Unknown or not implemented:

- No differential run against Odoo: the expected list is transcribed from the
  two Python sources, not produced by running them.
- The ORM recordset, the POS data read and its JSON payload, the POS client
  runtime and the JavaScript helper patch are not ported or exercised.
- Translations: none exist for this addon at the pin.

Evidence:
`odoo-old/addons/l10n_account_withholding_tax_pos/models/account_tax.py`,
`odoo-old/addons/l10n_account_withholding_tax_pos/__manifest__.py`,
`odoo-old/addons/point_of_sale/models/account_tax.py`,
`odoo-old/addons/point_of_sale/models/pos_load_mixin.py`,
`odoo-old/addons/l10n_account_withholding_tax/models/account_tax.py`,
`odoo-old/addons/l10n_account_withholding_tax/static/src/helpers/account_tax.js`,
and the tests under `packages/addon-l10n-account-withholding-tax-pos/tests/`.
