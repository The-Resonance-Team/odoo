# Mauritius localization behavior

`packages/addon-l10n-mu` ports the pure, DB-free behavior of Odoo 20's
Mauritius addon (pinned `odoo-old` commit 67611077d3ee).

Odoo 20 has no `addons/l10n_mu`: the Mauritius localization is
`addons/l10n_mu_account` (manifest `countries: ['mu']`, auto-installed with
`account`). This port therefore reads `l10n_mu_account`; the task's
`l10n_mu` reference path does not exist in the pinned tree. The addon is
small: three Python files (`models/template_mu.py` 47 lines,
`models/account_move.py` 12, `models/base_document_layout.py` 19), four
chart-template CSV files, one VAT3 report XML (484 lines), a French
translation, an invoice view and demo data. It has no Mauritius-specific VAT
or fiscal-code validation, no export decision in Python and no
domain/context builder: the Import/Export distinction is chart data
(`mu_fp_ex` and the `0% EX` taxes), carried in the bundle. Nothing is invented
here.

The public entry point is `packages/addon-l10n-mu/index.ts`; every module in
`lib/` is private. The package imports no other package.

## Chart-template defaults

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_mu_template_data` | `l10n_mu_account/models/template_mu.py:9-13` | `muChartTemplateDefaults().codeDigits` | **Ported, verified** as the literal `'6'`. |
| `_get_mu_res_company` | `template_mu.py:15-38` | `muChartTemplateDefaults().company` | **Ported as data, verified**: 18 field defaults under the Prisma `CompanyAccount` field names (15 xmlid refs, 3 literal prefixes: bank 230, cash 231, transfer 232). |
| `_get_mu_account_account` | `template_mu.py:40-47` | `muChartTemplateDefaults().accounts` | **Ported as data, verified**: `mu_stock_valuation` sets `accountStockExpenseId` to `mu_raw_materials` and `accountStockVariationId` to `mu_change_stock`. |
| Applying the defaults to ORM rows | `account/models/chart_template.py` | none | **Out of scope**: the loader and its write order are not part of this pure slice. |
| `code_digits` padding of account codes | `account/models/chart_template.py` | none | **Out of scope**: ORM loading behavior; the bundle keeps the CSV codes verbatim (4 digits). |

Every ref target is checked against the shipped bundle; an unknown target
throws `MuDataError` code `unknown_template_default_target` instead of
returning a dangling default. This covers the `account.account` row a mapping
is keyed on as well as the values it sets. `base.mu` is checked through the
tax groups' country code, since no bundle row is the country itself. Every
field name is a column of the pinned Prisma schema (`CompanyAccount` for the
company fields, `AccountAccount` for the account mapping), so no default is
dropped for lack of storage.

## Chart, tax and fiscal-position data

| Odoo 20 data | Source rows | Rewrite representation | Status |
| --- | --- | --- | --- |
| `account.account-mu.csv` | 42 accounts | `MU_ACCOUNTS` | **Ported as data**: xmlid, code, name en_US, account type, reconcile, non_trade, account-module tag xmlids. No chart is created. |
| `account.tax.group-mu.csv` | 2 groups | `MU_TAX_GROUPS` | **Ported as data**: VAT 15% and VAT 0%, both country MU. |
| `account.fiscal.position-mu.csv` | 2 positions | `MU_FISCAL_POSITIONS` | **Ported as data**: Domestic (sequence 10, country MU) and Import/Export (EX) (sequence 20, no country), both auto-apply. |
| `account.tax-mu.csv` | 12 taxes, 48 repartition lines | `MU_TAXES` | **Ported as data**: name/description/invoice label en_US, exact amount text, amount type, tax use, group, fiscal positions, `original_tax_ids`, and per-line repartition type, document type, factor, tag names and account. |
| Loading these rows (records, repartition lines, tags, external ids) | `account/models/chart_template.py` | none | **Out of scope**: ORM loading. |
| `views/report_invoice.xml` titles and identifiers | 1 inherited template | none | **Out of scope**: QWeb/UI. The report name it dispatches on is ported below. |
| `i18n/fr.po` | French translation | none | **Out of scope**: the bundle records the canonical en_US msgid; translation is display-time. |
| `demo/demo_company.xml` | demo partner/company/bank | none | **Out of scope**: demo data. |

Counts are pinned by the one-off generator and by `tests/bundle.test.ts`:
42 accounts, 2 groups, 2 positions, 12 percent taxes (no group tax), 48
repartition lines, 34 tag entries over 17 distinct tag names, 12
tax-to-position links and 4 tax-alternative links.

## Invoice report selection

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_name_invoice_report` | `l10n_mu_account/models/account_move.py:7-12` | `invoiceReportName` | **Ported, verified** for fiscal country MU (`l10n_mu_account.report_invoice_document`) and for another, lowercase, empty or unset country (`account.report_invoice_document`, the base value at `account/models/account_move.py:8303-8307`). |
| `self.ensure_one()` and the company record | `account_move.py:9-10` | none | **Out of scope**: the caller passes the fiscal country code; multi-record iteration is not modelled. |
| Rendering the invoice document | `views/report_invoice.xml` | none | **Out of scope**: QWeb/PDF. |

