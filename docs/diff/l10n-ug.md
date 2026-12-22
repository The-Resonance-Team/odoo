# Uganda localization behavior

`packages/addon-l10n-ug` ports the pure part of Odoo 20's `l10n_ug`. The
addon is data-only: its only Python model code is the
`account.chart.template` defaults in `models/template_ug.py`, and the rest
is CSV/XML deployment data, a demo company and translations. The public
entry point is `packages/addon-l10n-ug/index.ts`; `lib/` stays private
(`packages/README.md`).

No ORM loader is built here. The package exposes typed data and pure helpers:
the chart/tax bundle, the chart-template defaults, the tax-reference account
closure, account-code normalization and the tax report structure.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's output; "Unknown" means no evidence.

| Odoo 20 method / data | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_ug_template_data` | `l10n_ug/models/template_ug.py:8-10` | `ugChartTemplateDefaults().codeDigits` | **Ported**: returns `{}`, so no `code_digits` key exists and Odoo's default 6 applies (`account/models/chart_template.py:31, :462, :549`). |
| `_get_ug_res_company` | `l10n_ug/models/template_ug.py:12-37` | `ugChartTemplateDefaults().company` | **Ported as data, verified**: all 21 field values with their xmlid targets; every target resolves in the bundle. The company id is the caller's (`self.env.company.id`). |
| `_get_ug_account_account` | `l10n_ug/models/template_ug.py:39-44` | `ugChartTemplateDefaults().accounts` | **Ported as data, verified**: `320114.accountStockVariationId = 2291`; `AccountAccount.accountStockVariationId` exists in the pinned schema. |
| `account.account-ug.csv` | `l10n_ug/data/template/account.account-ug.csv` (124 rows) | `UG_ACCOUNTS`, `UG_COUNTS` | **Ported as data**; the ORM loading is **out of scope**. |
| `account.tax.group-ug.csv` | `l10n_ug/data/template/account.tax.group-ug.csv` (1 row) | `UG_TAX_GROUPS` | **Ported as data**; the ORM loading is **out of scope**. |
| `account.fiscal.position-ug.csv` | `l10n_ug/data/template/account.fiscal.position-ug.csv` (2 rows) | `UG_FISCAL_POSITIONS` | **Ported as data**; the ORM loading is **out of scope**. |
| `account.tax-ug.csv` | `l10n_ug/data/template/account.tax-ug.csv` (18 taxes, 80 repartition lines) | `UG_TAXES`, `UG_TAX_TAG_NAMES`, `UG_COUNTS` | **Ported as data**; the ORM loading is **out of scope**. |
| tax→fiscal-position and original-tax links | same tax CSV columns | `ugFiscalPositionTaxMap` | **Ported, verified** against `pkg-tax` `_compute_tax_map`/`map_tax` on the UG data. |
| tax repartition account references | same tax CSV `repartition_line_ids/account_id` | `ugTaxAccountClosure` | **Ported, verified**: the closure is `411722` (VAT payable) and `352804` (taxes receivable). |
| account code padding | `account/models/chart_template.py:462, :549-553` | `ugAccountCode`, `UG_CODE_DIGITS` | **Ported, verified**: active codes pad to 6 with `'0'`; inactive codes stay raw. |
| `account_tax_report_data.xml` | `l10n_ug/data/account_tax_report_data.xml` (637 lines) | `UG_TAX_REPORTS`, `UG_REPORT_COUNTS` | **Ported as structure**: 3 reports, 4 columns, 42 lines, 62 expressions with verbatim formulas and references. The report engine and rendering are **out of scope**. |
| `demo/demo_company.xml` | `l10n_ug/demo/demo_company.xml` | — | **Out of scope**: ORM records, users, company and `try_loading`. |
| `i18n/l10n_ug.pot`, `i18n/sw.po` | `l10n_ug/i18n/` | — | **Out of scope**: translations. |
| tax id / fiscal code validation | none in the addon | — | **Not applicable**: `l10n_ug` contains no model code for it (and `base_vat` has no UG rule). |
| partner/company country helpers | only `account_fiscal_country_id: base.ug` | `ugChartTemplateDefaults().company` | **Ported** as that default; there is no other country logic. |

## Bundle details

The bundle is generated once by `generate/bundle.ts` from the pinned
`odoo-old` (Odoo 20 @`67611077d3ee`) and never reads it at runtime. Parsing
mirrors `_parse_csv` (`chart_template.py:1347-1400`): empty cells are
skipped, a top-level cell is kept only when the model has that field, and a
`repartition_line_ids/...` cell creates one repartition line per path per CSV
row. Exact decimal text is kept instead of Odoo's float conversion.

Faithful details pinned by `tests/bundle.test.ts`:

- 18 taxes (9 sale, 9 purchase), 12 active and 6 inactive; every tax links to
  one fiscal position and to the single `consumption_taxes` group.
- The four deemed taxes have 6 repartition lines each, including the
  `factor_percent = -100` reversal line on invoice and refund.
- The export position remaps six sale taxes to `sale_export_0`; the import
  position remaps six purchase taxes to `purchase_import_vat_18`.
- 32 distinct repartition tag names; no `use_in_tax_closing` column exists,
  so Odoo computes it from the account type (kept as `null`).

## Tax report structure

`UG_TAX_REPORTS` carries the structure of the three `account.report`
records: Section C and D, Section F, and the `tax_report_ug` root that sets
both as sections of `account.generic_tax_report`. The XML root is plain
`<odoo>` with no `auto_sequence`, so every `sequence` field keeps Odoo's
Integer storage default 0 (`odoo/orm/fields_numeric.py:32-33`) and records
order by id, i.e. document order (kept as `documentOrder`).
`hierarchyLevel` is the stored `_compute_hierarchy_level` value
(`account_report.py:468-475`) and `foldability` is
`_compute_foldability` (`account_report.py:490-502`) with no groupby.
Each expression records its verbatim formula and what it reads: 33
`tax_tags` (32 distinct tags, of which `D12_base` exists only in the
report, not in the tax CSV), 19 `aggregation` and 10 `external`
expressions, with no `account_codes`.

## Verified versus unknown

Verified by `packages/addon-l10n-ug/tests/` (38 tests): the pinned counts,
the template defaults and their fail-closed target check, the tax-reference
closure, code padding, the fiscal-position map against `pkg-tax`, and the
report tree (counts, per-engine counts, hierarchy levels, foldability,
verbatim formulas, references, document order).

Unknown or not implemented:

- ORM loading of the bundle and report rows, external identifiers, and
  reload behavior.
- The report engine (formula evaluation, rendering), PDF/XLSX export and UI.
- Translations, the demo company, views and menus.
- Odoo-computed values the template data does not carry (for example the
  tax repartition `use_in_tax_closing` and default lines, tag creation from
  report expressions, and the account `code_digits` padding applied at load
  time rather than stored in the CSV).
- `deferred_expense_account_id` and `deferred_revenue_account_id`: the
  defaults are carried, but the pinned schema has no column for either, so a
  future loader cannot store them.

Evidence: `odoo-old/addons/l10n_ug/` at commit `67611077d3ee`,
`packages/addon-l10n-ug/generate/` (one-off generators),
`packages/addon-l10n-ug/lib/` and `packages/addon-l10n-ug/tests/`.
