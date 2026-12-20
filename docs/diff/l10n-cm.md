# Cameroon localization behavior

`packages/addon-l10n-cm` ports the pure, DB-free part of Odoo 20's
`l10n_cm` addon. The public entry point is `packages/addon-l10n-cm/index.ts`;
the chart bundles, chart-template defaults and VAT report structure live under
`lib/` and stay private. The addon defines no loader of its own, so this slice
is data, not a loader: no database rows are written, and the ORM loading,
views, reports, demo data and translations are left to this ledger.

Reference: `odoo-old/addons/l10n_cm` at the pinned Odoo 20 commit
67611077d3ee. `l10n_cm` depends on `l10n_syscohada` and `account`; both are
outside this port except where the ledger names their semantics.

## Chart template defaults

`cmChartTemplateDefaults(code)` returns the defaults of the `cm` (companies,
SYSCOHADA) or `cm_syscebnl` (associations, SYSCEBNL) template. Values are
camelCase field names mapped to a typed value: a literal, translated text, or a
reference to a template xmlid (never a database id). Only what `l10n_cm`
itself contributes is represented: both `res.company` methods start from
`super()._get_syscohada_res_company()` and both account methods parse the
parent chart's CSV first.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_cm_template_data` | `models/template_cm.py:8-14` | `cmChartTemplateDefaults('cm')` | **Ported**: name, parent `syscohada`, `code_digits` 6. |
| `_get_cm_res_company` | `models/template_cm.py:16-27` | `cmChartTemplateDefaults('cm').company` | **Ported** as data: fiscal country `base.cm`, sale tax `tva_sale_19_25`, purchase tax `tva_purchase_good_19_25` and stock valuation account `pcg_382`. The inherited SYSCOHADA company values are **Out of scope** (the parent chart is not ported). |
| `_get_cm_account_account` | `models/template_cm.py:29-36` | `cmChartTemplateDefaults('cm').accounts.pcg_382` | **Ported** as data: the `pcg_382` row gets stock expense `pcg_6021` and stock variation `pcg_6032`. Parsing the SYSCOHADA account CSV is **Out of scope**. |
| `_get_cm_syscebnl_template_data` | `models/template_cm_syscebnl.py:8-14` | `cmChartTemplateDefaults('cm_syscebnl')` | **Ported**: name, parent `syscebnl`, `code_digits` 6. |
| `_get_cm_syscebnl_res_company` | `models/template_cm_syscebnl.py:16-26` | `cmChartTemplateDefaults('cm_syscebnl').company` | **Ported** as data: fiscal country `base.cm`, sale tax `syscebnl_tva_sale_19_25` and purchase tax `syscebnl_tva_purchase_good_19_25`. |
| `_get_cm_syscebnl_account_account` | `models/template_cm_syscebnl.py:28-30` | `cmChartTemplateDefaults('cm_syscebnl').accounts` | **Ported** as "no override": the method only parses the parent CSV, so the mapping is empty. |

Tax references are checked fail-closed against the chart's own bundle: an
inconsistent bundle throws `CmDataError` with code
`unknown_template_default_target`. Account references are checked only when
the caller supplies the parent chart's account xmlids, because
`l10n_syscohada` is not part of this port. The French template names are
carried from `i18n/fr.po:63-70` (`SYSCOHADA pour Sociétés`,
`SYSCEBNL pour Associations`).

## Chart and tax data

`CM_CHART_BUNDLES` carries the three template CSVs of each chart;
`cmChartBundle(code)` returns one, and `cmBundleCounts(code)` the census the
tests pin.

| Odoo 20 data | Source | Rewrite representation | Status |
| --- | --- | --- | --- |
| `account.tax.group` rows | `data/template/account.tax.group-{cm,cm_syscebnl}.csv` | `CmTaxGroupBundleRow` | **Ported**: 2 groups per chart (VAT 0% and VAT 19.25%) with en/fr names. The CSV declares no country, so no country is claimed from the groups. |
| `account.tax` rows | `data/template/account.tax-{cm,cm_syscebnl}.csv` | `CmTaxBundleRow` | **Ported**: 7 taxes and 28 repartition lines per chart. Odoo's defaults for empty columns are applied: `amount_type` `percent`, `amount` `0.0`, `factor_percent` `100`, `active` True. |
| `account.fiscal.position` rows | `data/template/account.fiscal.position-{cm,cm_syscebnl}.csv` | `CmFiscalPositionBundleRow` | **Ported**: National (sequence 1, country `base.cm`) and International (sequence 3, no country), both auto-apply with `vat_required` false. |
| `repartition_line_ids/tag_ids` | tax CSV | `CmRepartitionBundleRow.tagNames` | **Ported** as names: 6 distinct tags per chart. The `account.account.tag` records are not defined in the pinned `l10n_cm` source, so creating them is a **Gap** (an external prerequisite). |
| `repartition_line_ids/account_id` | tax CSV | `CmRepartitionBundleRow.accountXmlid` | **Ported** as account xmlids: `pcg_4431`/`pcg_4452` for `cm`, `syscebnl_443`/`syscebnl_445` for `cm_syscebnl`. They belong to the parent chart, which is not ported, so resolving them is a **Gap** here. |
| `fiscal_position_ids`, `original_tax_ids` | tax CSV | `fiscalPositionXmlids`, `originalTaxXmlids` | **Ported** as xmlids: 7 position links and 3 original-tax links per chart. The `account_tax_alternatives` rows Odoo creates from them are database loading, **Out of scope**. |
| ORM loading of all of the above | `account.chart.template` | none | **Out of scope** in this slice. |

