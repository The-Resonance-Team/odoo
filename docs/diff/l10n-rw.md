# Rwanda localization behavior

`packages/addon-l10n-rw` ports the pure part of Odoo 20's `l10n_rw` addon
(odoo-old @ 67611077d3ee). The reference addon is one chart-template model
(`models/template_rw.py`, 35 lines), four chart CSV files
(`data/template/`), one tax report XML, one menuitem XML, demo data and
translations. The public entry point is `packages/addon-l10n-rw/index.ts`;
the data lives in `lib/bundle.json` and `lib/report-bundle.json` with
typed surfaces in `lib/bundle.ts` and `lib/report.ts`, and the chart
defaults in `lib/template-defaults.ts` (all private).

The package is data and structure only: it loads nothing, writes nothing and
depends on no other package. Odoo's chart-template loader, ORM writes,
views, menus and the report engine stay with the ledger.

## Chart template defaults and data

| Odoo 20 source | Rewrite entry point | Status |
| --- | --- | --- |
| `_get_rw_template_data` (`template_rw.py:9-13`) | `rwChartTemplateDefaults().codeDigits` | **Ported, verified**: `'4'`. |
| `_get_rw_res_company` (`template_rw.py:15-35`) | `rwChartTemplateDefaults().company` | **Ported as a pure mapping, verified**: all 15 fields, keyed by Odoo field name; refs are xmlids. Applying it to `res.company` / `CompanyAccount` rows is the ledger loader, **out of scope**. |
| `account.account-rw.csv` (164 rows) | `RW_ACCOUNTS` | **Ported data**: xmlid, code, name, account type, reconcile and non_trade (null when the cell is empty). |
| `account.tax.group-rw.csv` (2 rows) | `RW_TAX_GROUPS` | **Ported data**: name and country (`base.rw` → `RW`). |
| `account.fiscal.position-rw.csv` (2 rows) | `RW_FISCAL_POSITIONS` | **Ported data**: sequence, auto_apply, vat_required, country, country group. |
| `account.tax-rw.csv` (9 taxes, 36 repartition lines) | `RW_TAXES`, `RW_TAG_NAMES` | **Ported data**: amount text, amount type, tax use, group, fiscal positions, original taxes and every repartition line (factor, type, document, tag names, account). |
| CSV → ORM loading (`_parse_csv`, `_load`, `_deref_account_tags`, `_get_tag_mapper`; `chart_template.py:33`, `:1290-1400`) | none | **Out of scope**: the ledger owns loading. |

Notes on the data:

- Every RW tax is a percent leaf (no `group` taxes, no `children_tax_ids`),
  each with exactly four repartition lines: base and tax for invoice and
  refund.
- The source oddities are preserved, not corrected: `VAT_P_IMPORT` (18%) and
  `VAT_P_reverse_18` (18%) sit in the 0% tax group; `VAT_P_IN_RW_18` is
  described as "Local 0% purchases"; `VAT_P_reverse_18` has invoice label
  "Reverse charge 0%"; `deferred_revenue_account_id` is the asset `rw_181`
  while `deferred_expense_account_id` is the liability `rw_342`.
- The nine tag names in the tax CSV (`5.base`, `10.base`, `15.base`,
  `20.base`, `35.tax`, `40.base`, `50.tax`, `55.tax`, `65.tax`) are
  resolved by Odoo against `account.account.tag` records created from the
  tax report's `tax_tags` formulas (`account_report.py:332-344`), not by
  `l10n_rw` itself. The bundle records the names only.
- `rwChartTemplateDefaults` fails closed: a bundle missing a target raises
  `RwTemplateError` with code `unknown_template_default_target` instead of
  returning a dangling xmlid.

## Tax report structure

`RW_TAX_REPORT` carries Odoo 20's `data/account_tax_report_data.xml`:
1 `account.report`, 2 columns, 19 lines and 21 expressions.

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 1 | header: name, country ref, root report ref, allow_foreign_vat, availability condition, sequence |
| `account.report.column` | 2 | `columns`: name, expression label, figure type (default monetary), sequence |
| `account.report.line` | 19 | `lines`: code, name, hierarchy level, parent, sequence, foldability |
| `account.report.expression` | 21 | `expressions` per line: label, engine, verbatim formula, subformula, date scope, carryover target, references |

Derived values mirror the models:

- `sequence` is the XML loader `auto_sequence` counter
  (`odoo/tools/convert.py:628`, `:661-666`): report 10, columns 20-30,
  lines 40-220. Expressions have no sequence field.
- `hierarchyLevel` keeps the explicit XML `0` of lines 90 and 95 and
  `_compute_hierarchy_level`'s `1` for the 17 other parentless lines
  (`account_report.py:468-475`).
- `foldability` follows `_compute_foldability`
  (`account_report.py:489-502`): 10 lines aggregate (`aggregation` or
  `external`) and are never unfolded, the other 9 are always unfolded.
- `references` records what each formula reads: 10 distinct tax tag names
  for `tax_tags` formulas (`account_account_tag.py:87-95`; `75.tax` is
  report-only, not in the tax bundle) and the report line codes of every
  `aggregation` formula (`account_report.py:972-995`). No formula uses
  `account_codes`.

| Area | Status |
| --- | --- |
| XML structure and formulas | **Ported**, counts pinned by `tests/report.test.ts` |
| Report header fields the XML does not set (filters, date default, load limit, ...) | **Unknown**: they are computed from the root report `account.generic_tax_report` (`_compute_report_option_filter`) and are not claimed |
| Report engine (formula evaluation, rendering), PDF/XLSX export, UI | **Out of scope / not built** |
| Database rows | **Out of scope**: no loader in this package |

## Not present in l10n_rw

These categories have no code in the reference addon, so nothing is ported and
nothing is invented:

- Tax id / fiscal code validation: none. The demo partner VAT
  (`RW000111111`) is demo data.
- Partner or company country helpers beyond the manifest's
  `countries: ['rw']` and the `account_fiscal_country_id` default.
- Export decisions, domain builders, context builders: none.
- Views, reports, menus: `data/l10n_rw_chart_data.xml` only adds a menuitem;
  `demo/demo_company.xml` is demo data. **Out of scope.**

## Verified versus unknown

Verified by `packages/addon-l10n-rw/tests/`: bundle counts and references,
the full fiscal-position and tax-group rows, the 18% sale tax's repartition
lines, the preserved source oddities, the template defaults and their
fail-closed check, and the report counts, sequences, hierarchy levels,
foldability, verbatim formulas, subformulas, date scopes and references.

Unknown or not implemented:

- Translations: only the `en_US` source text is captured; the `fr` and
  `sw` `.po` files are not ported.
- ORM loading, tag creation, recordsets, access rules and company wiring.
- Report engine evaluation and rendering, exports, views and menus.
- Demo data.

Evidence: `odoo-old/addons/l10n_rw/__manifest__.py`,
`models/template_rw.py`, `data/template/*-rw.csv`,
`data/account_tax_report_data.xml`, `data/l10n_rw_chart_data.xml`,
`demo/demo_company.xml`, the Odoo models cited above, and the tests under
`packages/addon-l10n-rw/tests/`.
