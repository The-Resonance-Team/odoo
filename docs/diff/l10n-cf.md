# Central African Republic localization behavior

`packages/addon-l10n-cf` ports the pure, DB-free part of Odoo 20's
`l10n_cf` addon. The public entry point is `packages/addon-l10n-cf/index.ts`;
the chart bundles, chart-template defaults and VAT report structure live under
`lib/` and stay private. The addon defines no loader of its own, so this slice
is data, not a loader: no database rows are written, and the ORM loading,
views, reports, demo data and translations are left to this ledger.

Reference: `odoo-old/addons/l10n_cf` at the pinned Odoo 20 commit
67611077d3ee. `l10n_cf` depends on `l10n_syscohada` and `account`; the
parent chart is ported as `@odoo/addon-l10n-syscohada`, and this package
imports it through its entry point.

## Chart template defaults

`cfChartTemplateDefaults(code)` returns the defaults of the `cf` (companies,
SYSCOHADA) or `cf_syscebnl` (associations, SYSCEBNL) template. Values are
camelCase field names mapped to a typed value: a literal, translated text, or a
reference to a template xmlid (never a database id).

`company` reproduces the method's return value: the parent chart's mapping
(`super()._get_syscohada_res_company()`) updated with the CF values, so parent
keys keep their position and the three overrides are appended
(Python `dict.update`). `companyOverrides` is only the `.update(...)`
argument. `accounts` is the parent chart's CSV parsed under the CF template
(`_parse_csv('cf', 'account.account', module='l10n_syscohada')`), and
`accountSource` records that delegation.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_cf_template_data` | `models/template_cf.py:8-14` | `cfChartTemplateDefaults('cf')` `.name`, `.parent`, `.codeDigits` | **Ported, verified**: name `SYSCOHADA for Companies` (fr `SYSCOHADA pour Sociétés`), parent `syscohada`, `code_digits` `6`. |
| `_get_cf_res_company` | `models/template_cf.py:16-26` | `cfChartTemplateDefaults('cf')` `.company`, `.companyOverrides` | **Ported, verified**: fiscal country `base.cf`, sale tax `tva_sale_19`, purchase tax `tva_purchase_19`, on top of the 12 SYSCOHADA company values. |
| `_get_cf_account_account` | `models/template_cf.py:28-30` | `.accounts`, `.accountSource` | **Ported, verified**: the SYSCOHADA account rows (1134) under template `cf`; the method adds no account values. |
| `_get_cf_template_data` (syscebnl) | `models/template_cf_syscebnl.py:8-14` | `cfChartTemplateDefaults('cf_syscebnl')` | **Ported, verified**: name `SYSCEBNL for Associations` (fr `SYSCEBNL pour Associations`), parent `syscebnl`, `code_digits` `6`. |
| `_get_cf_syscebnl_res_company` | `models/template_cf_syscebnl.py:16-26` | `.company`, `.companyOverrides` | **Ported, verified**: fiscal country `base.cf`, sale tax `syscebnl_tva_sale_19`, purchase tax `syscebnl_tva_purchase_19`, on top of the 14 SYSCEBNL company values. |
| `_get_cf_syscebnl_account_account` | `models/template_cf_syscebnl.py:28-30` | `.accounts`, `.accountSource` | **Ported, verified**: the SYSCEBNL account rows (453) under template `cf_syscebnl`; no account values added. |

Every reference is checked fail-closed: a tax missing from the chart's own
bundle, a country other than `base.cf`, or an account missing from the parent
chart throws `CfDataError` code `unknown_template_default_target` instead of
returning a dangling default. The French template names come from
`i18n/fr.po:63-64` and `:69-70`.

## Chart and tax data

`CF_CHART_BUNDLES` carries the three template CSVs of each chart;
`cfChartBundle(code)` returns one, and `cfBundleCounts(code)` the census the
tests pin.

| Odoo 20 data | Source | Rewrite representation | Status |
| --- | --- | --- | --- |
| `account.tax.group` rows | `data/template/account.tax.group-{cf,cf_syscebnl}.csv` | `CfTaxGroupBundleRow` | **Ported**: 3 groups per chart (VAT 0%, 5% and 19%) with en/fr names. The CSV declares no country, so no country is claimed from the groups. |
| `account.tax` rows | `data/template/account.tax-{cf,cf_syscebnl}.csv` | `CfTaxBundleRow` | **Ported**: 8 taxes and 32 repartition lines per chart. Odoo's defaults for empty columns are applied: `amount_type` `percent`, `amount` `0.0`, `factor_percent` `100`, `active` True. |
| `account.fiscal.position` rows | `data/template/account.fiscal.position-{cf,cf_syscebnl}.csv` | `CfFiscalPositionBundleRow` | **Ported**: National (sequence 1, country `base.cf`) and International (sequence 3, no country), both auto-apply with `vat_required` false. |
| `repartition_line_ids/tag_ids` | tax CSV | `CfRepartitionBundleRow.tagNames` | **Ported** as names: 10 distinct tags per chart. The `account.account.tag` records are not defined in the pinned `l10n_cf` source, so creating them is a **Gap** (an external prerequisite). |
| `repartition_line_ids/account_id` | tax CSV | `CfRepartitionBundleRow.accountXmlid` | **Ported** as account xmlids: `pcg_4431`/`pcg_4452` for `cf`, `syscebnl_443`/`syscebnl_445` for `cf_syscebnl`. They resolve in the parent chart bundle (`addon-l10n-syscohada`); linking them to company accounts is database loading, **Out of scope**. |
| `fiscal_position_ids`, `original_tax_ids` | tax CSV | `fiscalPositionXmlids`, `originalTaxXmlids` | **Ported** as xmlids: 8 position links and 4 original-tax links per chart. The `account_tax_alternatives` rows Odoo creates from them are database loading, **Out of scope**. |
| ORM loading of all of the above | `account.chart.template` | none | **Out of scope** in this slice. |

The census per chart is 3 tax groups, 2 fiscal positions, 8 taxes, 32
repartition lines, 10 tag names, 8 fiscal-position links and 4 original-tax
links.

## VAT report structure

`CF_TAX_REPORT` carries the structure of `data/account_tax_report_data.xml`
(228 lines), typed by `CfTaxReport` in `lib/report.ts`.

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 1 | Header (name en/fr, country `base.cf`, root report `account.generic_tax_report`, `allow_foreign_vat`, `availability_condition`, sequence) |
| `account.report.column` | 2 | `columns` (name en/fr, expression label, figure type `monetary`, sequence) |
| `account.report.line` | 13 | `lines` (code, name en/fr, hierarchy level, parent, sequence, foldability) |
| `account.report.expression` | 20 | `expressions` per line (label, engine, verbatim formula, subformula, date scope, carryover target, references) |

The XML sets no sequence: `sequence` reproduces the XML loader's
`auto_sequence` counter, shared by the records nested in the one top-level
`<record>` and advanced only for models with a sequence field
(`odoo/tools/convert.py:628, :661-665`). The report is 10, the columns 20-30
and the lines 40-160 in depth-first document order. Hierarchy levels are 3 top
lines at 0 (explicit), 8 children at 3 and 2 grandchildren at 5
(`_compute_hierarchy_level`, `account_report.py:468-475`). Foldability is 11
`always_unfolded` and 2 `never_unfolded` (`_compute_foldability`,
`account_report.py:490-502`): lines with children and tax-tag-only lines
unfold, the two aggregation-only credit/pay lines do not. The engines are 11
`tax_tags` and 9 `aggregation`.

Each expression records what its formula reads: 11 tax tag names and 12
distinct report line codes. `cfReportUnresolvedLineCodes()` is empty, so every
aggregation target resolves to a line code. The report reads `import_tax`,
which no tax repartition line produces (the import tax's tax lines carry no
tag): a source-data gap, not a port gap.

| Area | Status |
| --- | --- |
| XML structure and formulas | **Ported**, counts pinned by `tests/report.test.ts` |
| Database rows | **Out of scope** in this slice; no loader |
| Report engine (formula evaluation, rendering) | **Unknown / not built**: no engine consumes the structure |
| PDF/XLSX export and UI | **Not built** |

`root_report_id ref account.generic_tax_report` is kept as an xmlid;
`country_id ref base.cf` is the Central African Republic country.

## Not ported

- Tax id / fiscal code validation: `l10n_cf` defines no validator. Odoo's base
  partner delegates to `stdnum` when a country module exists; that generic
  behavior is not Central African Republic-specific and is **not ported** here.
- Partner/company country helpers, export decisions, domain or context
  builders: `l10n_cf` has no such code, so there is nothing to port. Its only
  Python is the two chart-template classes.
- Views, demo data and translations: **Out of scope** (the inline `@fr` CSV and
  XML values and the `fr.po` template names are carried in the data).

## Evidence

- `odoo-old/addons/l10n_cf/__manifest__.py`,
  `models/template_cf.py`, `models/template_cf_syscebnl.py`
- `odoo-old/addons/l10n_cf/data/template/` (six CSVs),
  `data/account_tax_report_data.xml`, `i18n/fr.po`, `demo/demo_company.xml`
- `packages/addon-l10n-cf/tests/` (bundle, template defaults and report
  tests), `lib/bundle.json` and `lib/report-bundle.json`
- Odoo semantics cited in code: `odoo/tools/convert.py` (`auto_sequence`),
  `addons/account/models/account_report.py` (`_compute_hierarchy_level`,
  `_compute_foldability`, aggregation terms),
  `addons/account/models/account_account_tag.py` (tax tag formula)
- Checks: `bun check` (no type errors), `bun test` (31 tests, 247
  expectations), `bunx depcruise packages/addon-l10n-cf` (no boundary
  violations).