The census per chart is 2 tax groups, 2 fiscal positions, 7 taxes, 28
repartition lines, 6 tag names, 7 fiscal-position links and 3 original-tax
links.

## VAT report structure

`CM_TAX_REPORT` carries the structure of `data/account_tax_report_data.xml`
(388 lines), typed by `CmTaxReport` in `lib/report.ts`.

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 1 | Header (name en/fr, country `base.cm`, root report `account.generic_tax_report`, `allow_foreign_vat`, `availability_condition`, sequence) |
| `account.report.column` | 2 | `columns` (name en/fr, expression label, figure type `monetary`, sequence) |
| `account.report.line` | 28 | `lines` (code, name en/fr, hierarchy level, parent, sequence, foldability) |
| `account.report.expression` | 30 | `expressions` per line (label, engine, verbatim formula, subformula, date scope, carryover target, references) |

The XML sets no sequence: `sequence` reproduces the XML loader's
`auto_sequence` counter, shared by the records nested in the one top-level
`<record>` and advanced only for models with a sequence field
(`odoo/tools/convert.py:628, :661-665`). The report is 10, the columns 20-30
and the lines 40-310 in depth-first document order. Hierarchy levels are 4 top
lines at 0 (explicit) and 24 children at 3
(`_compute_hierarchy_level`, `account_report.py:468-475`). Foldability is 12
`always_unfolded`, 16 `never_unfolded` and 0 `foldable`
(`_compute_foldability`, `account_report.py:490-502`): the four parent lines
and the tax-tag-only lines unfold, every line with an aggregation or external
expression does not. The engines are 10 `tax_tags`, 12 `aggregation` and 8
`external`.

Each expression records what its formula reads: 10 tax tag names and 23
report line codes. Six of the tag names are the `cm` bundle tags and four are
report-only (`CM_12_base`, `CM_12_tax`, `CM_20`, `CM_21`); every
aggregation target resolves to a line code (`cmReportUnresolvedLineCodes` is
empty). No `account_codes` expression exists.

| Area | Status |
| --- | --- |
| XML structure and formulas | **Ported**, counts pinned by `tests/report.test.ts` |
| Database rows | **Out of scope** in this slice; no loader |
| Report engine (formula evaluation, rendering) | **Unknown / not built**: no engine consumes the structure |
| PDF/XLSX export and UI | **Not built** |

`root_report_id ref account.generic_tax_report` is kept as an xmlid;
`country_id ref base.cm` is the Cameroon country.

## Not ported

- Tax id / fiscal code validation: `l10n_cm` defines no validator. Odoo's base
  partner delegates to `stdnum` when a country module exists; that generic
  behavior is not Cameroon-specific and is **not ported** here.
- Partner/company country helpers, export decisions, domain or context
  builders: `l10n_cm` has no such code, so there is nothing to port. Its only
  Python is the two chart-template classes.
- Views, demo data and translations: **Out of scope** (the inline `@fr` CSV and
  XML values and the `fr.po` template names are carried in the data).

## Evidence

- `odoo-old/addons/l10n_cm/__manifest__.py`,
  `models/template_cm.py`, `models/template_cm_syscebnl.py`
- `odoo-old/addons/l10n_cm/data/template/` (six CSVs),
  `data/account_tax_report_data.xml`, `i18n/fr.po`
- `packages/addon-l10n-cm/tests/` (bundle, template defaults and report
  tests), `lib/bundle.json` and `lib/report-bundle.json`
- Odoo semantics cited in code: `odoo/tools/convert.py` (`auto_sequence`),
  `addons/account/models/account_report.py` (`_compute_hierarchy_level`,
  `_compute_foldability`, aggregation terms),
  `addons/account/models/account_account_tag.py` (tax tag formula)
