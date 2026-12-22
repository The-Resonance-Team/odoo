# Chad localization behavior

`packages/addon-l10n-td` ports the pure, database-free part of Odoo 20's
`l10n_td` addon: the Chad (TD) chart-template defaults for the SYSCOHADA
company chart and the SYSCEBNL association chart, their tax groups, taxes and
fiscal positions, and the structure of the Chad VAT report. The public entry
point is `packages/addon-l10n-td/index.ts`; the implementation stays private
under `lib/`.

`l10n_td` has no Python model of its own beyond the chart-template declarations:
there is no tax-id or fiscal-code validation, no partner/company country
helper, no export decision and no domain/context builder to port. Its account
chart is parsed from the parent `l10n_syscohada` module, which this repo does
not have, so no account rows are claimed here.

## Method mapping

Status is per item, not general parity. "Verified" means the listed behavior is
pinned by tests in `packages/addon-l10n-td/tests/`; "Unknown" means no evidence.

| Odoo 20 item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_td_template_data` | `l10n_td/models/template_td.py:8-14` | `tdChartTemplateDefaults` | **Ported, verified**: name `SYSCOHADA for Companies`, parent `syscohada`, `code_digits` `6`. |
| `_get_td_res_company` TD overlay | `l10n_td/models/template_td.py:16-26` | `tdChartTemplateDefaults().company` | **Ported, verified** for the three values it updates: fiscal country `base.td`, sale tax `tva_sale_18`, purchase tax `tva_purchase_18`. The mapping is keyed by the caller's company id. |
| `_get_td_res_company` inherited SYSCOHADA values | `l10n_syscohada/models/template_syscohada.py:16-31` | none | **Gap**: the parent chart is not ported in this repo, so its bank/cash/transfer prefixes and account defaults are not represented. |
| `_get_td_account_account` | `l10n_td/models/template_td.py:28-30` | none | **Out of scope**: it parses the `l10n_syscohada` `account.account` CSV; the parent chart is not ported and account chart loading is not built. |
| `_get_td_syscebnl_template_data` | `l10n_td/models/template_td_syscebnl.py:8-14` | `tdSyscebnlChartTemplateDefaults` | **Ported, verified**: name `SYSCEBNL for Associations`, parent `syscebnl`, `code_digits` `6`. |
| `_get_td_syscebnl_res_company` TD overlay | `l10n_td/models/template_td_syscebnl.py:16-26` | `tdSyscebnlChartTemplateDefaults().company` | **Ported, verified**: fiscal country `base.td`, sale tax `syscebnl_tva_sale_18`, purchase tax `syscebnl_tva_purchase_18`. |
| `_get_td_syscebnl_res_company` inherited SYSCEBNL values | `l10n_syscohada/models/template_syscebnl.py:15-31` | none | **Gap**, same reason as the company chart. |
| `_get_td_syscebnl_account_account` | `l10n_td/models/template_td_syscebnl.py:28-30` | none | **Out of scope**, same reason as the company chart. |
| Chart-template tax loading (`account.tax.group`, `account.tax`, `account.fiscal.position` CSVs) | `l10n_td/data/template/*.csv` | `TD_TAX_GROUPS`, `TD_TAXES`, `TD_FISCAL_POSITIONS`, `TD_SYSCEBNL_TAX_GROUPS`, `TD_SYSCEBNL_TAXES`, `TD_SYSCEBNL_FISCAL_POSITIONS`, `taxTagNames` | **Ported as data, verified** for every CSV field recorded by the types. ORM loading itself is out of scope. |
| VAT report XML | `l10n_td/data/account_tax_report_data.xml:3-210` | `TD_TAX_REPORT`, `reportExpressionReferences` | **Ported structure, verified** for the header, columns, line tree, formulas, subformulas and formula references. Report evaluation and rendering are unknown (no engine consumes it). |
| Demo company and user data | `l10n_td/demo/demo_company.xml` | none | **Out of scope**: ORM demo records and `try_loading` calls. |
| Translations | `l10n_td/i18n/` | none | **Out of scope**: only source English/French strings that the XML/CSV declare are kept. |

## Tax bundle

`TD_TAXES` (`lib/taxes-td.ts`) has the eight taxes of
`account.tax-td.csv:2-33` and `TD_SYSCEBNL_TAXES`
(`lib/taxes-syscebnl.ts`) the eight of `account.tax-td_syscebnl.csv:2-33`.
Each tax keeps its four repartition lines (invoice base, invoice tax, refund
base, refund tax), the SYSCOHADA account xmlid on tax lines (`pcg_4431`,
`pcg_4452`, `syscebnl_443`, `syscebnl_445`; not resolvable here), tag names,
fiscal-position ids and the `original_tax_ids` replacements of the 0% export and
import taxes. `factor_percent` is empty in every CSV row and is omitted:
`account.tax.repartition.line` defaults it to 100
(`account/models/account_tax.py:5220-5225`). `amount_type` is empty for the 0%
taxes; the effective `percent` is recorded and comes from
`account.tax.amount_type`'s default (`account/models/account_tax.py:67`).

The tax-group CSVs set no `country_id`, so no country is recorded for a group.
The fiscal-position CSVs (`2` rows each) declare `auto_apply` as `1` (true in
Odoo 20, where it is a boolean) and no `vat_required`.

## VAT report structure

`TD_TAX_REPORT` represents the single `account.report` record
`account_tax_report_td`, its two columns and its twelve lines with eighteen
expressions (eleven `tax_tags`, seven `aggregation`).

- **Sequences** are loader-derived, not in the XML: Odoo assigns 10, 20, ...
  from one counter shared by every record with a `sequence` field in the file
  (`odoo/tools/convert.py:472-475`, `:661-666`), giving report 10, columns
  20-30 and lines 40-150 in document order.
- **Hierarchy levels** are the XML value 0 on the three level-0 lines; their
  children get 3 from `_compute_hierarchy_level` (parent 0 + 3,
  `account/models/account_report.py:468-475`).
- **Formula references** follow the model code: `tax_tags` formulas name
  `formula.lstrip('-')` (`account/models/account_account_tag.py:87-95`) and
  `aggregation` formulas are split on `-+/*` after removing whitespace and
  parentheses (`account/models/account_report.py:969-991`).
- The report reads every tag declared by the tax bundle, plus `import_tax`,
  which no TD repartition line declares: like any tax-tags expression it is
  created from the report side (`_get_tags_create_vals`,
  `account/models/account_report.py:1008-1015`).
- **Foldability is not modelled**: `_compute_foldability`
  (`account/models/account_report.py:490-502`) depends on create-time ordering
  of parent and child records, and that behavior is unverified here.

## Unknown or not implemented

- ORM loading of the chart template (`_load_template`, tax/tag creation,
  company writes), views, menus, reports, PDF/XLSX export and UI.
- The parent `l10n_syscohada` chart: SYSCOHADA accounts, inherited company
  defaults and the `account.account` CSV.
- Tax report evaluation: no engine consumes `TD_TAX_REPORT`, so formula
  evaluation, rounding, subformula behavior and rendering are unknown.
- `account.report` fields the XML does not set (active, filters, figure types,
  ...) are left at the Odoo default; no parity is claimed.
- Chart-template `try_loading` behavior, demo data and translations.

Evidence: `odoo-old/addons/l10n_td/` (models, data, demo),
`odoo-old/addons/l10n_syscohada/models/`, `odoo-old/addons/account/models/`
(chart_template.py, account_report.py, account_tax.py, account_account_tag.py),
`odoo-old/odoo/tools/convert.py`, and the tests under
`packages/addon-l10n-td/tests/`.