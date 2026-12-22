# Mayotte localization behavior

## Scope

`packages/addon-l10n-yt` ports the pure surface of Odoo 20's `l10n_yt`. At the
pin the addon contains only `__manifest__.py`, an empty `__init__.py` and
`i18n/`: there is no `models/`, `data/`, `views/`, `security/`, `wizard/` or
`report/` directory. It defines no model, field, method or chart template.

The public entry point is `packages/addon-l10n-yt/index.ts`; the modules under
`lib/` stay private. Because the addon has no behavior beyond its declarative
manifest, the package exposes the manifest contract and the country/chart facts
that contract implies, and nothing else.

## Manifest contract and country applicability

| Odoo 20 surface | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| Module name, author, category, license, icon, description | `l10n_yt/__manifest__.py:2-9,15` | `L10N_YT_MANIFEST` | **Ported** as exact data. |
| `countries: ['yt']` and the country-specific auto-install gate | `l10n_yt/__manifest__.py:4`; `odoo/addons/base/models/ir_module.py:405-421,866-875` | `L10N_YT_COUNTRY_CODE`, `l10nYtAppliesToCountry` | **Ported**, the country predicate only: manifest codes are upper-cased for matching (`ir_module._update_countries`), and a country-specific module auto-installs only when a company country matches (`ir_module.button_install.must_install`). The install state machine itself belongs to the base module, not this addon, and is not claimed. |
| `depends: ['l10n_fr_account', 'account']` | `l10n_yt/__manifest__.py:10-13` | `L10N_YT_MANIFEST.depends` | **Ported** as declared data, in Odoo order. |
| `auto_install: ['account']` | `l10n_yt/__manifest__.py:14`; `ir_module.py:783,844-864` | `L10N_YT_MANIFEST.autoInstall` | **Ported** as declared data: the entry becomes `auto_install_required` on the `account` dependency. The auto-install loop is base behavior and out of scope. |

Odoo's manifest key `auto_install` is a boolean column on `ir.module.module`
(`ir_module.py:783` sets it when the value is not `False`), while the list
value names the dependencies that must be installed (`ir_module.py:844-864`).
The rewrite keeps the list verbatim rather than collapsing it to a boolean.

## Chart, accounts, taxes and report

`l10n_yt` ships no chart template defaults, account, tax, tax group, tax
report, fiscal position or export code. Its chart comes from `l10n_fr_account`
(`L10N_YT_CHART_MODULE`, `L10N_YT_OWNS_CHART_DATA = false`), which declares the
French chart in `l10n_fr_account/data/account_chart_template_data.xml`,
`account_data.xml` and `tax_report_data.xml`, with the CSV templates under
`l10n_fr_account/data/template/`. The Mayotte-specific record is the fiscal
position `fiscal_position_template_domestic_yt` ("Domestic - Mayotte", country
`base.yt`) in `l10n_fr_account/data/template/account.fiscal.position-fr.csv:8`.

| Area | Status |
| --- | --- |
| Chart template, accounts, taxes, tax groups, tax report, fiscal positions | **Out of scope**: owned by `l10n_fr_account`, which is not ported in this repository. No `l10n_yt` code or data implements them. |
| Tax id / fiscal code validation, partner/company helpers, export decisions, domain/context builders | **Out of scope / absent**: `l10n_yt` has no Python code. The general helpers live in `addon-base` and `addon-account`. |

## Translations

`i18n/l10n_yt.pot` holds two messages (the module description and
`Mayotte - Accounting`), and `i18n/fr.po` translates them to
`Mayotte - Comptabilité` and the French description. Translation loading is
**out of scope** here: it belongs to the i18n layer, and the manifest data is
already exposed in English by `L10N_YT_MANIFEST`.

## Verified versus unknown

Verified by `packages/addon-l10n-yt/tests/`: every manifest value against
`__manifest__.py`, the upper-cased `YT` code, case-insensitive matching of
`yt`/`YT`/`Yt`, rejection of `FR`, a one-letter code, a padded code, the empty
string, `null` and `undefined`, and the chart delegation constant.

Unknown or not implemented:

- Module installation, the auto-install state machine, company country
  records and `ir.module.module` storage.
- The French chart and the Mayotte fiscal position, which stay with
  `l10n_fr_account`.
- Translation loading and the French strings.

Evidence: `odoo-old/addons/l10n_yt/__manifest__.py`,
`odoo-old/addons/l10n_yt/__init__.py`, `odoo-old/addons/l10n_yt/i18n/`,
`odoo-old/odoo/addons/base/models/ir_module.py`,
`odoo-old/addons/l10n_fr_account/__manifest__.py`,
`odoo-old/addons/l10n_fr_account/data/template/account.fiscal.position-fr.csv`
and the tests under `packages/addon-l10n-yt/tests/`.
