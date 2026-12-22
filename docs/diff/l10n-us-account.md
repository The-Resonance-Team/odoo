# United States accounting localization behavior

`packages/addon-l10n-us-account` ports the pure, DB-free behavior of Odoo 20's
`l10n_us_account` (pinned odoo-old commit `67611077d3ee`). The public entry
point is `packages/addon-l10n-us-account/index.ts`; everything under `lib/` is
private. The addon has four Python model files, five template CSVs, a tax-report
XML, UoM activation data, views, demo data and i18n. This port covers the
chart-template defaults, the chart data bundle, the `account.tax` jurisdiction,
parent and zero-line behavior, the partner-bank and settings decisions, and the
tax report structure. It has no database dependency and writes nothing.

## Chart-template defaults

`usChartTemplateDefaults(stateCode)` in `lib/template-defaults.ts` is
`template_us.py` as pure data: a field-name to value mapping, where a value is a
literal or an xmlid reference tagged with its target model. It does not write
anything; a loader applies the mapping.

| Odoo behaviour | Source | Rewrite | Status |
| --- | --- | --- | --- |
| `_get_us_template_data` `code_digits: '0'` | `models/template_us.py:9-13` | `codeDigits` | **Ported, verified**: the account CSV has no code column, so there is no padding |
| State to default sale/purchase tax map | `models/template_us.py:20-72` | `usDefaultTaxes`, `US_STATE_DEFAULT_TAXES` | **Ported, verified** for all 51 codes (50 states + DC), the exact sale/purchase pair of each, and the 6% fallback for an unset, unknown or non-state code |
| `_get_us_res_company` company values | `models/template_us.py:73-96` | `company` | **Ported, verified** for all 20 values. Odoo's `False` bank/cash/transfer code prefixes are recorded as literal `false` |
| `_get_accounts_data_values` transfer-account rename | `models/template_us.py:98-104` | `usTransferAccountName` | **Ported, verified** for US and non-US fiscal countries. Updating `accounts_data` is loader work, out of scope |
| `_get_us_account_account` | `models/template_us.py:106-140` | `accounts` | **Ported, verified** for all 8 rows (inventory valuation, 7 fixed-asset categories with their depreciation and expense accounts) |

Every reference is checked against the shipped bundle: a bundle missing a
target throws `UsTemplateDefaultError` with code
`unknown_template_default_target` instead of returning a dangling default. The
check also covers all 51 state taxes and every `depreciation_model_id` on an
account.

## Chart data bundle

`lib/bundle.json` (typed by `lib/bundle.ts`) is generated from the five
template CSVs by `generate/bundle.ts`, which mirrors `_parse_csv`
(`addons/account/models/chart_template.py:1347-1400`): an `id` cell starts a
record; slash paths append one nested record per row (`create_added` is per
row); empty values are skipped; booleans are literal-evaluated.

| Data | Count | Rewrite |
| --- | --- | --- |
| `account.account` | 129 | `US_ACCOUNTS`: parent, active, English name, account type, description, reconcile, non-trade, depreciation model, account tags; no code |
| `account.tax.group` | 23 | `US_TAX_GROUPS`: `Tax 0%` through `Tax 7.25%`, all country `base.us` |
| `account.tax` | 46 | `US_TAXES`: 23 sale and 23 purchase, each with 4 repartition lines (invoice/refund x base/tax), 184 in total |
| `account.fiscal.position` | 2 | `US_FISCAL_POSITIONS`: Domestic (US, auto apply) and Foreign Trade (no country, auto apply) |
| `account.depreciation.model` | 6 | `US_DEPRECIATION_MODELS`: no depreciation (0 months, period 12) and linear 36/60/84/180/468 months at period 1 |
| fiscal-position links | 46 | every tax links to the Domestic position |
| repartition tag names | 0 | the tax CSV has no `tag_ids` |

