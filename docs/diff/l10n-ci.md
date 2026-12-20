# Ivory Coast localization behavior

`packages/addon-l10n-ci` ports the pure, DB-free part of Odoo 20's `l10n_ci`
addon. The public entry point is `packages/addon-l10n-ci/index.ts`; the
bundle, chart-template defaults and report structure live under `lib/` and
stay private. The addon has no Python model of its own beyond the chart
template extensions, so this slice is data and template defaults, not a
loader: no database rows are written, and the ORM loading, views, reports,
demo data and translations are left to this ledger.

Reference: `odoo-old/addons/l10n_ci` at the pinned Odoo 20 commit
67611077d3ee. `l10n_ci` depends on `l10n_syscohada` and `account`; the
parent chart is not part of this port.

## Chart template defaults

`ciChartTemplateDefaults()` returns the two templates keyed by chart code.
Values are Odoo field names mapped to a typed value: a literal, translated
text, or a reference to a template xmlid (never a database id).

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_ci_template_data` | `models/template_ci.py:8-14` | `ciChartTemplateDefaults().ci` (`name`, `parent`, `codeDigits`) | **Ported**: name `SYSCOHADA for Companies` (fr `SYSCOHADA pour Sociétés` from `i18n/fr.po`), parent `syscohada`, 6 code digits. |
| `_get_ci_res_company` | `models/template_ci.py:16-26` | `ciChartTemplateDefaults().ci.company` | **Ported** as data: fiscal country `base.ci`, sale tax `tva_sale_18`, purchase tax `tva_purchase_18`. The `super()._get_syscohada_res_company()` values are a **Gap**: `l10n_syscohada` is not ported here. |
| `_get_ci_account_account` | `models/template_ci.py:28-30` | none | **Out of scope**: parses the `account.account` CSV owned by `l10n_syscohada`, not by this addon. The `ci` CSV does not exist there, so `_parse_csv` resolves the parent `syscohada` one. |
| `_get_ci_syscebnl_template_data` | `models/template_ci_syscebnl.py:8-14` | `ciChartTemplateDefaults().ci_syscebnl` | **Ported**: `SYSCEBNL for Associations` (fr `SYSCEBNL pour Associations`), parent `syscebnl`, 6 code digits. |
| `_get_ci_syscebnl_res_company` | `models/template_ci_syscebnl.py:16-26` | `ciChartTemplateDefaults().ci_syscebnl.company` | **Ported** as data: `base.ci`, `syscebnl_tva_sale_18`, `syscebnl_tva_purchase_18`; the parent defaults are a **Gap** for the same reason. Odoo calls `_get_syscohada_res_company()` in both templates (a quirk: even the SYSCEBNL one); `parent` here is the declared `syscebnl` of the template data. |
| `_get_ci_syscebnl_account_account` | `models/template_ci_syscebnl.py:28-30` | none | **Out of scope**: parent-chart account CSV. |

The template data's `parent` is the chart code the loader extends; the
defaults are validated fail-closed against the bundle, so a tax or country
reference with no bundle evidence throws `CiDataError` with code
`unknown_template_default_target` instead of returning a dangling default.

## Tax template data

`CI_CHARTS` carries the two charts (`ci` for SYSCOHADA companies,
`ci_syscebnl` for SYSCEBNL associations) with their tax groups, fiscal
positions and taxes, including every repartition line.

| Odoo 20 data | Source | Rewrite representation | Status |
| --- | --- | --- | --- |
| `account.tax.group` rows | `data/template/account.tax.group-ci.csv`, `-ci_syscebnl.csv` | `CiTaxGroupBundleRow` (`taxGroups`) | **Ported**: 3 groups per chart (VAT 0%, 9% and 18%, with French names). The CSV has no country column; the applied country is the chart template's, `CI` (`base.ci`), because the group country defaults to the company fiscal country (`account_tax.py:49-51`). |
| `account.tax` rows | `data/template/account.tax-ci.csv`, `-ci_syscebnl.csv` | `CiTaxBundleRow` (`taxes`) | **Ported**: 13 taxes per chart (2 at 18% for sale/purchase, 2 at 9%, 2 imports, 2 self-deliveries, 5 zero-rate), 60 repartition lines per chart. Odoo's defaults for empty columns are applied: `amount_type` `percent`, `amount` `0.0`, `type_tax_use` `sale` and `factor_percent` `100`. |
| `account.fiscal.position` rows | `data/template/account.fiscal.position-ci.csv`, `-ci_syscebnl.csv` | `CiFiscalPositionBundleRow` (`fiscalPositions`) | **Ported**: National (sequence 1, country `base.ci`) and International (sequence 3, no country), both auto-apply. |
| `repartition_line_ids/tag_ids` | tax CSVs | `CiRepartitionBundleRow.tagNames`, `CI_TAG_NAMES` | **Ported** as names: 16 distinct tags (`base_sale_18`, `tax_sale_18`, `base_purchase`, `tax_purchase`, `base_sale_9`, `tax_sale_9`, `export`, `base_sale_18rc`, `base_sale_9rc`, `base_self_18`, `tax_self_18`, `base_self_9`, `tax_self_9`, `sale_exempt_legal`, `sale_exempt_conv`, `non_taxed`). The `account.account.tag` records themselves are not defined anywhere in the pinned `l10n_ci` source, so creating them is a **Gap** (an external prerequisite, as Odoo's `_deref_account_tags` requires). |
| `repartition_line_ids/account_id` | tax CSVs | `CiRepartitionBundleRow.accountXmlid` | **Ported** as xmlids (`pcg_4431`, `pcg_4452`, `syscebnl_443`, `syscebnl_445`). The accounts belong to the parent chart, so resolving them is **Out of scope**. |
| `fiscal_position_ids`, `original_tax_ids` | tax CSVs | `fiscalPositionXmlids`, `originalTaxXmlids` | **Ported** as xmlids (13 position links and 4 original-tax links per chart). The `account_tax_alternatives` rows Odoo creates from `original_tax_ids` are database loading, **Out of scope**. |
| ORM loading of all of the above | `account.chart.template` | none | **Out of scope** in this slice. |

Per chart the census is 3 tax groups, 2 fiscal positions, 13 taxes, 60
repartition lines, 16 distinct tag names, 13 fiscal-position links and 4
original-tax links; `ciBundleCounts()` returns it and the tests pin it.
Faithful details: the import taxes (`tva_import_18/9`,
`syscebnl_tva_import_18/9`) keep six repartition lines, `-100` factors on the
output-VAT line and combined tag lists such as `base_sale_18rc||base_purchase`;
the self-delivery taxes keep six lines with `-100` factors and carry the
CSV's literal invoice label `"False"` (a Char field, so Odoo stores the
string); the 0% export taxes map their original sale taxes and the
International position.

## VAT report structure

`CI_TAX_REPORT` carries the structure of
`data/account_tax_report_data.xml`: the `account.report`
(`account_tax_report_ci`, VAT Report / Déclaration TVA), its two columns
(Base, Tax) and its 23 lines with 40 expressions.

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 1 | Header (name en/fr, `country_id` `base.ci`, `root_report_id` `account.generic_tax_report`, `allow_foreign_vat`, `availability_condition`) |
| `account.report.column` | 2 | `columns` (name en/fr, expression labels `base` and `tax`, figure type) |
| `account.report.line` | 23 | `lines` (code, name en/fr, hierarchy level, parent, sequence, foldability) |
| `account.report.expression` | 40 | `expressions` per line (label, engine, verbatim formula, subformula, date scope, carryover target, references) |

The engines are 16 `tax_tags`, 21 `aggregation` and 3 `external`
expressions. The XML root has no `auto_sequence` attribute, so Odoo assigns
no sequence and every sequence is the Integer default 0 (unlike the VN/BJ
reports, whose roots opt into auto-sequencing). The line tree is 8 roots with
children up to three levels below them; hierarchy levels are Odoo's computed
1, 4, 6 and 8.
Foldability is Odoo's `_compute_foldability` result for this data (13
`always_unfolded`, 10 `never_unfolded`). Each expression records its
verbatim formula plus what it reads: the 16 tax tag names for the
`tax_tags` expressions (exactly the tags the tax bundle posts to) and 20
distinct report line codes for the `aggregation` expressions. No
`account_codes` expression exists. Four expressions carry a subformula
(`if_above(XOF(0))` twice, `editable` twice), one uses
`previous_return_period`, and one carries a carryover target. The `fr_FR`
names are the XML's declared `name@fr` translations; Odoo's XML loader skips
`field@lang` (`convert.py:415-416`) and the translation import applies them.

| Area | Status |
| --- | --- |
| XML structure and formulas | **Ported**, counts pinned by `tests/report.test.ts` |
| Database rows | **Out of scope** in this slice; no loader |
| Report engine (formula evaluation, rendering) | **Unknown / not built**: no engine consumes the structure |
| PDF/XLSX export and UI | **Not built** |

`root_report_id ref account.generic_tax_report` is kept as an xmlid;
`country_id ref base.ci` is the CI country. The XML creates no tax tags, so
the `tax_tags` formulas cannot resolve unless another module provides them.

## Not present in l10n_ci

The task's candidate list also names tax id / fiscal code validation,
partner/company country helpers, export decisions and domain/context
builders. The pinned `l10n_ci` addon has no Python code for any of them: its
only models are the two chart-template extensions above, and its data files
are the tax templates and the report XML. There is nothing to port for those
areas, and none is claimed.

## Evidence

- `odoo-old/addons/l10n_ci/models/template_ci.py`,
  `template_ci_syscebnl.py`, `__manifest__.py`, `i18n/fr.po`
- `odoo-old/addons/l10n_ci/data/template/` (six CSVs) and
  `data/account_tax_report_data.xml`
- `packages/addon-l10n-ci/tests/` (bundle, template defaults and report
  tests), `lib/bundle.json` and `lib/report-bundle.json`
- Odoo semantics cited in code: `addons/account/models/chart_template.py`
  (`_parse_csv`, `_deref_account_tags`), `odoo/tools/convert.py`
  (`auto_sequence`, `field@lang`), `addons/account/models/account_report.py`
  (`_compute_hierarchy_level`, `_compute_foldability`, aggregation terms,
  account-codes regex), `addons/account/models/account_account_tag.py`
  (`_get_tax_tags_domain`)
