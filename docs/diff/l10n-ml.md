# Mali localization behavior

`packages/addon-l10n-ml` ports the pure, database-free part of Odoo 20's
`l10n_ml` addon. The public entry point is
`packages/addon-l10n-ml/index.ts`; everything under `lib/` stays private.
The addon has no model logic of its own beyond chart-template defaults: it
extends `account.chart.template` for two charts (`ml`, `ml_syscebnl`), ships
tax/tax-group/fiscal-position CSV data and one VAT report XML. This package
models that data and the values Odoo derives from it; it has no loader, so no
database behavior is claimed.

## Chart template defaults

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's behavior by
`tests/template-defaults.test.ts`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_ml_template_data` | `l10n_ml/models/template_ml.py:8-14` | `ML_CHART_TEMPLATE_DATA.ml`, through `mlChartTemplateDefaults('ml')` | **Ported, verified**: name, parent `syscohada`, `code_digits` 6. The `_()` call becomes translated text with the addon's fr.po value (`SYSCOHADA pour Sociétés`); no translation mechanism is modelled. |
| `_get_ml_res_company` | `l10n_ml/models/template_ml.py:16-26` | `mlResCompanyDefaults('ml', parentValues)` | **Ported, verified** for the merge semantics and the three values (fiscal country `base.ml`, sale tax `tva_sale_18`, purchase tax `tva_purchase_18`). The parent SYSCOHADA company values come from `l10n_syscohada`, which is not ported here, so only the `update()` step is claimed; the Odoo dict keyed by company id collapses to the loaded company because there is no database. |
| `_get_ml_account_account` | `l10n_ml/models/template_ml.py:28-30` | none | **Out of scope**: `_parse_csv('ml', 'account.account', module='l10n_syscohada')` loads account records defined by another addon. The account chart is l10n_syscohada data; this package only keeps the account xmlids that tax repartition lines point at. |
| `_get_ml_syscebnl_template_data` | `l10n_ml/models/template_ml_syscebnl.py:8-14` | `ML_CHART_TEMPLATE_DATA.ml_syscebnl`, through `mlChartTemplateDefaults('ml_syscebnl')` | **Ported, verified**: name, parent `syscebnl`, `code_digits` 6 (`SYSCEBNL pour Associations`). |
| `_get_ml_syscebnl_res_company` | `l10n_ml/models/template_ml_syscebnl.py:16-26` | `mlResCompanyDefaults('ml_syscebnl', parentValues)` | **Ported, verified** for the merge and the three values (`base.ml`, `syscebnl_tva_sale_18`, `syscebnl_tva_purchase_18`); same parent-chart limit as `ml`. |
| `_get_ml_syscebnl_account_account` | `l10n_ml/models/template_ml_syscebnl.py:28-30` | none | **Out of scope**, same reason, with the `ml_syscebnl` account CSV. |

The template defaults fail closed: a tax or country target that the bundle
does not contain raises `MlBundleError` with
`unknown_template_default_target` instead of returning a dangling xmlid.

## Tax, tax-group and fiscal-position definitions

| Odoo data | Source | Rewrite representation | Status |
| --- | --- | --- | --- |
| `account.tax.group` | `data/template/account.tax.group-ml.csv`, `-ml_syscebnl.csv` | `ML_TAX_GROUPS`, `ML_SYSCEBNL_TAX_GROUPS` | **Ported** (3 + 3 rows, en/fr names) |
| `account.fiscal.position` | `data/template/account.fiscal.position-ml.csv`, `-ml_syscebnl.csv` | `ML_FISCAL_POSITIONS`, `ML_SYSCEBNL_FISCAL_POSITIONS` | **Ported** (2 + 2 rows: National on `base.ml`, International without country) |
| `account.tax` and its repartition lines | `data/template/account.tax-ml.csv`, `-ml_syscebnl.csv` | `ML_TAXES`, `ML_SYSCEBNL_TAXES` | **Ported as data**: 11 taxes and 52 repartition lines per chart |

What the tax rows keep: the exact CSV decimal text of `amount`, the raw
`amount_type` (an empty cell means Odoo's `percent` default), `type_tax_use`,
the tax group, the fiscal positions, the taxes an export/import tax replaces,
and per repartition line the type, document type, account xmlid, tag names and
`factor_percent` (Odoo's 100 default). `tag_ids` cells are split on `||`
(the tax-CSV convention for several tags, also used by Odoo's
`upgrade_code/18.5-00-no-tax-tag-invert.py`), so
`base_18_rc||purc_base` becomes two names.

The two charts are identical row for row: the only differences in the CSVs
are the `syscebnl_` id prefix and the repartition accounts (`pcg_4431` /
`pcg_4452` versus `syscebnl_443` / `syscebnl_445`). `verifyMlChartBundle`
checks unique xmlids and resolvable group, fiscal-position and original-tax
references at load.

Out of scope for this section: the ORM import that turns CSV cells into
records (`ir.fields.converter` / `BaseModel.load`), translation storage,
`account.account` records, account tags as records (country and
applicability), tax computation, and every database row.

## VAT report structure

`ML_VAT_REPORT` in `lib/report.ts` is the built structure of
`data/account_tax_report_data.xml` (351 lines), from the transcription in
`lib/report-data.ts`, `lib/report-lines-sales.ts` and
`lib/report-lines-payable.ts`.

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 1 | report header (name en/fr, country ref, root report ref, foreign VAT, availability) |
| `account.report.column` | 2 | `columns` (name en/fr, expression label, monetary figure type) |
| `account.report.line` | 20 | `lines` (code, name en/fr, parent, hierarchy level, sequence, foldability) |
| `account.report.expression` | 34 | `expressions` per line (label, engine, verbatim formula, subformula, date scope, carryover target, references) |

The XML sets no sequence: the recorded values reproduce the XML loader's
`auto_sequence` counter in document order (report 10, columns 20-30, lines
40-230). `hierarchyLevel` reproduces `_compute_hierarchy_level`
(account_report.py:468-475: root 1, then +3 below a level-0 parent and +2
otherwise, so 1/3/5 here) and `foldability` reproduces `_compute_foldability`
(account_report.py:490-502) with no groupby in this report: 8 lines
`always_unfolded` (3 parents plus 5 tag-only leaves) and 12
`never_unfolded` (aggregation/external leaves).

Each expression records what its formula reads, following the engine code:
for `tax_tags` the tag named by `formula.lstrip('-')`
(account_account_tag.py:87-95), for `aggregation` the line codes of the
terms after Odoo's whitespace/parenthesis strip and `[-+/*]` split
(account_report.py:981-985), none for `external`. The 14 tax tags read are
exactly the 14 tag names of the tax bundle; all 15 aggregation expressions
read report line codes, including the two self references used by the carryover
(`ML_CREDIT_REPORTED._applied_carryover_tax`,
`ML_CREDIT_REPROT_DEDU.tax`).

### Status

| Area | Status |
| --- | --- |
| XML structure, names, formulas, defaults | **Ported**, pinned by `tests/report.test.ts` |
| Sequence, hierarchy level, foldability, formula references | **Ported**, recomputed by `buildMlVatReport` and pinned |
| Database rows | **Out of scope**: no loader is built, so no row parity is claimed |
| Report engine (formula evaluation, carryover, rendering) | **Unknown / not built**: no engine consumes the structure |
| PDF/XLSX export and UI | **Not built** |
| Odoo fields not set by the XML | **Unknown**: left at the model default; `figure_type` monetary is the only default recorded |

Also not ported: the manifest, demo company data, i18n machinery and the
report's views (the addon ships none beyond the XML data).

Evidence: `odoo-old/addons/l10n_ml/` (models, data/template CSVs,
data/account_tax_report_data.xml, i18n/fr.po), the Odoo `account` model code
cited above, and the tests under `packages/addon-l10n-ml/tests/`.
