# Benin localization behavior

`packages/addon-l10n-bj` ports the pure, DB-free part of Odoo 20's
`l10n_bj` addon. The public entry point is `packages/addon-l10n-bj/index.ts`;
the bundle, chart-template defaults and report structure live under `lib/`
and stay private. The addon has no Python model of its own beyond the chart
template extensions, so this slice is data and template defaults, not a
loader: no database rows are written, and the ORM loading, views, reports,
demo data and translations are left to this ledger.

Reference: `odoo-old/addons/l10n_bj` at the pinned Odoo 20 commit
67611077d3ee. `l10n_bj` depends on `l10n_syscohada` and `account`; the
parent chart is not part of this port.

## Chart template defaults

`bjChartTemplateDefaults()` returns the two templates keyed by chart code.
Values are Odoo field names mapped to a typed value: a literal, translated
text, or a reference to a template xmlid (never a database id).

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_bj_template_data` | `models/template_bj.py:8-14` | `bjChartTemplateDefaults().bj` (`name`, `parent`, `codeDigits`) | **Ported**: name `SYSCOHADA for Companies` (fr `SYSCOHADA pour Sociétés` from `i18n/fr.po`), parent `syscohada`, 6 code digits. |
| `_get_bj_res_company` | `models/template_bj.py:16-26` | `bjChartTemplateDefaults().bj.company` | **Ported** as data: fiscal country `base.bj`, sale tax `tva_sale_18`, purchase tax `tva_purchase_18`. The `super()._get_syscohada_res_company()` values are a **Gap**: `l10n_syscohada` is not ported here. |
| `_get_bj_account_account` | `models/template_bj.py:28-30` | none | **Out of scope**: parses the `account.account` CSV owned by `l10n_syscohada`, not by this addon. |
| `_get_bj_syscebnl_template_data` | `models/template_bj_syscebnl.py:8-14` | `bjChartTemplateDefaults().bj_syscebnl` | **Ported**: `SYSCEBNL for Associations` (fr `SYSCEBNL pour Associations`), parent `syscebnl`, 6 code digits. |
| `_get_bj_syscebnl_res_company` | `models/template_bj_syscebnl.py:16-26` | `bjChartTemplateDefaults().bj_syscebnl.company` | **Ported** as data: `base.bj`, `syscebnl_tva_sale_18`, `syscebnl_tva_purchase_18`; the parent SYSCEBNL defaults are a **Gap** for the same reason. |
| `_get_bj_syscebnl_account_account` | `models/template_bj_syscebnl.py:28-30` | none | **Out of scope**: parent-chart account CSV. |

The template data's `parent` is the chart code the loader extends; the
defaults are validated fail-closed against the bundle, so a tax or country
reference with no bundle evidence throws `BjDataError` with code
`unknown_template_default_target` instead of returning a dangling default.

## Tax template data

`BJ_CHARTS` carries the two charts (`bj` for SYSCOHADA companies,
`bj_syscebnl` for SYSCEBNL associations) with their tax groups, fiscal
positions and taxes, including every repartition line.

| Odoo 20 data | Source | Rewrite representation | Status |
| --- | --- | --- | --- |
| `account.tax.group` rows | `data/template/account.tax.group-bj.csv`, `-bj_syscebnl.csv` | `BjTaxGroupBundleRow` (`taxGroups`) | **Ported**: 2 groups per chart (VAT 0% and 18%, with French names). The CSV has no country column; the applied country is the chart template's, `BJ` (`base.bj`), because the group country defaults to the company fiscal country (`account_tax.py:49-51`). |
| `account.tax` rows | `data/template/account.tax-bj.csv`, `-bj_syscebnl.csv` | `BjTaxBundleRow` (`taxes`) | **Ported**: 10 taxes per chart (5 at 18%, 5 at 0%), 42 repartition lines per chart. Odoo's defaults for empty columns are applied: `amount_type` `percent`, `amount` `0.0`, `type_tax_use` `sale` and `factor_percent` `100`. |
| `account.fiscal.position` rows | `data/template/account.fiscal.position-bj.csv`, `-bj_syscebnl.csv` | `BjFiscalPositionBundleRow` (`fiscalPositions`) | **Ported**: National (sequence 1, country `base.bj`) and International (sequence 3, no country), both auto-apply. |
| `repartition_line_ids/tag_ids` | tax CSVs | `BjRepartitionBundleRow.tagNames`, `BJ_TAG_NAMES` | **Ported** as names: 8 distinct tags (`BJ_1`-`BJ_5`, `BJ_8`, `BJ_9`, `BJ_13`). The `account.account.tag` records themselves are not defined anywhere in the pinned `l10n_bj` source, so creating them is a **Gap** (an external prerequisite, as Odoo's `_deref_account_tags` requires). |
| `repartition_line_ids/account_id` | tax CSVs | `BjRepartitionBundleRow.accountXmlid` | **Ported** as xmlids (`pcg_4431`, `pcg_4451`, `pcg_4452`, `syscebnl_443`, `syscebnl_445`). The accounts belong to the parent chart, so resolving them is **Out of scope**. |
| `fiscal_position_ids`, `original_tax_ids` | tax CSVs | `fiscalPositionXmlids`, `originalTaxXmlids` | **Ported** as xmlids (10 position links and 5 original-tax links per chart). The `account_tax_alternatives` rows Odoo creates from `original_tax_ids` are database loading, **Out of scope**. |
| ORM loading of all of the above | `account.chart.template` | none | **Out of scope** in this slice. |

Per chart the census is 2 tax groups, 2 fiscal positions, 10 taxes, 42
repartition lines, 8 distinct tag names, 10 fiscal-position links and 5
original-tax links; `bjBundleCounts()` returns it and the tests pin it.
The self-delivery tax (`tva_sale_self_18`) is `type_tax_use` `none`, keeps
six repartition lines and `factor_percent` `-100` on its second tax line.
The 0% export tax maps its original sale taxes and the International
position, and the 0% import tax maps the purchase taxes; the export-of-
non-taxable tax carries the CSV's literal invoice label `"False"` (a Char
field, so Odoo stores the string).

## VAT report structure

`BJ_TAX_REPORT` carries the structure of
`data/account_tax_report_data.xml`: the `account.report`
(`account_tax_report_bj`, VAT Report / Déclaration TVA), its single column
and its 19 lines with 18 expressions.

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 1 | Header (name en/fr, `country_id` `base.bj`, `root_report_id` `account.generic_tax_report`, `allow_foreign_vat`, `availability_condition`) |
| `account.report.column` | 1 | `columns` (name en/fr, expression label `balance`, figure type) |
| `account.report.line` | 19 | `lines` (code, name en/fr, hierarchy level, parent, sequence, foldability) |
| `account.report.expression` | 18 | `expressions` per line (label, engine, verbatim formula, subformula, date scope, carryover target, references) |

The engines are 8 `tax_tags`, 7 `aggregation` and 3 `external`
expressions. The XML sets no sequence: the recorded values are Odoo's XML
loader `auto_sequence` counter (report 10, column 20, lines 30-210 in
depth-first order). Foldability is Odoo's `_compute_foldability` result for
this data (11 `always_unfolded`, 8 `never_unfolded`). Each expression
records its verbatim formula plus what it reads: the 8 tax tag names for the
`tax_tags` expressions (exactly the tags the tax bundle posts to) and 14
report line codes for the `aggregation` expressions. No `account_codes`
expression exists. The `fr_FR` names are the XML's declared `name@fr`
translations; Odoo's XML loader skips `field@lang` (`convert.py:415-416`)
and the translation import applies them.

| Area | Status |
| --- | --- |
| XML structure and formulas | **Ported**, counts pinned by `tests/report.test.ts` |
| Database rows | **Out of scope** in this slice; no loader |
| Report engine (formula evaluation, rendering) | **Unknown / not built**: no engine consumes the structure |
| PDF/XLSX export and UI | **Not built** |

`root_report_id ref account.generic_tax_report` is kept as an xmlid;
`country_id ref base.bj` is the BJ country. The XML creates no tax tags, so
the `tax_tags` formulas cannot resolve unless another module provides them.

## Evidence

- `odoo-old/addons/l10n_bj/models/template_bj.py`,
  `template_bj_syscebnl.py`, `__manifest__.py`, `i18n/fr.po`
- `odoo-old/addons/l10n_bj/data/template/` (six CSVs) and
  `data/account_tax_report_data.xml`
- `packages/addon-l10n-bj/tests/` (bundle, template defaults and report
  tests), `lib/bundle.json` and `lib/report-bundle.json`
- Odoo semantics cited in code: `addons/account/models/chart_template.py`
  (`_parse_csv`, `_deref_account_tags`), `odoo/tools/convert.py`
  (`auto_sequence`), `addons/account/models/account_report.py`
  (`_compute_foldability`, aggregation terms),
  `addons/account/models/account_account_tag.py` (`_get_tax_tags_domain`)
