# Kenya localization behavior

`packages/addon-l10n-ke` ports the pure, DB-free part of Odoo 20's `l10n_ke`
addon. The public entry point is `packages/addon-l10n-ke/index.ts`;
implementation stays private under `lib/`. The package carries the chart
template defaults, the chart data bundle, the KRA item-code catalog and the
VAT/withholding report structures. Recordsets, ORM fields, CSV record loading,
views, translations and report rendering are not ported, so no database or
endpoint behavior is claimed.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases are
checked against the Odoo source by the package tests; "Unknown" means no
evidence.

| Odoo 20 method / data | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_ke_template_data` | `l10n_ke/models/template_ke.py:9-13` | `keChartTemplateDefaults().codeDigits` | **Ported**, verified: `'6'`. |
| `_get_ke_res_company` | `template_ke.py:15-40` | `keChartTemplateDefaults().company` | **Ported** as data, verified field by field against the source. Odoo field names are kept verbatim because this package has no Prisma schema. Applying the values to `res.company` is not ported. |
| `_get_ke_account_account` | `template_ke.py:42-49` | `keChartTemplateDefaults().accounts` | **Ported** as data, verified. |
| `tax_rate` selection | `models/l10n_ke_item_code.py:14-20` | `KE_ITEM_TAX_RATES`, `KE_ITEM_TAX_RATE_VALUES` | **Ported**, verified for all five values and labels in source order. |
| `_rec_names_search` | `l10n_ke_item_code.py:10` | `KE_ITEM_CODE_SEARCH_FIELDS` | **Ported**, verified. |
| `_compute_display_name` | `l10n_ke_item_code.py:22-25` | `keItemCodeDisplayName` | **Ported**, verified for both fields set, either empty (Odoo Char empty is `False`, rendered `'False'` by the f-string) and both empty. Recordset iteration is the caller's. |
| `_onchange_l10n_ke_item_code_id` | `models/account_tax.py:14-19` | `keShouldResetItemCode`, `keItemCodeAfterAmountChange` | **Ported**, verified: equal amounts keep the code, a changed amount clears it, and the comparison is exact float inequality. Writing the field is the caller's. |
| `_compute_l10n_ke_oscu_is_active` | `models/res_company.py:16-18` | `keOscuIsActive` | **Ported** for the community compute (always `false`). The Enterprise OSCU override is not present in the pinned source and is **Unknown**. |
| `account.tax` item-code field domain | `views/account_tax_views.xml:22` | `keItemCodeTaxRateDomain` | **Ported**, verified for non-percent taxes, amounts 0, 8, 16, other positive/negative amounts and a near-16 float. |
| item-code field visibility | `account_tax_views.xml:23` | `keShowItemCodeField` | **Ported**, verified for `KE`, another country and null. |
| item-code search filters and grouping | `views/l10n_ke_item_code_views.xml:22-25` | `KE_ITEM_CODE_FILTERS`, `KE_ITEM_CODE_GROUP_BY_CONTEXT` | **Ported**, verified. |
| withholding certificate visibility | `views/account_move_views.xml:9` | `keShowWhCertificateFields` | **Ported**, verified for each disjunct (country, move type, payment state). |
| `l10n_ke_wh_certificate_number` / `_date` fields | `models/account_move.py:7-14` | — | **Gap**: field definitions and their view block are ORM storage; only the visibility decision is ported. |
| `l10n_ke_item_code_id` field | `models/account_tax.py:8-12` | — | **Gap**: Many2one storage is ORM; its domain and onchange decisions are ported. |
| chart CSV loading (`_load`, `_parse_csv`) | `addons/account/models/chart_template.py` | `KE_ACCOUNTS`, `KE_TAX_GROUPS`, `KE_FISCAL_POSITIONS`, `KE_TAXES` | **Out of scope**: this package carries the parsed data only; no loader writes rows. |
| views, security, demo company | `views/`, `security/`, `demo/` | — | **Out of scope**. |
| `account.report` XML loading and rendering | `data/account_tax_report_data.xml`, `data/account_wh_tax_report_data.xml` | `KE_VAT_REPORT`, `KE_WH_REPORT` | **Ported** as structure and verbatim formulas; loading rows, sequence assignment, the report engine, export and UI are **Out of scope / Unknown**. |
| Swahili translations | `i18n/sw.po` | — | **Out of scope**: English source strings only. |

## Chart data bundle

`lib/bundle.json` is generated once by `generate/bundle.ts` from the pinned
Odoo 20 sources (commit `67611077d3ee`); runtime code never reads
`odoo-old`. `lib/bundle.ts` is its typed surface.

| Source file | Rows | Rewrite representation |
| --- | --- | --- |
| `account.account-ke.csv` | 128 accounts | xmlid, name, code, account type, tag xmlids, reconcile, non-trade |
| `account.tax.group-ke.csv` | 5 groups | xmlid, name, country code (all `KE`) |
| `account.fiscal.position-ke.csv` | 2 positions | xmlid, sequence, name, auto-apply, country code (`null` for International) |
| `account.tax-ke.csv` | 29 taxes, 116 repartition lines | amount, amount type, use, scope, active, group, item-code link, price-include override, exigibility, cash-basis account, fiscal-position and alternative links, and per-line type/document/factor/tag/account |
| `l10n_ke.item.code.csv` | 343 KRA item codes | xmlid, code, description, tax-rate selection |

Counts and reference closure are asserted by the generator and pinned in
`tests/bundle.test.ts`. The bundle is audit data: no loader turns it into
database rows.

## Tax report structures

`lib/report-bundle.json` is generated once by `generate/report.ts` from the two
report XML files; `lib/report.ts` types it.

| Report | XML records | Rewrite representation |
| --- | --- | --- |
| VAT return (`tax_report_ke`) | 1 report, 2 columns, 26 lines, 38 expressions | `KE_VAT_REPORT` with verbatim formulas, subformulas, date scopes, carryover target and line parent |
| Withholding report (`wh_tax_report_ke`) | 1 report, 1 column, 6 lines, 4 expressions | `KE_WH_REPORT` with the two month groups and their children |

Every `tax_tags` formula names one of the 17 distinct tag names of the tax
bundle, and every aggregation term names a line code of the same report; both
checks run in the generator and in `tests/report.test.ts`. Odoo's XML-loader
`auto_sequence` assignment is not modelled: sequence is not in the XML and no
engine consumes these rows.

## Verified versus unknown

Verified by the package tests: the exact template-default mapping and its
fail-closed reference check against the bundle; every bundle count; unique
account xmlids/codes and item-code xmlids/codes; the item-code tax-rate
distribution (`A` 1, `B` 16, `C` 45, `D` 3, `E` 278); the one tax-to-item-code
link (`ST0EXPORT`); alternative links (`PT0` → `PT8`/`PT16`,
`ST0EXPORT` → `ST16`/`ST8`); the cash-basis withholding taxes; all repartition
account and tax-group references; the 17 tag names; the report headers,
columns, line codes, box-16 and box-26 formulas, carryover target and the WH
parent/date-scope structure.

Unknown or not implemented:

- ORM fields, compute/store wiring, recordset iteration, access rules and
  company context.
- Chart-template application, account/journal creation, tax and fiscal-position
  loading, and any posting behavior built on them.
- The report engine (formula evaluation, rendering), PDF/XLSX export and the
  UI, plus loader-assigned sequences.
- Tax amounts as floats: the bundle keeps exact CSV decimal text; parsing to
  Odoo floats is left to a consumer.
- Swahili translations and the Enterprise OSCU compute override.

Evidence: `odoo-old/addons/l10n_ke/` (models, data, views) at commit
`67611077d3ee`, and the tests under `packages/addon-l10n-ke/tests/`.
`bun check` reports no type errors; `bun test` in the package passes 42 tests
with 1286 expects.
