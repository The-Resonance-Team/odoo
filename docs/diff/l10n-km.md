# Comoros localization behavior

## Scope

Odoo 20 `l10n_km` is a thin country layer over the SYSCOHADA charts: two chart
template models (`models/template_km.py`, 30 lines; `models/template_km_syscebnl.py`,
30 lines), six template CSV files and one tax report XML. It has no Python
business methods beyond the chart-template hooks, no wizards, no views and no
tests.

The rewrite lives in `packages/addon-l10n-km`: one root entry point,
`index.ts`, with `lib/` modules for the chart bundles, the tax/group/fiscal
position definitions, the VAT report structure and its reference helpers.
Tests import only the root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_km/` unless stated otherwise). Line numbers are
that checkout's.

"Ported" means the pure body is in `addon-l10n-km` and unit-tested; it does not
mean the ORM wiring, the database loading or the report rendering around it is
ported.

## Method mapping

| Odoo 20 method or record set | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_km_template_data` | `template_km.py:8-14` | `KM_TEMPLATE_LAYER`, `mergeTemplateLayers`, `kmEffectiveTemplateData` | **Ported**: name, parent `syscohada`, code digits 6. The effective merge is parent-last (Odoo quirk, see below), pinned by `tests/template-defaults.test.ts`. |
| `_get_km_res_company` | `template_km.py:16-26` | `KM_COMPANY_OVERRIDES`, `kmCompanyDefaults` | **Ported**: fiscal country `base.km`, sale tax `tva_sale_10`, purchase tax `tva_purchase` updated over the parent mapping. The SYSCOHADA parent mapping (`l10n_syscohada/models/template_syscohada.py:15-32`) is transcribed because the parent addon is not in this workspace. |
| `_get_km_account_account` | `template_km.py:28-30` | `KM_ACCOUNT_SOURCE` | **Ported** as the source decision (`l10n_syscohada` module, parent CSV file). The account rows themselves are a **Gap** owned by the parent localization: `addon-l10n-syscohada` is not part of this workspace, so no account records are shipped here. |
| `_get_km_syscebnl_template_data` | `template_km_syscebnl.py:8-14` | `KM_SYSCEBNL_TEMPLATE_LAYER`, `kmSyscebnlEffectiveTemplateData` | **Ported**: name, parent `syscebnl`, code digits 6. |
| `_get_km_syscebnl_res_company` | `template_km_syscebnl.py:16-26` | `KM_SYSCEBNL_COMPANY_OVERRIDES`, `kmSyscebnlCompanyDefaults` | **Ported**: fiscal country `base.km`, sale tax `syscebnl_tva_sale_10`, purchase tax `syscebnl_tva_purchase` over the SYSCEBNL parent mapping (`template_syscebnl.py:16-35`, transcribed). |
| `_get_km_syscebnl_account_account` | `template_km_syscebnl.py:28-30` | `KM_SYSCEBNL_ACCOUNT_SOURCE` | **Ported** as the source decision; the account rows are the same **Gap** as above. |
| `account.tax.group` records | `data/template/account.tax.group-km.csv:2-7`, `-km_syscebnl.csv:2-7` | `KM_TAX_GROUPS`, `KM_SYSCEBNL_TAX_GROUPS` | **Ported**: six groups per chart with en_US name and generic fr translation. |
| `account.fiscal.position` records | `data/template/account.fiscal.position-km.csv:2-3`, `-km_syscebnl.csv:2-3` | `KM_FISCAL_POSITIONS`, `KM_SYSCEBNL_FISCAL_POSITIONS` | **Ported**: National (sequence 1, country `base.km`) and International (sequence 3, no country), both auto-apply, `vat_required` at its false default. |
| `account.tax` records | `data/template/account.tax-km.csv:2-33`, `-km_syscebnl.csv:2-33` | `KM_TAXES`, `KM_SYSCEBNL_TAXES` | **Ported**: eight taxes per chart (25/10/7.5/5/3% sale, 0% purchase, 0% export, 0% exempt), each with its four repartition lines (invoice base/tax, refund base/tax), tax account, tags, fiscal position and original taxes. |
| `account.report` structure | `data/account_tax_report_data.xml:3-215` | `KM_TAX_REPORT` | **Ported**: header, two columns, twelve lines and twenty expressions with verbatim formulas, subformulas, date scopes and carryover targets. The report engine that evaluates the formulas is **not built**, so evaluation behavior is unknown. |
| `_compute_foldability` | `account/models/account_report.py:490-502` | `computeFoldability` | **Ported** for the branches this report uses: children, groupby, aggregation/external and the fallback. An explicitly stored foldability is not modelled (the XML sets none). |
| `_compute_hierarchy_level` | `account/models/account_report.py:503-510` | `computeHierarchyLevel` | **Ported**: no parent is 1, a level-0 parent adds 3, any other parent adds 2. |
| `_get_tax_tags_domain` | `account/models/account_account_tag.py:87-95` | `taxTagName` | **Ported**: Python `lstrip('-')` only; `+` and whitespace stay part of the name. |
| `_get_aggregation_terms_details` | `account/models/account_report.py:972-995` | `aggregationTerms`, `aggregationLineCodes` | **Ported** for the formula grammar (whitespace/parentheses removal, split on `[-+/*]`, numeric terms dropped, `line.label` split). The `if_other_expr_above/below` subformula extraction is not modelled: no km subformula uses it. |
| `_deref_account_tags` (tag lookup) | `account/models/chart_template.py:1337-1345` | `missingTaxTagNames` | **Ported** as the decision "which referenced tag has no tag record": the report's tax_tags expressions declare them (`account_report.py:807-824`). Creating the tags and linking them is ORM work and is not ported. |

