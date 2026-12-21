# Gabon localization behavior

## Scope

`packages/addon-l10n-ga` ports the pure part of Odoo 20's `l10n_ga`. The addon
has no business logic of its own: its Python is two chart-template inherits
(`template_ga.py`, `template_ga_syscebnl.py`) and the rest is data (tax, tax
group and fiscal-position CSVs, a VAT report XML and a demo company). The
public entry point is `packages/addon-l10n-ga/index.ts`; `lib/template-defaults.ts`,
`lib/bundle.ts`, `lib/report.ts` and the generated JSON bundles stay private.

Ported: the declarative chart-template values, the tax/group/fiscal-position
definitions of both templates (GA for companies, GA_SYSCEBNL for associations)
and the VAT report structure. Not ported: anything that needs the ORM, the
parent charts (`l10n_syscohada`), views, translations or rendering.

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo source by `packages/addon-l10n-ga/tests/`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_ga_template_data` | `l10n_ga/models/template_ga.py:8-14` | `GA_CHART_TEMPLATES.ga.template`, `gaChartTemplateDefaults('ga')` | **Ported, verified**: name `SYSCOHADA for Companies`, parent `syscohada`, `code_digits` 6. The `_()` translation is not ported: the English source string is returned. Odoo keeps `'6'` as a string and every consumer coerces it with `int()` (`chart_template.py:549`, `:900`, `:956`); the rewrite stores the number. |
| `_get_ga_res_company` | `template_ga.py:16-26` | `GA_CHART_TEMPLATES.ga.company` | **Ported as values, verified**: fiscal country `base.ga` (recorded as country code GA), default sale tax `tva_sale_19`, default purchase tax `tva_purchase_19`. The `super()._get_syscohada_res_company()` parent values and the ORM `update` are not modelled. |
| `_get_ga_account_account` | `template_ga.py:28-31` | none | **Out of scope**: `_parse_csv('ga', 'account.account', module='l10n_syscohada')` reads the parent chart's account CSV and creates accounts through the ORM. |
| `_get_ga_syscebnl_template_data` | `template_ga_syscebnl.py:8-14` | `GA_CHART_TEMPLATES.ga_syscebnl.template` | **Ported, verified**: name `SYSCEBNL for Associations`, parent `syscebnl`, `code_digits` 6. Same translation and string-to-int notes as above. |
| `_get_ga_syscebnl_res_company` | `template_ga_syscebnl.py:16-26` | `GA_CHART_TEMPLATES.ga_syscebnl.company` | **Ported as values, verified**: fiscal country GA, default sale tax `syscebnl_tva_sale_19`, default purchase tax `syscebnl_tva_purchase_19`. Parent values and ORM write are not modelled. |
| `_get_ga_syscebnl_account_account` | `template_ga_syscebnl.py:28-31` | none | **Out of scope**: same parent-chart account CSV loading as `ga`. |

### Data files

| Odoo 20 file | Rewrite representation | Status |
| --- | --- | --- |
| `data/template/account.tax-ga.csv` | `GA_TAX_BUNDLE.charts[ga].taxes` | **Ported as data, verified**: 23 taxes (7 `group`, 16 `percent`), 70 repartition lines, 49 tag names, 14 child-tax links, 6 original-tax links. |
| `data/template/account.tax.group-ga.csv` | `charts[ga].taxGroups` | **Ported as data, verified**: 8 groups, English and French names. The CSV has no country column; the GA company country applies. |
| `data/template/account.fiscal.position-ga.csv` | `charts[ga].fiscalPositions` | **Ported as data, verified**: National (country GA, sequence 1, auto-apply) and International (no country, sequence 3, auto-apply). |
| `account.tax-ga_syscebnl.csv`, `account.tax.group-ga_syscebnl.csv`, `account.fiscal.position-ga_syscebnl.csv` | `charts[ga_syscebnl]` | **Ported as data, verified**: same pinned counts as `ga`, with the `syscebnl_` tax/group xmlids. |
| `data/account_tax_report_data.xml` | `GA_TAX_REPORT` in `lib/report.ts` | **Ported as structure, verified**: 1 report, 2 columns, 78 lines, 75 expressions (47 `tax_tags`, 27 `aggregation`, 1 `external`). |
| `demo/demo_company.xml` | none | **Out of scope**: creates a partner and company and calls `res.company._onchange_country_id`, `res.users.write` and `account.chart.template.try_loading` through the ORM. |
| `i18n/fr.po`, `i18n/l10n_ga.pot` and the `_()` names | none | **Out of scope**: translation catalogues are not ported; English source strings are returned. |

### What the bundle preserves

`generate/bundle.ts` reproduces `account.chart.template._parse_csv`
(`chart_template.py:1347-1400`): a row without an id continues the previous
record, each `repartition_line_ids/...` path opens one repartition line, and
empty values are skipped so Odoo's defaults stay explicit (`amount_type` ''
means `percent`, missing `active` means true, missing `factor_percent` means
100). `null` in the typed surface means "the CSV did not set it". Tax tags are
split on `||`, fiscal positions, child taxes and original taxes on `,`.

### Gaps

- **Parent chart data**: `l10n_syscohada` (and `syscebnl`) accounts, taxes and
  company defaults are not ported. The GA template only declares the delta.
- **Report-only tax tags**: the VAT report references 15 tags that no tax in
  `l10n_ga` creates (`GA_10a`, `GA_10b`, `GA_8a_5/10/18`, `GA_8b_5/10/18`,
  `GA_base_5a_5/10/18`, `GA_tax_5a_5/10/18`, `GA_css_state`); they appear only
  in the report XML, so the corresponding report lines evaluate to nothing
  unless a deployment creates them by hand. All 23 tax tags of the bundle are
  referenced by the report.
- **ORM deployment**: creating taxes, groups, positions, tags, repartition
  lines, accounts or report rows is not ported.
- **Report engine**: formula evaluation, rendering, PDF/XLSX export and the UI
  are not built, so evaluation behavior is unknown; only the structure is
  claimed.
- **Tax id / fiscal code validation, partner and company country helpers,
  export decisions, domain/context builders**: `l10n_ga` contains no such
  code, so there is nothing to port. The export/import taxes are represented
  only by their data (`original_tax_ids` reversal and the International fiscal
  position).

### Evidence

`odoo-old/addons/l10n_ga` at commit `67611077d3ee` (manifest, two template
files, six template CSVs, the VAT report XML and the demo company),
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/account_report.py`,
`odoo-old/addons/account/models/account_account_tag.py`,
`odoo-old/odoo/tools/convert.py`, and the tests under
`packages/addon-l10n-ga/tests/`.