## Company details BRN

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_default_company_details` (MU extension) | `l10n_mu_account/models/base_document_layout.py:10-17` | `companyDetailsWithBrn` | **Ported, verified** for a MU company with an MU_BRN, without one, for another country and for the five HTML-escaped characters of `Markup('<br/> %s') % brn`. |
| `_get_additional_identifier` | `odoo/addons/base/models/res_partner.py:1700-1705` | `additionalIdentifier` | **Ported as data lookup**: the `additional_identifiers` JSON entry, null when the record, JSON or key is missing. |
| Base `_default_company_details` | `web/models/base_document_layout.py:34-37` | caller-provided `companyDetails` | **Out of scope**: `nl2br_enclose(partner.contact_address, 'div')` address formatting. |
| `base.document.layout` wizard fields | `base_document_layout.py:19` | none | **Out of scope**: transient wizard and HTML field wiring. |

## VAT3 report structure

`MU_TAX_REPORT` in `lib/report.ts` carries `tax_report-mu.xml` as generated
data: 1 `account.report` (`mu_tax_report`, a child of
`account.generic_tax_report`), 3 columns, 37 lines and 44 expressions.

| XML records | Count | Rewrite representation |
| --- | --- | --- |
| `account.report` | 1 | Header: name en_US `VAT3 Report`, country ref `base.mu`, root report ref, sequence 10, allow_foreign_vat true, availability `country`, filters and load-more limit. |
| `account.report.column` | 3 | `columns`: Percent (percentage), Value and VAT (monetary), sequences 20-40. |
| `account.report.line` | 37 | `lines`: code (null on title lines), name en_US, effective hierarchy level, parent line, sequence, foldability. |
| `account.report.expression` | 44 | `expressions` per line: label, engine, verbatim formula, subformula, date scope, carryover target and the references the formula reads. |

The XML sets no sequence, so the recorded values are Odoo's XML-loader
`auto_sequence` counter shared across the whole document (report 10, columns
20-40, then lines and expressions interleaved by document order;
`odoo/tools/convert.py:628,662-666`). `hierarchyLevel` and `foldability` are
the effective stored values of their computes, not database defaults.
`references` holds 20 tax tag names for the 20 `tax_tags` expressions and 45
line-code terms for the 16 `aggregation` expressions. The 8 `external`
expressions are editable literals. The one `subformula` with `eval="False"` is
Odoo's boolean false, recorded as null; text subformulas are verbatim.

Three tax tags the report reads are not created by any `l10n_mu_account` tax:
`T1_3_value`, `T2_vat` and `T12_tag`; they are report-only references,
recorded as such.

| Area | Status |
| --- | --- |
| XML structure and formulas | **Ported**, counts pinned by `tests/report.test.ts`. |
| Report engine (formula evaluation, rendering) | **Unknown / not built**: no engine consumes the structure, so evaluation behavior is unknown. |
| Loading the report rows | **Out of scope**: `account.report` ORM loading. |
| PDF/XLSX export and UI | **Not built**. |
| Fields the XML does not set | Odoo effective values are recorded where they are computed from the generic root report or field defaults; database defaults are not claimed. |

## Registration

`packages/addon-l10n-mu` is registered by the `packages/*` workspace glob and
`bun.lock`. It declares no addon tier: `.dependency-cruiser.cjs` lists no
localization package in `ADDON_TIERS` (neither `addon-l10n-vn`, `-cn`, `-uk`
nor `-us`), and this package imports no other package, so no cross-addon rule
applies. Each package owns its `tsconfig.json`; the repository has no root
tsconfig to reference it from.

## Evidence

Sources: `odoo-old/addons/l10n_mu_account/__manifest__.py`,
`models/template_mu.py`, `models/account_move.py`,
`models/base_document_layout.py`, `data/template/*.csv`,
`data/tax_report-mu.xml`, `odoo-old/odoo/tools/convert.py`,
`odoo-old/addons/account/models/account_report.py`,
`account_account_tag.py`, `account/data/account_reports_data.xml`,
`odoo-old/addons/web/models/base_document_layout.py` and
`odoo-old/odoo/addons/base/models/res_partner.py`.

The bundle and report data are reproducible with
`ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-mu/generate/bundle.ts`;
the generator asserts every count and every internal reference.

Tests: `packages/addon-l10n-mu/tests/` - `bundle.test.ts`,
`template-defaults.test.ts`, `report.test.ts`, `invoice-report.test.ts`,
`company-details.test.ts`; 31 tests with 320 expects pass under `bun test`,
and `bun check` reports no type errors.
