# Ethiopia localization behavior

`packages/addon-l10n-et` ports the pure, DB-free part of Odoo 20's
`l10n_et` addon. The public entry point is `packages/addon-l10n-et/index.ts`;
the bundle, chart-template defaults and report structure live under `lib/`
and stay private. The addon has no Python model of its own beyond the chart
template extension, so this slice is data and template defaults, not a
loader: no database rows are written, and the ORM loading, views, reports,
demo data and translations are left to this ledger.

Reference: `odoo-old/addons/l10n_et` at the pinned Odoo 20 commit
67611077d3ee. `l10n_et` depends on `account` and auto-installs with it.

## Chart template defaults

`etChartTemplateDefaults()` returns the `et` template. Values are Odoo field
names mapped to a typed value: a literal or a reference to a template xmlid
(never a database id).

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_et_template_data` | `models/template_et.py:9-13` | `etChartTemplateDefaults().codeDigits` | **Ported**: 6 code digits. |
| `_get_et_res_company` | `models/template_et.py:15-35` | `etChartTemplateDefaults().company` | **Ported** as data: fiscal country `base.et`; bank/cash prefix `211`; transfer prefix `212`; PoS receivable `l10n_et2215`; currency-exchange gain/loss `l10n_et6435`/`l10n_et6436`; early-payment discount loss/gain `l10n_et626001`/`l10n_et120001`; sale/purchase tax `id_tax03`/`id_tax08`; expense `l10n_et2301`; income `l10n_et1100`; receivable `l10n_et2211`; payable `l10n_et3002`. |

The defaults are validated fail-closed against the bundle: a reference with
no bundle evidence throws `EtDataError` with code
`unknown_template_default_target` instead of returning a dangling default.
`base.et` has no bundle row of its own; the tax groups' `country_id` is the
country evidence.

## Chart and tax data

`ET_ACCOUNTS`, `ET_TAX_GROUPS` and `ET_TAXES` carry the three CSVs of the
`et` chart, including every repartition line.

| Odoo 20 data | Source | Rewrite representation | Status |
| --- | --- | --- | --- |
| `account.account` rows | `data/template/account.account-et.csv` | `EtAccountBundleRow` (`ET_ACCOUNTS`) | **Ported**: 100 accounts. The CSV id and code are kept verbatim even where they differ (`l10n_et2274`/2254, `l10n_et4001`/4010, `l10n_et4004`/4020, `l10n_et6435`/1200, `l10n_et6436`/6260). Empty `reconcile` is Odoo's Boolean default False and is recorded as `false`; 10 accounts are reconcilable. |
| `account.tax.group` rows | `data/template/account.tax.group-et.csv` | `EtTaxGroupBundleRow` (`ET_TAX_GROUPS`) | **Ported**: 5 groups (VAT 0%, VAT 15%, withholding 2%, 15%, 35%), each with `country_id` `base.et`. |
| `account.tax` rows | `data/template/account.tax-et.csv` | `EtTaxBundleRow` (`ET_TAXES`) | **Ported**: 13 taxes and 52 repartition lines (4 per tax). Amounts are the exact CSV text (`15.0`, `0.0`, `-2.0`, `-35.0`, `-15.0`); `amount_type` is `percent` everywhere. The three price-excluded withholding VAT taxes keep `tax_excluded`. |
| `repartition_line_ids/tag_ids` | tax CSV | `EtRepartitionBundleRow.tagNames`, `ET_TAG_NAMES` | **Ported** as names: 20 distinct tags. The `account.account.tag` records are not defined in the pinned `l10n_et` source, so creating them is a **Gap** (Odoo's `_deref_account_tags` requires them). |
| `repartition_line_ids/account_id` | tax CSV | `EtRepartitionBundleRow.accountXmlid` | **Ported** as xmlids (`l10n_et3007`, `l10n_et3006`, `l10n_et2212`, `l10n_et2213`). |
| `fiscal_position_ids`, `original_tax_ids` | tax CSV | `fiscalPositionXmlids`, `originalTaxXmlids` | **Ported** as empty lists: the ET CSVs set neither column and `l10n_et` defines no fiscal position. |
| ORM loading of all of the above | `account.chart.template` | none | **Out of scope** in this slice. |

`etBundleCounts()` returns the census (100 accounts, 5 tax groups, 13 taxes,
52 repartition lines, 20 tag names) and the tests pin it.

## Tax Report structure

`ET_TAX_REPORT` carries the structure of
`data/account_tax_report_data.xml`: the `account.report` (`tax_report`,
Tax Report), its single Balance column and its 29 lines.

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 1 | Header (name, `country_id` `base.et`, `root_report_id` `account.generic_tax_report`, `allow_foreign_vat`, `availability_condition` country) |
| `account.report.column` | 1 | `columns` (name Balance, expression label `balance`, Odoo's default monetary figure type) |
| `account.report.line` | 29 | `lines` (code or null, name, hierarchy level, parent, sequence, foldability, aggregation shortcut) |
| `account.report.expression` | 20 explicit + 9 shortcut | `expressions` per line (label, engine, verbatim formula, subformula, date scope, carryover target, sequence, references) |

The nine `aggregation_formula` shortcuts are inverse fields
(`account_report.py:458`, `:581-582`): Odoo creates an
`account.report.expression` with label `balance`, engine `aggregation` and
the formula text (`:593-620`). They have no XML id and the Integer sequence
default 0, so the bundle records `xmlid: null` and `sequence: 0`. The engines
are 20 `tax_tags` and 9 `aggregation` expressions.

The XML sets no sequence: the recorded values are Odoo's XML loader
`auto_sequence` counter (report 10, column 20, records 30-510 in depth-first
document order; `convert.py:620-630`, `:660-666`). Hierarchy levels follow
`_compute_hierarchy_level` (`account_report.py:468-475`): the seven
top-level lines keep the XML's 0, their children are 3 and the two
grandchildren are 5. Foldability is `_compute_foldability`
(`account_report.py:489-502`) with no groupby set: all 29 lines are
`always_unfolded`.

Each expression records its verbatim formula plus what it reads: the 20 tax
tag names for the `tax_tags` expressions (exactly the tags the tax bundle
posts to) and the report line codes for the `aggregation` expressions. No
`account_codes` expression exists.

| Area | Status |
| --- | --- |
| XML structure and formulas | **Ported**, counts pinned by `tests/report.test.ts` |
| Database rows | **Out of scope** in this slice; no loader |
| Report engine (formula evaluation, rendering) | **Unknown / not built**: no engine consumes the structure |
| PDF/XLSX export and UI | **Not built** |

## Not present in l10n_et

The addon defines no TIN validation, partner/company country helper, export
decision or domain/context builder: `models/` contains only
`template_et.py` (`models/__init__.py` imports just it), so those candidates
are **Out of scope** by absence, not a Gap. The demo company XML
(`demo/demo_company.xml`), the Amharic translation (`i18n/am.po`) and the
manifest (`__manifest__.py`) are data loading, i18n and packaging,
**Out of scope** in this slice.

## Evidence

- `odoo-old/addons/l10n_et/models/template_et.py`, `__manifest__.py`,
  `__init__.py`
- `odoo-old/addons/l10n_et/data/template/` (three CSVs) and
  `data/account_tax_report_data.xml`
- `packages/addon-l10n-et/tests/` (bundle, template defaults and report
  tests), `lib/bundle.json` and `lib/report-bundle.json`
- Odoo semantics cited in code: `addons/account/models/chart_template.py`
  (`_parse_csv`, `_deref_account_tags`), `odoo/tools/convert.py`
  (`auto_sequence`), `addons/account/models/account_report.py`
  (`_compute_hierarchy_level`, `_compute_foldability`, aggregation shortcut,
  aggregation terms), `addons/account/models/account_account_tag.py`
  (`_get_tax_tags_domain`)
