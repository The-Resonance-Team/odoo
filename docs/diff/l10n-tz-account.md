# Tanzania localization behavior

`packages/addon-l10n-tz-account` ports the pure, DB-free behavior of Odoo 20's
`l10n_tz_account` (pinned odoo-old commit `67611077d3ee`). The public entry
point is `packages/addon-l10n-tz-account/index.ts`; everything under `lib/` is
private. The addon has exactly one Python file (`models/template_tz.py`) plus
template CSV data, a tax-report XML and a menu XML, so the port is chart-template
defaults, the chart data bundle and the tax report structure.

## Chart-template defaults

`tzChartTemplateDefaults()` in `lib/template-defaults.ts` is
`template_tz.py` as pure data: a field-name to value mapping, where a value is a
literal or an xmlid reference tagged with its target model. It does not write
anything; a loader applies the mapping.

| Odoo behaviour | Source | Rewrite | Status |
| --- | --- | --- | --- |
| `_get_tz_template_data` `code_digits: '4'` | `models/template_tz.py:9-13` | `codeDigits` | **Ported, verified**: account codes are 3 or 4 digits in the CSV; 4 is the template padding width, not a cap |
| `_get_tz_res_company` | `models/template_tz.py:15-36` | `company` | **Ported, verified** for all 16 values. `deferredRevenueAccountId` and `deferredExpenseAccountId` are a **Gap**: no column exists anywhere in the pinned Prisma schema; they are recorded for parity and a loader skips them |
| `_get_tz_account_account` | `models/template_tz.py:38-44` | `accounts.tz_172.accountStockVariationId` | **Ported, verified**: `AccountAccount.accountStockVariationId` exists |

Every reference is checked against the shipped bundle: a bundle missing a
target throws `TzTemplateDefaultError` with code
`unknown_template_default_target` instead of returning a dangling default.

## Chart data bundle

`lib/bundle.json` (typed by `lib/bundle.ts`) is generated from the four
template CSVs by `generate/bundle.ts`, which mirrors `_parse_csv`
(`addons/account/models/chart_template.py:1346-1400`): an `id` cell starts a
record; slash paths append one nested record per row (`create_added` is per
row); empty values are skipped; `@` columns are translations; boolean, integer
and float columns are literal-evaluated.

| Data | Count | Rewrite |
| --- | --- | --- |
| `account.account` | 164 | `TZ_ACCOUNTS`: code, English/Swahili name, account type, reconcile, non-trade |
| `account.tax.group` | 2 | `TZ_TAX_GROUPS`: VAT 0% and VAT 18%, country `base.tz` |
| `account.tax` | 10 | `TZ_TAXES`: 5 sale and 5 purchase, each with 4 repartition lines (invoice/refund x base/tax), 40 in total |
| `account.fiscal.position` | 4 | `TZ_FISCAL_POSITIONS`: Domestic, Exempt taxpayer, International, Domestic individual |
| repartition tag names | 15 | `TZ_TAG_NAMES`, exactly the distinct `tag_ids` of the tax repartitions |

Model defaults the CSV leaves empty are recorded explicitly: tax `sequence`
absent means Odoo's 1 (all ten are set), `amount` absent means 0.0,
`include_base_amount` is false (the CSV has no column), the fiscal-position
`sequence` defaults to 10 and empty booleans are false. Filiation
(`original_tax_ids`, 7 links) and fiscal-position links (12) are kept by xmlid.
Tax lines post to `tz_307` for sales and `tz_107` for purchases on the five 18%
taxes; the other taxes have no repartition account. The Swahili names come from
the CSV `@sw` columns.

## Tax report structure

`TZ_TAX_REPORT` in `lib/report.ts` (data in `lib/report-bundle.json`, generated
by `generate/report.ts`) represents `data/account_tax_report_data.xml`: 1
`account.report`, 3 columns, 19 lines and 30 expressions.

| Odoo semantics | Source | Rewrite |
| --- | --- | --- |
| `auto_sequence` numbering shared across models with a sequence field, depth-first | `odoo/tools/convert.py:472-475, :628, :661-666` | report 10, columns 20-40, lines 50-230; expressions have no sequence field |
| Nested one2many records and parent links | `odoo/tools/convert.py:430-490` | `parentXmlid` on the 15 child lines |
| Repeated field name keeps the last value | `odoo/tools/convert.py:477-478` | the taxable-supplies amount expression sets `engine` twice; the recorded engine is `tax_tags` with formula `03.tax` |
| Verbatim text fields | `odoo/tools/convert.py:150, :162-163` | formulas keep their sign and whitespace |
| `hierarchy_level` recursive compute | `addons/account/models/account_report.py:426-430, :469-476` | four top-level lines at 0, their 15 children at 3 |
| `_compute_foldability` | `addons/account/models/account_report.py:489-502` | children unfold; aggregation/external lines never unfold; tax-tag lines unfold |
| `date_scope` default `strict_range` | `addons/account/models/account_report.py:694-706` | one expression uses `previous_return_period` |
| Column `figure_type` default `monetary` | `addons/account/models/account_report.py:1048-1065` | all three columns |
| Tax-tag formula references | `addons/account/models/account_account_tag.py:87-95` | `references.tags` (leading `-` removed) |
| Aggregation formula references | `addons/account/models/account_report.py:972-995` | `references.lineCodes` |

The report reads 17 distinct tax tags. Fifteen are defined by this addon's tax
template; `05.base` and `16.base` are **Gap**: the report references them but
no tax repartition in `l10n_tz_account` creates them. `root_report_id` points at
`account.generic_tax_report` and `country_id` at `base.tz`; both are recorded as
xmlids, not resolved rows.

## Out of scope

- ORM loading of the CSV/XML into the ledger: chart-template mapping, company
  creation, `ExternalIdentifier` rows, translations applied from `.po` files.
- Views, the Tanzania reports menu (`data/l10n_tz_chart_data.xml`), report
  rendering and PDF/XLSX export, and the report engine that evaluates formulas.
- Demo data (`demo/demo_company.xml`) and i18n (`i18n/sw.po`; the Swahili
  report translations there are empty).
- Tax id / fiscal code validation, partner or company country helpers, export
  decisions and domain/context builders: **not applicable**, the addon has no
  such code. Its only Python is `template_tz.py`. Fiscal-position matching is
  implemented by `addon-account`, not by this addon.

Evidence: `odoo-old/addons/l10n_tz_account/` at commit `67611077d3ee`, the
Odoo core files cited above, and the tests under
`packages/addon-l10n-tz-account/tests/`.
