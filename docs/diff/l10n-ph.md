# Philippines localization behavior

`packages/addon-l10n-ph` ports the pure, DB-free behavior of Odoo 20's
`l10n_ph` addon, plus the chart/tax bundle and the two BIR tax report
structures it ships. The public entry point is
`packages/addon-l10n-ph/index.ts`; everything under `lib/` is private.

Status is per method, not general parity. "Verified" means the listed cases are
checked against the Odoo method's output by the package tests; "Unknown" means
no evidence. The bundle data is transcribed from the Odoo CSV/XML files and is
verified only for the invariants the tests assert (counts, reference closure,
tag agreement with the report).

## Partner naming and PH identifiers

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `KNOWN_PREFIXES`, `KNOWN_SUFFIXES`, `KNOWN_PROFESSIONAL_SUFFIXES`, `KNOWN_TITLES` | `l10n_ph/models/res_partner.py:5-8` | `PH_NAME_PREFIXES`, `PH_NAME_SUFFIXES`, `PH_PROFESSIONAL_SUFFIXES`, `PH_NAME_TITLES` | **Ported**, copied word for word. |
| `split_name` | `l10n_ph/models/res_partner.py:11-105` | `splitPhName` | **Ported, verified** against all 48 vectors of `tests/test_partner_name.py` (run through the computed fields, as Odoo's test does), plus suffix separation and a lone name. Python's `rstrip('.')` is `replace(/\.+$/,'')`; `next(iterator, current)` is the group-index clamp. |
| `_l10n_ph_compute_split_name` | `l10n_ph/models/res_partner.py:115-130` | `phPartnerNameFields` | **Ported, verified** for PH individuals, corporations, non-PH partners, an empty name, and suffix folding without dots. Odoo returns `False`; the port returns `false`. |
| `_compute_branch_code` | `l10n_ph/models/res_partner.py:131-139` | `phVatBranchCode` | **Ported, verified** for 3/4/5-digit branches, no branch, a 6-digit branch, non-PH country, empty and null VAT. |
| `check_vat_ph`, `_check_vat_ph_re` | `odoo/addons/base/models/res_partner.py:2181-2185` | `checkPhVat`, `PH_VAT_PATTERN` | **Ported, verified** for valid TINs with and without branch, wrong shapes and lengths. Python's `$` accepts a trailing newline, so the pattern keeps `\n?`. **Gap:** the VAT prefix split and formatting of `_run_vat_checks` / `_format_vat_number` are not ported; the functions take the stored VAT string. |
| `_compute_is_company` (PH override) | `l10n_ph/models/res_partner.py:141-145` | `phEntityIsCompany` | **Ported decision**, verified for corporation, individual, no entity type and non-PH. The standard compute for the remaining partners stays with the caller (`null`). |
| `_commercial_fields` | `l10n_ph/models/res_partner.py:111-113` | `PH_COMMERCIAL_FIELDS` | **Ported** constant. |
| `res.company.l10n_ph_branch_code` related field | `l10n_ph/models/res_company.py:8` | `companyBranchCode` | **Ported** as the related-value decision (identity), verified implicitly by the branch-code tests. Storage is out of scope. |
| `base.document.layout` related fields | `l10n_ph/models/base_document_layout.py:8-9` | `PH_DOCUMENT_LAYOUT_COMPANY_FIELDS` | **Ported** constant. |

## BIR CAS invoice

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_name_invoice_report` | `l10n_ph/models/account_move.py:9-17` | `phInvoiceReportName` | **Ported, verified** for a PH customer invoice with every CAS group, a credit note, a non-PH company and a missing group. Returns `null` where Odoo calls `super()`, so the caller keeps its standard report. |
| `_l10n_ph_cas_get_tax_groups` | `l10n_ph/models/account_move.py:19-31` | `phCasTaxGroupIds`, `PH_CAS_TAX_GROUP_XMLIDS` | **Ported, verified** for a resolved group and the empty-recordset id `False` fallback. The chart-template ref lookup is the caller's resolver. |
| `_l10n_ph_cas_get_invoice_report_values` | `l10n_ph/models/account_move.py:33-76` | `phCasInvoiceValues` | **Ported, verified** for VATable-only ("mixed", because only exempt and zero-rated classify alone), exempt-only, zero-rated-only, mixed, percentage-tax-only, non-VAT company, false display base, multiple subtotals, withholding passthrough and empty totals. Output keys are Odoo's. |
| CAS invoice/reprint QWeb templates and report actions | `l10n_ph/views/report_invoice.xml` | - | **Out of scope** (views and reports). |
| `withholding_total_amount_currency`, `withholding_net_residual_amount_currency` | `l10n_account_withholding_tax/models/account_move.py:11-32` | withholding is an input number | **Gap:** the withholding compute itself belongs to another addon and is not ported here. |

## Payments

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_aggregated_bill_lines_with_totals` | `l10n_ph/models/account_payment.py:9-35` | `aggregateBillLinesWithTotals` | **Ported, verified** for grouping by (account, move name), first-seen order, separate accounts, empty input, and rounding after every addition (0.005 + 0.005 gives 0.02 at 0.01, not 0.01). Currency rounding is `@odoo/pkg-currency`'s Odoo `float_round` HALF-UP. |
| `_get_payment_journal_entries_with_totals` | `l10n_ph/models/account_payment.py:37-52` | `paymentJournalEntriesWithTotals` | **Ported, verified** for an entry move (totals rounded once after summing), a non-entry move and no move. |
| Disbursement voucher reports and actions | `l10n_ph/views/report_disbursement_voucher*.xml`, `views/account_report.xml` | - | **Out of scope** (views and reports). |

## Chart data and template defaults

| Odoo 20 item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_ph_template_data` | `l10n_ph/models/template_ph.py:9-13` | `phChartTemplateDefaults().codeDigits` | **Ported** (`'6'`). |
| `_get_ph_res_company` | `l10n_ph/models/template_ph.py:15-44` | `phChartTemplateDefaults().company` | **Ported**, every one of the 23 values pinned by the exact-object test; xmlid targets are checked against the bundle and fail closed when missing. |
| `_get_ph_account_journal` | `l10n_ph/models/template_ph.py:45-50` | `phChartTemplateDefaults().journals` | **Ported**, pinned by the exact-object test. |
| `_get_ph_account_account` | `l10n_ph/models/template_ph.py:51-58` | `phChartTemplateDefaults().accounts` | **Ported**, pinned by the exact-object test. |
| `account.account-ph.csv` | `l10n_ph/data/template/account.account-ph.csv` | `PH_ACCOUNTS` | **Ported data** (166 rows). Verified: unique codes, reference closure from taxes. |
| `account.tax.group-ph.csv` | `l10n_ph/data/template/account.tax.group-ph.csv` | `PH_TAX_GROUPS` | **Ported data** (7 rows). |
| `account.fiscal.position-ph.csv` | `l10n_ph/data/template/account.fiscal.position-ph.csv` | `PH_FISCAL_POSITIONS` | **Ported data** (5 rows; the CSV defines no account/tax mapping). |
| `account.tax-ph.csv` | `l10n_ph/data/template/account.tax-ph.csv` | `PH_TAXES` | **Ported data** (99 taxes: 88 percent + 11 group; 364 repartition lines; 37 distinct tag names). Verified: reference closure, group taxes have children and no repartition lines, leaf repartition shape. |
| CSV ORM loading, chart loading, translations | `l10n_ph/models/template_ph.py` + `account.chart.template` | - | **Out of scope**: this package exposes data and defaults, it does not write rows. |
| `res.company` fields (`l10n_ph_rdo`, `l10n_ph_is_vat_registered`), `res.config.settings` toggles, `account.tax.l10n_ph_atc` | `l10n_ph/models/res_company.py`, `res_config_settings.py`, `account_tax.py` | `PH_TAXES[].l10nPhAtc` keeps the CSV value | **Out of scope** for storage; the ATC is carried in the tax bundle. `l10n_ph_is_vat_registered` is a boolean input to `phCasInvoiceValues`. |
| Views | `l10n_ph/views/*.xml` | - | **Out of scope**. |

## Tax reports

| Odoo 20 item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `account.report` 2550Q and 2551Q, their 5 columns, 74 lines and 93 expressions | `l10n_ph/data/account_tax_report_data.xml:1-1082` | `PH_TAX_REPORTS`, `phTaxReport` | **Ported structure**, verified for report identity, shared auto-sequence (10, 20-30, lines 40-520, 530, 540-560, 570-810), counts, engine counts, foldability, parent and aggregation reference closure, XML flags, and that the tax tags the reports read are exactly the tags the tax bundle defines (37). |
| Odoo field defaults inherited from `account.generic_tax_report` (date range, journals, partner, draft, ...) | `account/models/account_report.py:40-170` | only XML-set options are stored | **Gap:** the port stores what the PH file sets (multi-company, opening date, exigible, active fallback) and does not claim the values inherited from the root report. |
| External expressions (23) | same XML | `expressions[].engine === 'external'` | **Structure only**: their values are user-editable runtime data, not ported. |
| Account-code expressions `200307`, `110202` | same XML | `references.accountCodes` | **Ported reference**; neither prefix matches an account in the PH chart, so those lines evaluate to zero with this data. That is Odoo's data, not a port difference. |
| Report rendering, QWeb, tax tags/account tags creation | - | - | **Out of scope**. |

## Verified versus unknown

Verified by `packages/addon-l10n-ph/tests`:

- Every Odoo name-splitting vector, the computed-name branches, branch-code and TIN
  validation, the CAS category/value/selection branches, both payment aggregations,
  every chart-template default with its xmlid target and fail-closed behavior, the
  bundle counts and reference closure, and the two report structures' counts,
  sequences, foldability and references.

Unknown or not implemented:

- ORM fields, compute/store wiring, recordset iteration, access rules, company
  context, translations and constraints.
- Chart loading, CSV import, views, QWeb reports, report rendering and tax-tag
  creation.
- VAT prefix splitting/formatting before validation, and the withholding compute.
- Report option defaults inherited from the root report.
- Rounding of non-decimal currencies (the package takes the currency rounding as
  an argument).

Evidence: `odoo-old/addons/l10n_ph/models/*.py`,
`odoo-old/addons/l10n_ph/data/template/*.csv`,
`odoo-old/addons/l10n_ph/data/account_tax_report_data.xml`,
`odoo-old/addons/l10n_ph/tests/test_partner_name.py`,
`odoo-old/odoo/addons/base/models/res_partner.py:2181-2185`, and the tests under
`packages/addon-l10n-ph/tests/`.
