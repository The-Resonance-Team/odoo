# Egypt localization behavior

`packages/addon-l10n-eg` ports the pure, DB-free behavior of Odoo 20's
`l10n_eg` at the pinned commit 67611077d3ee. The public entry point is
`packages/addon-l10n-eg/index.ts`; implementation stays private under `lib/`.
The chart data (`data/template/*.csv`) and the tax report structure
(`data/account_tax_report_data.xml`) are carried as generated data
(`lib/bundle.json`, `lib/report-bundle.json`), typed by `lib/bundle.ts` and
`lib/report.ts`.

No database loading, views, server actions, demo data or EDI-addon internals are
ported, so no ORM or endpoint behavior is claimed. `l10n_eg_edi_eta` and
`l10n_eg_edi_pos` are separate addons; only `l10n_eg`'s decision to install
and open them is ported.

## Method mapping

Status is per method, not general parity. "Ported" means the pure decision or
data is reproduced and covered by a test with values transcribed from the Odoo
source; "Out of scope" means the behavior is ORM, UI, report rendering or a
separate addon.

| Odoo 20 method / record | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_eg_template_data` | `l10n_eg/models/template_eg.py:9-13` | `egChartTemplateDefaults().codeDigits` | **Ported**: `'6'`. |
| `_get_eg_res_company` | `l10n_eg/models/template_eg.py:15-42` | `egChartTemplateDefaults().company` | **Ported** as a pure field mapping (22 defaults: 20 xmlid references and 2 literals). Applying the values to `res.company` is out of scope. |
| `_get_eg_account_journal` | `l10n_eg/models/template_eg.py:44-65` | `egChartTemplateDefaults().journals` | **Ported**: the TA and IFRS 16 general journals and the bank default account. |
| `_get_eg_account_account` | `l10n_eg/models/template_eg.py:67-82` | `egChartTemplateDefaults().accounts` | **Ported**: 9 account rows (8 depreciation/expense pairs and the inventory pair). |
| `_create_outstanding_accounts` | `l10n_eg/models/template_eg.py:84-114` | `egOutstandingAccounts`, `chartCompanyXmlid` | **Ported** definitions: parent `egy_account_150000`, prefix `150`, chart code digits, `asset_current`, reconcile, company-namespaced xmlids. The `_load_records(noupdate=True)` write and the `super()` branch for other charts are out of scope. |
| `account.tax.l10n_eg_eta_code` selection | `l10n_eg/models/account_tax.py:8-67` | `EG_ETA_CODES`, `egEtaCodeLabel`, `isEgEtaCode` | **Ported**: all 56 values in declaration order with their exact labels. Field storage and the form/tree views are out of scope. |
| `account.journal._l10n_eg_is_pos_journal` | `l10n_eg/models/account_journal.py:7-19` | `posJournalDomain` | **Ported** domain only: `['|', ('journal_id','=',id), ('closing_journal_id','=',id)]`. The `point_of_sale` module-state gate, the sudo/active_test context and the `search_count` are ORM and out of scope. |
| `account.journal._get_onboarding_action_data` | `l10n_eg/models/account_journal.py:21-53` | `planEgJournalOnboarding` | **Ported** decision: non-EG country, absent/uninstallable module, activation action availability and installed settings, for ETA and POS journals. `country_code` is passed in; `env.ref(...)._get_action_dict()` and translations are out of scope (English msgids are returned). |
| `res.company._l10n_eg_action_activate_edi` | `l10n_eg/models/res_company.py:12-23` | `planEgEdiActivation` | **Ported** decision: install unless the module is missing, uninstallable or installed, and return the reload action for the settings xmlid. `button_immediate_install` and resolving the action id are ORM and out of scope. |
| `L10N_EG_EDI_MODULES` | `l10n_eg/models/res_company.py:3-6` | `EG_EDI_MODULES` | **Ported**: `eta -> l10n_eg_edi_eta, account.action_account_config`; `pos -> l10n_eg_edi_pos, point_of_sale.action_pos_configuration`. |
| `account.account` template CSV | `l10n_eg/data/template/account.account-eg.csv` | `EG_ACCOUNTS` | **Ported** as data: 235 rows with parent, translated name/description, 6-digit code, account type, reconcile/non-trade flags, depreciation model and active flag. ORM loading is out of scope. |
| `account.tax.group` template CSV | `l10n_eg/data/template/account.tax.group-eg.csv` | `EG_TAX_GROUPS` | **Ported** as data: 7 groups, all `base.eg`, with Arabic names and the withholding subtotal. |
| `account.tax` template CSV | `l10n_eg/data/template/account.tax-eg.csv` | `EG_TAXES`, `EG_TAG_NAMES` | **Ported** as data: 15 taxes (10 percent, 5 division; 4 inactive; 3 withholding) with 66 repartition lines and 24 tag names. Odoo's CSV defaults are resolved (amount_type `percent`, factor 100, active true). |
| `account.fiscal.position` template CSV | `l10n_eg/data/template/account.fiscal.position-eg.csv` | `EG_FISCAL_POSITIONS` | **Ported** as data: Egypt (country EG, sequence 19) and Non-Egypt (no country, sequence 20), both auto-apply. |
| `account.depreciation.model` template CSV | `l10n_eg/data/template/account.depreciation.model-eg.csv` | `EG_DEPRECIATION_MODELS` | **Ported** as data: 5 models (no depreciation plus 3/5/10/30-year linear, 12-month period). |
| `account.report` tax report XML | `l10n_eg/data/account_tax_report_data.xml` | `EG_TAX_REPORTS`, `EG_REPORT_COUNTS` | **Ported** structure: 2 reports, 4 columns, 26 lines and 39 expressions with the XML loader sequence, hierarchy level, foldability and formula references. Loading the rows and evaluating/rendering the report are out of scope. |
| `ir.actions.server` records | `l10n_eg/data/ir_actions_server_data.xml` | - | **Out of scope**: the server actions only call the ported decisions. |
| Tax form/tree views | `l10n_eg/views/account_tax.xml` | - | **Out of scope**: UI. |
| Demo company and partner | `l10n_eg/demo/demo_company.xml`, `demo_partner.xml` | - | **Out of scope**: demo data and chart loading. |
| Translations and icon | `l10n_eg/i18n/`, `l10n_eg/static/` | - | **Out of scope**. |

## Chart and tax data

`EG_COUNTS` pins the parsed CSV counts: 235 accounts, 7 tax groups, 2 fiscal
positions, 5 depreciation models, 15 taxes (10 percent, 5 division), 66
repartition lines, 24 tax tag names, 20 tax-to-fiscal-position links, 4
inactive taxes and 3 withholding taxes. Every cross reference (account parent,
depreciation model, tax group, fiscal position, repartition account) is checked
by the generator and by `tests/bundle.test.ts`.

Tax id / fiscal code validation: `l10n_eg` declares no VAT or ETA-code
validation constraint at this commit. The ETA code is a plain Selection on
`account.tax` (ported); partner VAT is an ordinary field (the demos only set
values). Nothing is claimed beyond that.

Country helpers: the only country decisions are the fiscal country
`base.eg` (template default, ported) and the `country_code != 'EG'` guard of
the journal onboarding (ported as `EG_COUNTRY_CODE` / `isEgyptCountryCode`).
Export routing is data, not code: the zero-rated export tax and the
Non-Egypt fiscal position are in the bundle; `account`'s fiscal-position
matching and tax computation are out of scope.

## Tax report structure

`EG_TAX_REPORTS` carries the VAT Return Report and the Withholding Report.
The XML sets no sequence, so the recorded values are Odoo's `auto_sequence`
counter: 10 for the first report, 20-30 for its columns, 40-190 for its lines,
then 200, 210-220 and 230-320 for the second report (the counter is shared
across models and follows document pre-order, `odoo/tools/convert.py:628,
662-666`). `hierarchy_level` is the XML value when set (0 for the VAT section
parents, 1 for the withholding parents) and otherwise Odoo's
`_compute_hierarchy_level` (all children are level 3, the withholding total is
1). `foldability` is explicit `foldable` for the three withholding parents
and otherwise `_compute_foldability`: 5 VAT lines and the withholding total
are `never_unfolded`, the other 17 lines `always_unfolded`.

Each expression records its verbatim formula and what it reads: 24 tax tag
names (exactly the tags declared by the tax bundle) and 15 aggregation
expressions over existing line codes. No expression uses a subformula, a
carryover target, a non-default date scope, the external engine or account code
prefixes.

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-eg/tests/`: the ETA code
table, the chart template mappings and their fail-closed target check, the
outstanding-account definitions, the module/action decisions for every module
state, the onboarding decision matrix, the chart data counts and reference
integrity, and the tax report counts, sequences, hierarchy levels, foldability,
formulas and formula references.

Unknown or not implemented:

- ORM writes, chart loading, translations, views, server actions and demo data.
- The `account` report engine (formula evaluation, rendering, PDF/XLSX).
- Runtime tax computation, fiscal-position matching and the withholding-tax
  behavior of `l10n_account_withholding_tax` (not ported in this repository).
- The internals of `l10n_eg_edi_eta` and `l10n_eg_edi_pos`.

Evidence: `odoo-old/addons/l10n_eg` at commit 67611077d3ee
(`models/`, `data/`), `odoo-old/addons/account/models/chart_template.py`,
`account_report.py` and `odoo-old/odoo/tools/convert.py`, plus the tests and
`generate/` sources under `packages/addon-l10n-eg`.
