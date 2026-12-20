# Germany localization behavior

`packages/addon-l10n-de` ports the pure, database-free part of Odoo 20's
`l10n_de` addon (reference `odoo-old/addons/l10n_de` at commit
`67611077d3ee`). The public entry point is `packages/addon-l10n-de/index.ts`;
implementation stays private under `lib/`. No ORM loader, view, report
rendering or migration is ported, so no database or endpoint behavior is
claimed.

## What is carried

| Odoo 20 source | Rewrite entry point | Status |
| --- | --- | --- |
| `data/template/account.account-de_skr03.csv` (1304 accounts) and `-de_skr04.csv` (1222) | `DE_BUNDLES[<template>].accounts` | **Ported** as generated data: code, English/German name, account type, reconcile, non-trade, account tag xmlids and default tax xmlids |
| `data/template/account.tax-*.csv` (49 taxes, 242 repartition lines per template) | `DE_BUNDLES[<template>].taxes` | **Ported** as generated data: amount, amount type, use, active, group, DATEV code, fiscal positions, original taxes and repartition lines (type, document type, factor, tag names, account) |
| `data/template/account.tax.group-*.csv` (6 groups) | `DE_BUNDLES[<template>].taxGroups` | **Ported** as generated data |
| `data/template/account.fiscal.position-*.csv` (6 positions, 24 account mappings) | `DE_BUNDLES[<template>].fiscalPositions` | **Ported** as generated data |
| `data/template/account.depreciation.model-*.csv` (16 models) | `DE_BUNDLES[<template>].depreciationModels` | **Ported** as generated data |
| `data/account_account_tags_data.xml` (73 tags, 1 report, 2 columns, 49 lines, 76 expressions) | `DE_ACCOUNT_TAGS`, `DE_TAX_REPORT` | **Ported** as generated structure; the report engine that would evaluate it is not built |

The CSV parsing follows `account.chart.template._parse_csv`
(`addons/account/models/chart_template.py:1346-1398`): empty values are
skipped, one2many paths are grouped per row, and many2many strings stay
comma-splittable. Counts are pinned by the generator and by
`tests/bundle.test.ts`; no value is invented when a column is absent.

## Method mapping