## What is represented

| Data | km chart | km_syscebnl chart |
| --- | --- | --- |
| Tax groups | 6 | 6 |
| Fiscal positions | 2 | 2 |
| Taxes | 8 | 8 |
| Tax repartition lines | 32 | 32 |
| Company defaults | 15 (12 parent + 3 km) | 17 (14 parent + 3 km) |

The VAT report is shared by both charts (it is a `country_id = base.km`
report): 1 report, 2 columns, 12 lines, 20 expressions. Its tax_tags
expressions declare 13 tags; the tax definitions reference 12 of them
(`km_prepayments` is report-only), and its aggregation expressions read 11
line codes.

## Template data merge order

`_get_chart_template_data` iterates `[None] + _get_parent_template(code)`
(`chart_template.py:855-887`) and `_get_parent_template` returns the child
first (`chart_template.py:1280-1287`), so the parent layer is applied last and
its `name` replaces the child's. `kmEffectiveTemplateData` therefore reports
`SYSCOHADA - Revised` and `kmSyscebnlEffectiveTemplateData` reports
`SYSCEBNL`, not the l10n_km names. The `parent` and `code_digits` keys survive
because the parent layers do not set them. This is preserved as Odoo's
behavior; no parity beyond it is claimed.

## Ported versus unknown

Verified by the tests under `packages/addon-l10n-km/tests/`: every tax, group
and fiscal position value, the repartition line order and defaults, the report
header/columns/lines/formulas, foldability and hierarchy per line, the tag and
aggregation references, and the cross-file invariants (group, fiscal position
and original-tax refs resolve; every tax tag is declared by the report).

Unknown or not implemented:

- No differential run against Odoo: expected values are transcribed from the
  source XML/CSV and the ORM field defaults, not produced by running Odoo.
- No database loader: creating the records, translating them, and the
  `account.chart.template` loading pipeline are not ported.
- No report engine, rendering, PDF/XLSX export or UI: the report data is inert.
- The parent chart account rows and the parent chart company defaults beyond
  the fields listed above belong to `l10n_syscohada`, which is a separate
  addon; only the defaults km inherits are transcribed here.
- Translations beyond the generic `fr` locale columns in the source are not
  ported (`i18n/` is out of scope).
- The demo company (`demo/demo_company.xml`) is ORM/demo loading, out of scope.

## Not present in l10n_km

- Tax id / fiscal code validation: none. The addon defines no `vat` check and
  ships no partner override; the demo partner's `vat` is empty.
- Partner or company country helpers: none. The only country decisions are
  the company's `account_fiscal_country_id = base.km`, the report's
  `country_id = base.km` and the National fiscal position's `base.km`.
- Export decisions beyond the fiscal positions and the 0% export tax: none.
- Domain or context builders: none.
- Views, wizards, controllers, security rules: none.
