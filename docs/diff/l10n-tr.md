# Türkiye localization behavior

`packages/addon-l10n-tr` ports the pure, DB-free behavior of Odoo 20's
`l10n_tr` addon (pinned `odoo-old` commit `67611077d3ee`). The public entry
point is `packages/addon-l10n-tr/index.ts`; everything under `lib/` is
private. There is no loader and no ORM: the package carries the chart/tax data,
the two tax report structures, the chart-template defaults and the pure
decisions of the addon's models, and returns plain values instead of writing
rows or raising.

## Chart and tax bundle

`lib/bundle.json` is generated from the four `l10n_tr` template CSVs by
`generate/bundle.ts`; `lib/bundle.ts` is its typed surface. Counts are pinned
by `tests/bundle.test.ts`.

| CSV records | Count | Rewrite representation |
| --- | --- | --- |
| `account.account` | 347 | `TR_ACCOUNTS`: xmlid, parent, en/tr name, code, account type, tag ids, active/reconcile/non-trade |
| `account.tax.group` | 14 | `TR_TAX_GROUPS`: xmlid, en/tr name, country code |
| `account.tax` | 44 (30 percent + 14 group) | `TR_TAXES`: xmlid, sequence, en/tr name/description/invoice label, exact amount text, amount type, tax use, group, children, replaced taxes, fiscal positions, price-include override, 120 repartition lines |
| `account.fiscal.position` | 8 | `TR_FISCAL_POSITIONS`: xmlid, sequence, en/tr name, auto-apply, country code |
| distinct repartition tags | 55 | `TR_TAG_NAMES`, first-seen order |

`trBundleCounts()` recomputes the counts over any bundle slice.
`trTaxAccountClosure()` returns the 9 accounts referenced by tax repartition
lines plus their ancestors, parents first. Odoo creates the whole parent chain
of a referenced account, so a loader must too.

Status: **Ported** as data. Loading these rows into PostgreSQL is not part of
this package (no loader); the schema for the addon's sidecars already exists in
`packages/pkg-db`.

## Chart template defaults