Status is per method, not general parity. "Ported" means the decision logic is
reproduced with plain values; "Verified" means the listed cases are checked
against the Odoo behavior in `packages/addon-l10n-de/tests/`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_de_res_company` | `models/chart_template.py:9-16` | `DE_SHARED_COMPANY_DEFAULTS` | **Ported**: DIN 5008 layout and paperformat xmlids, `restrictive_audit_trail = True` |
| `_setup_utility_bank_accounts` | `models/chart_template.py:18-26` | `deUtilityBankAccountTags` | **Ported** as the assignment plan: suspense -> `tag_de_asset_bs_B_II_4`, transfer -> `tag_de_asset_bs_B_IV`; only for `de_skr03`/`de_skr04` |
| `_get_de_skr03_template_data`, `_get_de_skr04_template_data` | `models/template_de_skr03.py:9-14`, `template_de_skr04.py:9-14` | `deChartTemplateDefaults(code).codeDigits` / `.name` | **Ported**: `code_digits = '4'` and the template names |
| `_get_de_skr03_res_company`, `_get_de_skr04_res_company` | `template_de_skr03.py:16-37`, `template_de_skr04.py:16-39` | `deChartTemplateDefaults(code).company` | **Ported** data, Odoo field names kept verbatim |
| `_get_de_skr03_reconcile_model`, `_get_de_skr04_reconcile_model` | `template_de_skr03.py:39-138`, `template_de_skr04.py:41-140` | `deChartTemplateDefaults(code).reconcileModels` | **Ported** data: six models each, with their `Command.create` line values flattened to account, amount type, tax xmlids, amount string and label |
| `_get_de_skr03_account_account`, `_get_de_skr04_account_account` | `template_de_skr03.py:140-387`, `template_de_skr04.py:142-369` | `deChartTemplateDefaults(code).accounts` | **Ported** data: 49 SKR03 and 45 SKR04 account default maps (depreciation and stock accounts) |
| `res.company.write` fiscal-country guard | `models/res_company.py:20-30` | `canChangeFiscalCountry` | **Ported**: blocked only when a company whose fiscal country is DE has account moves and the new fiscal country is not DE |
| `_compute_force_restrictive_audit_trail` | `models/res_company.py:32-36` | `forceRestrictiveAuditTrail` | **Ported**: forced exactly for country code `DE` |
| `_check_audit_trail_restriction` | `addons/account/models/company.py:410-413` | `restrictiveAuditTrailError` | **Ported** as the error decision; the ORM constraint trigger is not ported |
| `_validate_l10n_de_stnr` | `models/res_company.py:38-40` | `getL10nDeStnrNational` | **Ported** as the validation decision; the constraint trigger is not ported |
| `get_l10n_de_stnr_national` | `models/res_company.py:42-58` | `getL10nDeStnrNational` | **Ported, verified**: DE conversion, the `InvalidFormat` fallback to a valid raw number, the invalid-number and wrong-state errors, non-DE passthrough, empty value |
| `stdnum.de.stnr.to_country_number` | `python-stdnum 1.19 stdnum/de/stnr.py:173-189` | `toDeCountryNumber` | **Ported, verified** against the stdnum docstring vectors and the ambiguity/unknown-region errors |
| `stdnum.de.stnr.is_valid` / `validate` | `stdnum/de/stnr.py:130-152` | `isDeStnrValid`, `validateDeStnr` | **Ported, verified**: digit check before the 10/11/13 length check, per-state patterns, unknown state |
| `stdnum.de.stnr.guess_regions` | `stdnum/de/stnr.py:155-160` | `deStnrRegions` | **Ported**: sorted state names the number matches |
| `account.account.write` code guard | `models/account_account.py:8-20` | `accountCodeChangeError` | **Ported**: only for a German company, only accounts of that company with a changed code, and the move-line search covers all of `self.ids` |
| `_prepare_liquidity_account_vals` | `models/account_journal.py:10-19` | `liquidityAccountTagCommands` | **Ported** as the `(4, tag_id)` command plan appended to the existing commands for a German company |
| `_compute_show_delivery_date` | `models/account_move.py:8-14` | `showDeliveryDate` | **Ported**: DE shows it for every sale document; other countries keep the base delivery-date rule |
| `_compute_show_taxable_supply_date` | `models/account_move.py:16-22` | `showTaxableSupplyDate` | **Ported**: DE non-entry moves that are draft or already have the date |
| `_post` delivery-date default | `models/account_move.py:24-28` | `deliveryDateOnPost` | **Ported**: DE sale document without a delivery date gets the invoice date, else today |
| `_get_accounting_date_source` | `models/account_move.py:30-31` | `accountingDateSource` | **Ported**: the taxable supply date wins for DE, else `invoice_date or date` |
| `_get_invoice_currency_rate_date` | `models/account_move.py:33-34` | `invoiceCurrencyRateDate` | **Ported**: the taxable supply date wins for DE, else `invoice_date or today` |
| `l10n_de_datev_code` field | `models/datev.py:5-8` | `DATEV_CODE_MAX_LENGTH`, `datevCodeFits` | **Ported** as the four-character limit; the field storage is out of scope |
| `product.template._get_product_accounts` German branch | `models/datev.py:13-40` | `needsProductAccountFallback`, `productAccountSearchDomain` | **Ported** as the fallback decision and the search domain (company domain supplied by the caller); the actual search is not ported |
| `ir.actions.report._get_rendering_context` | `models/ir_actions_report.py:7-11` | `withDinHeaderSpacing` | **Ported**: adds `din_header_spacing` from the paperformat |

## Tax report structure

The XML is represented as data: report name/country/root report/availability,
two columns, 49 lines with hierarchy level, parent and code, and 76
expressions with engine, verbatim formula, label and parsed references. The
three row kinds keep Odoo's XML-loader sequences (report 10, columns 20-30,
lines 40-520) and `_compute_foldability` results (5 lines never unfolded, 44
always unfolded, none foldable). The 73 tags are carried with their English
and German names, applicability and the three tax tags that declare
`base.de`.

## Verified versus unknown

Verified by `packages/addon-l10n-de/tests/`: every bundle count and the
sample rows quoted there; all template-default maps and their cross-bundle
targets; the report counts, sequences, foldability and formula references;
the stdnum docstring vectors; and the decision tables for company, account,
move, DATEV and report-context helpers.

Unknown or not implemented:

- ORM loading and xmlid resolution of the bundle and template defaults,
  account-code padding to `code_digits`, and tax tag creation from report
  expressions.
- Views, PDF/UBL/XML reports, the DIN 5008 layout, wizards, demo data,
  migrations and translations beyond the `@de` CSV columns.
- The report engine that evaluates the tax report formulas and its rendering.
- Multi-record recordset loops: every function decides one record from plain
  values, and the caller loops and raises.
- The audit-trail and Steuernummer constraint triggers, which run in the ORM,
  not in this package.

Evidence: `odoo-old/addons/l10n_de/models/`,
`odoo-old/addons/l10n_de/data/`, `odoo-old/addons/l10n_de/tests/`,
`odoo-old/addons/account/models/chart_template.py`,
`odoo-old/addons/account/models/account_report.py`,
`odoo-old/addons/account/models/company.py`,
`python-stdnum 1.19 stdnum/de/stnr.py`, and the generators and tests under
`packages/addon-l10n-de/`.
