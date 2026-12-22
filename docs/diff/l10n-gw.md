# Guinea-Bissau localization behavior

`packages/addon-l10n-gw` ports the pure, database-free part of Odoo 20's
`l10n_gw`. The addon is declarative: two chart-template overlays
(`gw` on SYSCOHADA, `gw_syscebnl` on SYSCEBNL), their tax group, tax and
fiscal-position CSV rows, and one VAT report XML. It has no Python behavior
beyond the template defaults.

The public entry point is `packages/addon-l10n-gw/index.ts`;
`lib/bundle.ts` and `lib/report.ts` are the typed surfaces of the generated
`lib/bundle.json` and `lib/report.json`, `lib/chart-templates.ts` holds the
template defaults and `lib/errors.ts` the typed failure. Nothing is written to
a database: the chart, tax and report loaders of the ledger are out of scope, as
are views, printed reports and the report engine.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked by `packages/addon-l10n-gw/tests/` against the Odoo source.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_gw_template_data` | `l10n_gw/models/template_gw.py:8-14` | `gwChartTemplate('gw')` | **Ported**: name, parent `syscohada`, `code_digits` 6. The name is a `_()` msgid; `i18n/pt.po` has an empty msgstr, so only the en_US text is recorded. |
| `_get_gw_res_company` | `template_gw.py:16-26` | `gwChartTemplate('gw').company` | **Ported** for the three fields l10n_gw sets: `account_fiscal_country_id` base.gw, `account_sale_tax_id` tva_sale_5, `account_purchase_tax_id` tva_purchase_5. Both tax xmlids are checked against the chart's tax rows and a missing one throws `GwBundleError` (`unknown_tax_reference`). **Gap**: the `super()._get_syscohada_res_company()` values (code prefixes, receivable/payable, exchange and discount accounts, ...) belong to the parent chart. |
| `_get_gw_account_account` | `template_gw.py:28-30` | - | **Gap**: `_parse_csv('gw', 'account.account', module='l10n_syscohada')` reads the SYSCOHADA chart's account rows (the gw account file does not exist in the pinned source, so only `account.account-syscohada.csv` loads). Account rows are ledger data and `addon-l10n-syscohada` is not present in this worktree. |
| `_get_gw_syscebnl_template_data` | `l10n_gw/models/template_gw_syscebnl.py:8-14` | `gwChartTemplate('gw_syscebnl')` | **Ported**: name, parent `syscebnl`, `code_digits` 6. Same translation note. |
| `_get_gw_syscebnl_res_company` | `template_gw_syscebnl.py:16-26` | `gwChartTemplate('gw_syscebnl').company` | **Ported** for base.gw, syscebnl_tva_sale_5 and syscebnl_tva_purchase_5, with the same fail-closed check. **Gap**: the `super()._get_syscebnl_res_company()` values. |
| `_get_gw_syscebnl_account_account` | `template_gw_syscebnl.py:28-30` | - | **Gap**: same reason as the SYSCOHADA account rows, through `account.account-syscebnl.csv`. |

## Data mapping

| Odoo 20 data | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `account.tax.group` rows | `data/template/account.tax.group-gw.csv`, `-gw_syscebnl.csv` | `GW_CHART.taxGroups`, `GW_SYSCEBNL_CHART.taxGroups` | **Ported**: 4 groups per chart with en_US and fr_FR names. |
| `account.tax` rows | `data/template/account.tax-gw.csv`, `-gw_syscebnl.csv` | `GW_CHART.taxes`, `GW_SYSCEBNL_CHART.taxes` | **Ported** as folded by `_parse_csv` (`addons/account/models/chart_template.py:1347-1400`): 12 taxes and 48 repartition lines per chart, in CSV order. Empty cells keep Odoo's defaults (`amount_type` percent, `active` true, `factor_percent` 100, `include_base_amount` false). `fiscal_position_ids` and `original_tax_ids` are kept as the CSV declares them even though the loader discards both (`chart_template.py:1124-1125`). Database loading is out of scope. |
| `account.fiscal.position` rows | `data/template/account.fiscal.position-gw.csv`, `-gw_syscebnl.csv` | `GW_CHART.fiscalPositions`, `GW_SYSCEBNL_CHART.fiscalPositions` | **Ported**: 2 positions per chart (National base.gw, International without country), sequence 1 and 3, `auto_apply` true. |
| `account.report` / column / line / expression | `data/account_tax_report_data.xml` | `GW_TAX_REPORT` | **Ported** structure: 1 report, 2 columns, 14 lines, 21 expressions with verbatim formulas. The XML root has no `auto_sequence`, so every sequence stays at the model default 0 (`odoo/tools/convert.py:472-475`, `:661-666`). Hierarchy levels and foldability are the stored computes (`account_report.py:468-475`, `:490-502`). Database rows and the report engine are out of scope. |
| Demo company | `demo/demo_company.xml` | - | **Out of scope**: creates a company, a partner and runs `try_loading`; demo/ORM data. |
| `_()` translations | `i18n/l10n_gw.pot`, `i18n/pt.po` | - | **Out of scope**: pt.po has no translated l10n_gw string (all msgstr empty); the tax and report translations ship inline as `name@fr` and are kept. |

## Not present in the addon

The pure-port checklist also names tax id / fiscal code validation,
partner/company country helpers, export decisions and domain/context builders.
`l10n_gw` defines none of them: there is no Python beyond the template methods
above, no validator, no onchange and no domain or context builder. Nothing is
claimed for those categories.

## Verified versus unknown

Verified by `tests/bundle.test.ts`, `tests/chart-templates.test.ts` and
`tests/report.test.ts`: per-chart counts (4 groups, 2 positions, 12 taxes, 48
repartition lines, 12 tag names), CSV order, the four base/tax invoice/refund
lines of every tax, the 5% taxes, the inactive negative withholding taxes, the
export/import replacement taxes, the translated group and position names, the
SYSCEBNL account ids, both template descriptors, the fail-closed tax references,
and the report header, columns, line order, hierarchy levels, foldability,
sequences, formulas and derived references.

Unknown or not implemented:

- The merged chart: Odoo loads `syscohada`/`syscebnl` template data together
  with `gw`, so the final account, tax and company set includes parent rows
  that this package does not contain.
- Account rows and the parent chart's company defaults (the `addon-l10n-syscohada`
  package is not in this worktree).
- ORM loading, record creation, views, printed reports, the report engine and
  its evaluation, and the demo data.
- Two report tags, `import_base` and `import_tax`, are read by `GW_IMPORT` but
  produced by no l10n_gw tax (the import tax has no tag). Odoo matches tags by
  name and country, so without such a tag the expression matches no line
  (`account_account_tag.py:_get_tax_tags_domain`, `:87-95`); whether the parent
  chart or another module creates them is unknown.
  `gwReportUnresolvedTags` reports exactly these two tags for both charts.

Evidence: `odoo-old/addons/l10n_gw/` at commit 67611077d3ee,
`odoo-old/addons/l10n_syscohada/`, `odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/account_report.py`,
`odoo-old/addons/account/models/account_account_tag.py`,
`odoo-old/odoo/tools/convert.py`, and the tests under
`packages/addon-l10n-gw/tests/`.
