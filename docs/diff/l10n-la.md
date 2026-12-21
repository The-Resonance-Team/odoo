# Laos localization behavior

`packages/addon-l10n-la` ports the pure, DB-free behavior of Odoo 20's
`l10n_la` (Laos accounting: chart of accounts, VAT taxes and the monthly VAT
return). The addon depends only on `account`; it has one Python file
(`models/template_la.py`, 93 lines), five chart-template CSVs, one tax report
XML, a demo company and translations. The public entry point is
`packages/addon-l10n-la/index.ts`; `lib/` stays private.

Nothing in this addon validates tax ids or fiscal codes, derives partner or
company country fields, or builds export decisions, domains or contexts, so
those categories have no port here. The ported surface is chart/template data
and the tax report structure.

## Method mapping

Status is per item, not general parity. "Ported" means the declared pure value
is carried; "Out of scope" means the behavior needs the ORM, a database, the
report engine or the UI.

| Odoo 20 item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_la_template_data` | `models/template_la.py:9-14` | `laChartTemplateDefaults().codeDigits` | **Ported**: `'3'`. |
| `_get_la_res_company` | `models/template_la.py:16-45` | `laChartTemplateDefaults().company` | **Ported as data**: 24 field defaults, each xmlid target checked against the bundle by the tests. Odoo keys the dict by `self.env.company.id`; the caller owns the company. |
| `_get_account_parent_xmlid` | `models/template_la.py:47-54` | `laAccountParentXmlid` | **Ported**: prefixes `101`, `102`, `58` for template `la`; `null` otherwise (base `super()` returns `None`, `account/models/chart_template.py:889-890`). |
| `_get_la_account_journal` | `models/template_la.py:56-65` | `laChartTemplateDefaults().journals` | **Ported as data**: bank and cash journal defaults. |
| `_get_la_account_account` | `models/template_la.py:67-93` | `laChartTemplateDefaults().accounts` | **Ported as data**: 23 accounts, keyed by account xmlid. |
| `data/template/account.account-la.csv` | 543 rows | `LA_ACCOUNTS` | **Ported as data**: xmlid, translated name, code, type, reconcile, non-trade, active, parent, depreciation model, account tag xmlids. |
| `data/template/account.tax-la.csv` | 19 taxes, 72 repartition lines | `LA_TAXES`, `LA_TAG_NAMES` | **Ported as data**: amounts as exact decimal text, amount/type/use, sequence, active, exigibility, group, children, fiscal positions, originals and repartition lines (tags, accounts, factors). |
| `data/template/account.tax.group-la.csv` | 5 rows | `LA_TAX_GROUPS` | **Ported as data**. |
| `data/template/account.fiscal.position-la.csv` | 3 rows | `LA_FISCAL_POSITIONS` | **Ported as data**. |
| `data/template/account.depreciation.model-la.csv` | 6 rows | `LA_DEPRECIATION_MODELS` | **Ported as data**. |
| `data/account_tax_report_data.xml` | 1 report, 4 columns, 26 lines, 49 expressions | `LA_TAX_REPORT` | **Ported as structure**: names en/lo, hierarchy, parent links, verbatim formulas, subformulas, date scopes, carryover target and what each formula references. |
| Chart-template loading (`_load`, `_get_accounts_data_values`, code padding) | `account/models/chart_template.py:548-553` and following | - | **Out of scope**: ORM writes, code normalization, journal creation. |
| `demo/demo_company.xml`, `i18n/` | - | - | **Out of scope**: demo data and translations. |
| Report engine evaluation, PDF/XLSX export, UI | `account/models/account_report.py` | - | **Out of scope / not built**: no consumer of `LA_TAX_REPORT` exists yet. |

## Chart and tax definitions

`lib/bundle.json` is generated once from the pinned sources
(odoo-old `67611077d3ee`) and typed by `lib/bundle.ts`. Row counts are
exported as `LA_COUNTS` and pinned literally in
`tests/bundle.test.ts` and `tests/taxes.test.ts`:

| Rows | Count |
| --- | --- |
| Accounts | 543 |
| Tax groups | 5 |
| Fiscal positions | 3 |
| Depreciation models | 6 |
| Taxes | 19 (17 percent, 2 group) |
| Tax repartition lines | 72 |
| Distinct repartition tag names | 9 |
| Group child-tax links | 4 |
| Tax fiscal-position links | 14 |

The two group taxes (`10% IMP`, `10% IMP ND`) carry two child taxes each and
no repartition lines of their own; the non-resident taxes have six
repartition lines (two with a `-100` factor) and are cash-basis with the
`168` transition account. `l10n_la_tax_import_vat_10_not_deductible` is the
one inactive tax. The two 0% sale taxes name their 10% originals in
`original_tax_ids`; no other tax does.

Descriptions of accounts are not carried in the bundle: they are display
text, not a decision. Tax descriptions and invoice labels are carried because
they are part of the tax definition.

## VAT return structure (Form 01/ອມພ)

`lib/report-bundle.json` is generated from `data/account_tax_report_data.xml`
and typed by `lib/report.ts`:

- 1 `account.report`: name en/lo, country `base.la`, root report
  `account.generic_tax_report`, `filter_multi_company=tax_units`,
  `allow_foreign_vat`, `only_tax_exigible`,
  `default_opening_date_filter=previous_return_period`.
- 4 columns: `cell_base`, `base`, `cell_tax`, `tax`.
- 26 lines: 4 sections (A-D, no code) and 22 numbered form lines, including
  the nested `LA_14A`/`LA_14B` under `LA_14`.
- 49 expressions. `sequence` reproduces Odoo's XML-loader `auto_sequence`
  counter (report 10, columns 20-50, lines 60-310), and `foldability`
  reproduces `_compute_foldability` for this data.

The 15 distinct tax tag names the formulas read split into the 9 tags that
exist in the tax bundle and 6 report-only names (manual form grids:
`ດັດແກ້ ...`, `ອມພ ຂໍຄືນ`, `ອມພ ຫັກບໍ່ໝົດ 3 ເດືອນ`,
`ປັບໃໝ ແຈ້ງຊັກຊ້າ`). `tests/report.test.ts` pins that split; a report-only
tag resolves to no tag record in Odoo, so its amount is zero until a user
tags a journal item.

Unknown or not claimed:

- Odoo fields the XML does not set (active, availability, figure types of the
  amount columns, ...) keep their Odoo defaults; `null` records "not set by
  the XML", not a computed default.
- Report engine evaluation, carryover storage, exports and the UI are not
  built; the formulas are carried verbatim, not executed.

## Evidence

`odoo-old/addons/l10n_la/` at commit `67611077d3ee`: `__manifest__.py`,
`models/template_la.py`, `data/template/*.csv`,
`data/account_tax_report_data.xml`, `demo/demo_company.xml`. Rewrite
evidence: `packages/addon-l10n-la/lib/*`, `tests/bundle.test.ts`,
`tests/taxes.test.ts`, `tests/report.test.ts`,
`tests/template-defaults.test.ts`.