Model defaults the CSV leaves empty are recorded explicitly or documented:
tax `sequence` is absent (`null`, Odoo's Integer default 1), `amount_type`
defaults to `percent`, `include_base_amount` is false (no column), the
fiscal-position `sequence` defaults to 0, and empty booleans are false while
`active` defaults to true. Sale tax repartitions post to
`account_account_us_tax_received`; purchase repartitions post to
`account_account_us_tax_paid`. The same CSV rows also feed
`addon-l10n-us`'s deployment loader; this package is the pure surface and
writes nothing.

## account.tax jurisdiction, parent and zero-line behavior

| Odoo behaviour | Source | Rewrite | Status |
| --- | --- | --- | --- |
| Jurisdiction selection and field domains | `models/account_tax.py:9-36` | `US_JURISDICTION_TYPES`, `US_STATE_DOMAIN`, `usCountyDomain`, `usCityDomain` | **Ported** |
| `_onchange_l10n_us_jurisdiction` | `models/account_tax.py:62-69` | `usJurisdictionOnchange` | **Ported, verified** for an empty type, each jurisdiction type, a county whose state differs, and the `False == False` unset-state case |
| Form visibility, required flags, child domains and contexts | `views/account_tax_views.xml:9-47` | `usTaxJurisdictionVisibility`, `usParentTaxFieldVisible`, `usChildTaxDomain`, `usChildTaxContext`, `usCountyContext`, `usCityContext` | **Ported**: the negation of each `invisible` expression; contexts keep Odoo's exact keys |
| `_check_l10n_us_parent_tax_id` | `models/account_tax.py:71-86` | `usParentTaxViolation`, `validateUsParentTax` | **Ported, verified** for the self and nesting errors. Raises `UsParentTaxError` carrying Odoo's English message instead of `ValidationError`; translated messages are a **Gap** (only the msgid is known) and the multi-record loop stays with the caller. The generic `check_company` ORM check is out of scope |
| `_prepare_base_line_tax_repartition_grouping_key` | `models/account_tax.py:88-98` | `keepsZeroTaxLine`, `zeroTaxLineGroupingKey` | **Ported, verified** predicate. Building the rest of the grouping key through `super()` is `addon-account` behavior, out of scope |

Domain and context builders keep Odoo field names and `false` for an empty
many2one: they are values handed to an Odoo-shaped client, not Prisma rows.

## Partner bank and settings

| Odoo behaviour | Source | Rewrite | Status |
| --- | --- | --- | --- |
| `_compute_show_intermediary_bank_bic` | `models/res_partner_bank.py:13-16` | `showIntermediaryBankBic` | **Ported, verified** for US and non-US. The `company` context dependency is not modelled |
| `module_l10n_us_direct_deposit` boolean and its US-only visibility | `models/res_config_settings.py:7`, `views/res_config_settings_views.xml` | `US_DIRECT_DEPOSIT_MODULE`, `US_DIRECT_DEPOSIT_DEFAULT`, `usDirectDepositSettingVisible` | **Ported** default (false) and visibility. Installing the module is a deployment action, out of scope |

## Tax report structure

`US_TAX_REPORT` in `lib/report.ts` transcribes `data/tax_report.xml`: one
`account.report` (`Tax Report`, root `account.generic_tax_report`, country
`base.us`, availability `country`) and two `account.report.column` records
(`Total Sales`/`net` and `Tax`/`tax`, both `monetary`). The XML sets no
sequence: the recorded 10/20/30 is Odoo's XML-loader `auto_sequence` counter,
shared across records in document order. There are no report lines or
expressions.

| Area | Status |
| --- | --- |
| XML structure | **Ported**, pinned by `tests/report.test.ts` |
| Database rows | **Out of scope**: no loader in this package |
| Report engine (formula evaluation, rendering) | **Unknown / not built**: no engine consumes the structure |
| PDF/XLSX export and UI | **Not built** |

## Out of scope

- ORM loading of the CSV/XML into the ledger: chart-template mapping, company
  creation, `ExternalIdentifier` rows and translations applied from `.po`
  files.
- Views and menus (`views/*.xml`), the UoM activation data
  (`data/uom_data.xml` toggles inch, foot, square foot, pound, ounce and
  gallon), demo data (`demo/account_demo.py`, `demo/demo_company.xml`) and i18n
  (`i18n/*.po`).
- Fiscal-position matching and application: `addon-account` implements it;
  this addon only ships the two positions as data.
- Report rendering and PDF/XLSX export, and the report engine that evaluates
  formulas.
- Tax id / fiscal code validation: **not applicable**, the addon has no such
  code at the pin. The only partner/company country helpers are the two
  predicates ported above (transfer-account name and intermediary BIC), and
  the only export-related data is the Foreign Trade fiscal position.

Evidence: `odoo-old/addons/l10n_us_account/` at commit `67611077d3ee`, the
Odoo core files cited above, and the tests under
`packages/addon-l10n-us-account/tests/`.