`trChartTemplateDefaults()` maps `models/template_tr.py` to plain data.
Keys are Prisma field names of the target rows; values are literals, translated
text or xmlid references tagged with their target model. Every account, tax and
country target is checked against the bundle and an unknown one throws
`TrError` code `unknown_template_default_target` (fail closed, no dangling
default). `tests/template-defaults.test.ts` pins the whole mapping and the
fail-closed cases.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_tr_template_data` | `template_tr.py:9-13` | `trChartTemplateDefaults().codeDigits` | **Ported**: `'6'`. |
| `_get_tr_res_company` | `template_tr.py:15-38` | `trChartTemplateDefaults().company` | **Ported** as a mapping of 18 fields (fiscal country, bank/cash/transfer prefixes, POS receivable, currency-exchange income/expense, journal suspense, default sale/purchase tax, deferred expense/revenue, expense/income/receivable/payable, rounding method, stock valuation). Applying it to a company row is loader work and not built; `deferredExpenseAccountId` and `deferredRevenueAccountId` have no `CompanyAccount` column in `pkg-db`, so a loader would report them unresolved. |
| `_get_tr_account_journal` | `template_tr.py:40-48` | `trChartTemplateDefaults().journals.cash` | **Ported**: name `Cash` (en_US only), type `cash`, show on dashboard. Creating the journal is loader work. |
| `_get_tr_account_account` | `template_tr.py:50-57` | `trChartTemplateDefaults().accounts.tr150` | **Ported**: `accountStockExpenseId = tr710`, `accountStockVariationId = tr713`. |

## KDV and stamp tax reports

`lib/report-bundle.json` is generated from the two report XML files by
`generate/report.ts`; `lib/report.ts` is its typed surface, exposing
`TR_KDV_REPORT`, `TR_STAMP_TAX_REPORT` and `trReportExpressions()`.

| XML records | KDV (`account_tax_report_data.xml`) | Stamp tax (`account_tax_report_stamp_tax.xml`) |
| --- | --- | --- |
| `account.report` | 1 | 1 |
| `account.report.column` | 2 | 2 |
| `account.report.line` | 36 | 10 |
| `account.report.expression` | 50 (43 tax_tags + 7 aggregation) | 16 (12 tax_tags + 4 aggregation) |

The XML sets no sequence: `sequence` reproduces Odoo's XML-loader
`auto_sequence` counter (`odoo/tools/convert.py:628, :661-664`), which is global
across models inside one file and restarts per file (report 10, columns 20-30,
lines 40 onward). `foldability` reproduces `_compute_foldability`
(`account_report.py:490-502`) for this data. Each expression records its
verbatim formula and what it reads: tax tag names for `tax_tags`, report line
codes for `aggregation`; the 55 distinct referenced tags are exactly the 55
tags of the tax bundle.

Status: **Ported** structure and formulas. The report engine (formula
evaluation, rendering), PDF/XLSX export, the UI and loading the report rows are
**out of scope**; no evaluation behavior is claimed.

## Partner, company and tax office helpers

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `res.partner._compute_available_additional_identifiers_metadata` (TR branch) | `models/res_partner.py:14-24` | `filterTrAdditionalIdentifiers` | **Ported, verified** for a TR partner (keeps TR identifiers, drops DUNS/global and foreign ones), another country (unchanged) and empty metadata (null). |
| `res.partner._compute_display_name` (TR branch) | `models/res_partner.py:26-36` | `withTrTaxOfficeDisplayName` | **Ported, verified** for show_address on/off, already-formatted name and no tax office. The ORM compute and context plumbing are not modelled. |
| `res.partner._get_tax_office_missing_message` | `models/res_partner.py:38-44` | `taxOfficeMissingMessage` | **Ported, verified**. The `_()` translation is not ported: the English source string is returned. |
| `res.partner._get_tax_office_name` | `models/res_partner.py:46-48` | `taxOfficeName` | **Ported, verified** for a set and an empty many2one (Odoo returns False). |
| `l10n_tr.tax.office.state_code` | `models/l10n_tr_tax_office.py:21` | `taxOfficeStateCode` | **Ported** as the related-field projection. The model, its CSV data and its views are out of scope (see below). |
| tax office field `invisible="country_code != 'TR'"` | `views/res_partner_views.xml`, `views/res_company_views.xml` | `isTaxOfficeFieldVisible` | **Ported** as the pure condition. The views themselves are out of scope. |
| `ir.http.session_info` country code | `models/ir_http.py:7-14` | `allowedCompanyCountryCodes` | **Ported** as the id to fiscal-country-code mapping. The session and ORM mutation are out of scope. |
| `res.company.l10n_tr_tax_office_id` | `models/res_company.py:6-13` | `companyTaxOfficeId` | **Ported** for the read side. The write delegation to the partner is ORM behavior, a gap. |

## Sales return account decisions

Odoo keeps sales and sales returns on separate accounts: the journal and the
product template carry a default return account resolved from the chart as
account `tr610`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `account.journal._compute_l10n_tr_default_sales_return_account_id` | `models/account_journal.py:15-26` | `journalReturnAccount` | **Ported, verified**: an existing account is kept; a TR sales journal takes tr610; any other journal gets false (null); a missing tr610 yields null. |
| `account.move.line._compute_account_id` (TR override) | `models/account_move_line.py:7-18` | `refundLineAccountOverride` | **Ported, verified**: only TR customer-refund product lines, product account before journal account, null when nothing overrides. |
| `account.move.line.copy_data` (TR override) | `models/account_move_line.py:20-36` | `copiedLineReturnAccount` | **Ported, verified**: only when `move_reverse_cancel` is present and false, TR customer invoice product lines, journal account present. |
| `product.template.create` (TR branch) | `models/product.py:12-22` | `productSalesReturnAccount` | **Ported, verified**: TR company gets tr610, another country keeps the default. |

Writing the accounts to rows, the company-dependent product field and the
recompute triggers are ORM work; they are **out of scope** here.

## Fiscal position tax map

`trFiscalPositionTaxMap()` ports the pure core of
`account.fiscal.position._compute_tax_map` (`addons/account/models/partner.py:106-114`)
over the chart relations: for each position, every destination tax linked to it
maps each tax it replaces (`original_tax_ids`) to itself. The TR data gives 7
withholding positions with 2 entries each (the 20% sale and purchase tax map to
the matching withholding group) and an empty domestic position. Persisting the
relations is loader work. Status: **Ported, verified** by
`tests/fiscal-position.test.ts`.

## Tax number validation

`res.partner.check_vat_tr` (`odoo/addons/base/models/res_partner.py:2236-2237`)
runs `stdnum.tr.tckimlik.is_valid` first, then `stdnum.tr.vkn.is_valid`
(python-stdnum, `requirements.txt:46-47`). `isValidTrTaxNumber` and
`trTaxNumberKind` port that boolean result; `isValidTckimlik`,
`isValidVkn` and `vknCheckDigit` expose the two checks.

Status: **Ported, verified** against the stdnum doctest vectors
(`17291716060` valid, `17291716050` bad checksum, `1729171606` bad length,
`07291716092` leading zero; `4540536920` valid VKN, `4540536921` bad
checksum, `454053692` bad length). stdnum's exception types are not ported
(callers get false), `compact()` is only the surrounding-whitespace trim both TR
modules use, and the online KPS SOAP check is out of scope.

## e-fatura export

The pinned `l10n_tr` source has **no e-fatura/e-invoice export decision**: no
model, method or data for it. Only the tax office helps mention e-Invoices
(`models/res_partner.py:10-11`, `models/l10n_tr_tax_office.py:13-16`). There is
nothing to port; an integration with an e-invoice provider is out of scope.

## Tax office data

`l10n_tr.tax.office` has 4 fields and 1046 data rows
(`data/l10n_tr.tax.office.csv`). The table exists in `pkg-db`
(`L10nTrTaxOffice`, plus the `PartnerL10nTr` sidecar), but loading the CSV is
ORM data loading and is **out of scope**. Only the pure field projections
(`state_code`) are ported.

## Out of scope

- ORM loading of the template CSVs, the tax office CSV and the report XML;
  creating accounts, taxes, groups, fiscal positions, journals and reports.
- Views, security/access rules, demo data, migrations and the
  `static/src/js/dynamic_list.js` asset.
- Translations (`i18n/`): helpers return the English source string.
- The report engine, report rendering and PDF/XLSX export.
- E-invoice/e-fatura integration.
- Company-dependent product values and every write-side ORM behavior.

## Evidence

- `bun check` in `packages/addon-l10n-tr`: no type errors in 22 files.
- `bun test` in `packages/addon-l10n-tr`: 46 tests in 8 files, 1048 expects,
  all pass.
- `depcruise packages/addon-l10n-tr`: no dependency violations (26 modules,
  43 dependencies).
- `bun lint packages/addon-l10n-tr`: no errors or warnings.
- `bun fmt --check packages/addon-l10n-tr`: all files formatted.
- The package is registered in `ADDON_TIERS` tier 1 of
  `.dependency-cruiser.cjs` (it imports no addon; a future dependency on
  `addon-account` would move it above tier 3) and in `bun.lock` as a
  workspace member. The repository has no root `tsconfig.json` reference list:
  each package owns its `tsconfig.json`.
- Source: `odoo-old/addons/l10n_tr` at commit `67611077d3ee`;
  `odoo/addons/base/models/res_partner.py`; python-stdnum 1.19/2.2.
