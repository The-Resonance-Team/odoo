# Chile localization behavior

`packages/addon-l10n-cl` ports the pure part of Odoo 20's `l10n_cl`
localization. The public entry point is `packages/addon-l10n-cl/index.ts`;
implementation lives in `lib/` and is private. The package carries the Chile
chart, tax, document-type, tax-report and reference data as generated bundles
and ports the localization's pure decisions as functions over plain values.

No database loader is included and nothing here reads or writes the ORM:
loading the data, views, reports and demo data are out of scope (see the
last section). Recordsets are replaced by plain inputs, Odoo refs by xmlids,
and Odoo currencies by `{ name, decimalPlaces, rounding }`.

Status is per method, not general parity. "Ported" means the function is
implemented and its tests pin the source's cases; no Odoo runtime is available
here, so no test is a differential run against Odoo itself.

## Data bundles

Generated from odoo-old (Odoo 20 @67611077d3ee) by `generate/bundle.ts`
(`ODOO_OLD` selects the checkout; every generator asserts its counts).

| Odoo source | Rewrite representation | Counts |
| --- | --- | --- |
| `data/template/account.account-cl.csv` | `CL_ACCOUNTS` (`lib/chart.ts`) | 211 accounts |
| `data/template/account.tax-cl.csv` | `CL_TAXES` | 27 taxes, 108 repartition lines |
| `data/template/account.tax.group-cl.csv` | `CL_TAX_GROUPS` | 5 groups |
| `data/template/account.fiscal.position-cl.csv` | `CL_FISCAL_POSITIONS` | 13 positions, 12 account mappings |
| `data/template/account.depreciation.model-cl.csv` | `CL_DEPRECIATION_MODELS` | 4 models |
| `data/l10n_cl_chart_data.xml`, `data/account_tax_tags_data.xml` | `CL_TAGS` | 53 tags (26 accounts, 27 taxes) |
| `data/l10n_latam.document.type.csv` | `CL_DOCUMENT_TYPES` (`lib/document-type.ts`) | 58 types, 40 active, 7 `l10n_cl_active` |
| `data/account_tax_report_data.xml` | `CL_TAX_REPORT` (`lib/tax-report.ts`) | 1 report, 1 column, 32 lines, 32 expressions |
| `data/uom_data.xml` | `CL_UOM_SII_CODES` (`lib/catalogs.ts`) | 6 units |
| `data/res.currency.csv`, `data/res_currency_data.xml` | `CL_CURRENCY_CODES`, `CL_EXTRA_CURRENCIES` | 27 currencies, UF/UTM/OTR |
| `data/res.country.csv` | `CL_COUNTRY_CUSTOMS_CODES` | 167 countries |
| `data/res_partner.xml` | `CL_REFERENCE_PARTNERS` | 3 partners |

The JSON files are generated deployment data, not linted source; `lib/*.ts`
is their typed surface. `CL_TAG_NAMES` is the union of the declared tag names
and the tag names of the tax repartition lines (Odoo creates those tags by
name while loading the tax CSV).

## Method mapping

### Partner and company

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `res.partner.l10n_cl_sii_taxpayer_type` selection and help | `models/res_partner.py:11-23` | `CL_TAXPAYER_TYPES`, `CL_TAXPAYER_TYPE_HELP`, `taxpayerType` | **Ported** as data (labels, help lines, lookup). The field itself is stored in `PartnerL10nCl` (`packages/pkg-db/prisma/models/l10n_cl/sidecars.prisma`). |
| `l10n_cl_activity_description` | `res_partner.py:24` | - | **Out of scope**: a plain Char column. |
| `_get_all_additional_identifiers_metadata` | `res_partner.py:26-28` | `allAdditionalIdentifiersMetadata` | **Ported** as the dictionary merge (CL_RUN wins a duplicate); the base metadata shape is not modelled. |
| `_commercial_fields` | `res_partner.py:30-32` | `commercialFields` | **Ported**, verified that the base list is not mutated. |
| `_format_dotted_vat_cl` | `res_partner.py:34-37` | `formatDottedVatCl` | **Ported**, verified for '76.201.224-3', '60.805.000-0', '60.803.000-K'. A missing dash or a non-integer body throws where Odoo raises IndexError/ValueError. Large bodies rely on JS number precision. |
| `CL_RUN.validation_function` (`stdnum.cl.rut.validate`) | `tools/partner_identifiers.py:8-18` | `validateRut`, `isValidRut`, `compactRut`, `rutCheckDigit` | **Ported** the documented modulo-11 algorithm with stdnum's three failure classes (`invalid_length`, `invalid_format`, `invalid_checksum`). stdnum itself is an external dependency, not in the pinned tree; exact exception messages are not claimed. |
| `res.company._localization_use_documents` | `models/res_company.py:12-15` | `localizationUseDocuments` | **Ported**, verified for chart 'cl', fiscal country CL, the base result and the false case. The base implementation is not ported (caller supplies `baseResult`). |

### Chart template

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_cl_template_data` | `models/template_cl.py:10-14` | `clChartTemplateDefaults().codeDigits` | **Ported**: `'6'`. |
| `_get_cl_res_company` | `template_cl.py:16-42` | `clChartTemplateDefaults().company` | **Ported** as the field-to-value mapping (21 fields, refs by xmlid). `deferredExpenseAccountId` has no column in the pinned schema; `downpaymentAccountId` is on the sale company sidecar and `withholdingTaxBaseAccountId` on the withholding sidecar, not `CompanyAccount`; `accountProductionWipAccountId` and `accountProductionWipOverheadAccountId` are on the stock-account sidecar. |
| `_get_cl_account_account` | `template_cl.py:44-57` | `clChartTemplateDefaults().accounts` | **Ported** as 7 account rows with asset depreciation/expense and stock expense/variation refs. |
| `_get_cl_account_journal` | `template_cl.py:59-68` | `clChartTemplateDefaults().journals` | **Ported**: the `domestic_purchase` journal (DMP, purchase, sequence 2, LATAM documents, default account). |
| Template loading (`_load`, CSV/XML parsing, noupdate) | `addons/account/models/chart_template.py` | - | **Out of scope**: no loader in this package. |

Every ref target of the defaults is checked against the shipped bundle and a
missing one throws `unknown_template_default_target`.

### Document types

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_format_document_number` | `models/l10n_latam_document_type.py:22-34` | `formatDocumentNumber` | **Ported**, verified for the six-digit left padding, empty numbers (False) and the non-CL branch (the base returns the number unchanged). |
| `_is_doc_type_vendor` | `l10n_latam_document_type.py:36-37` | `isDocTypeVendor` | **Ported**: only code 46. |
| `_is_doc_type_export` | `l10n_latam_document_type.py:39-40` | `isDocTypeExport` | **Ported**: 110/111/112 for a CL document type. |
| `_is_doc_type_electronic_ticket` | `l10n_latam_document_type.py:42-43` | `isDocTypeElectronicTicket` | **Ported**: 39/41 for a CL document type. |
| `l10n_cl_active` boolean | `l10n_latam_document_type.py:18-19` | `CL_DOCUMENT_TYPES[].l10nClActive` | **Ported** as data; stored in `L10nLatamDocumentTypeL10nCl`. |
| Document-type rows | `data/l10n_latam.document.type.csv` | `CL_DOCUMENT_TYPES`, `clDocumentTypeByXmlid`, `clDocumentTypesByCode` | **Ported** as data. Loading the CSV is out of scope. |

### Account move decisions

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_check_l10n_latam_document_number_is_numeric` | `models/account_move.py:19-30` | `checkDocumentNumberIsNumeric` | **Ported**, verified for a non-numeric folio, digits, an empty number, a non-CL company and a journal without documents. Returns Odoo's message; the constraint trigger is not ported. |
| `_get_l10n_latam_documents_domain` | `account_move.py:32-66` | `latamDocumentsDomain` | **Ported** every branch: sale internal types, the VAT-affected company filter, purchase refund internal type, and the six partner-code filters. Domains are returned as `(field, operator, value)` leaves, not executed. The base domain is a caller input. |
| `_check_document_types_post` | `account_move.py:68-112` | `checkDocumentTypesPost` | **Ported** in source order, with every message: the foreign-fee exemption, the customer-worded mandatory check (which also runs on purchase journals), the foreign sale export/receipt rule, the DIN RUT rule, the supplier mandatory check, the 2nd-category and fees/imports entitlement rules and the foreign-supplier rule. |
| `_l10n_cl_onchange_journal` | `account_move.py:114-116` | - | **Gap**: an ORM onchange that clears `l10n_latam_document_type_id` when the company country is CL. Its only decision is that clearing; no pure function was extracted. |
| `_post` override | `account_move.py:118-120` | `checkDocumentTypesPost` | **Out of scope** for the posting itself; the check it calls is ported. |
| `_l10n_cl_get_formatted_sequence` | `account_move.py:122-123` | `formattedSequence` | **Ported**, including Python's `%06d` sign handling. |
| `_get_starting_sequence` | `account_move.py:125-131` | `startingSequence` | **Ported** the CL branch; returns null where Odoo calls `super()` (the base sequence is not ported). |
| `_get_last_sequence_domain` | `account_move.py:133-147` | `lastSequenceFilter` | **Ported, partial**: the filter decisions (journal not null, document type id or 0, company id or false, vendor vs customer move types) are returned as data. Building and executing the SQL condition is out of scope. |
| `_get_name_invoice_report` | `account_move.py:149-159` | `invoiceReportName` | **Ported** the decision (`l10n_cl.report_invoice_document` for out invoices/refunds and purchase invoice 46); the QWeb report is out of scope. |
| `_format_lang_totals` | `account_move.py:161-162` | - | **Out of scope**: locale/currency display through `formatLang`. |
| `_l10n_cl_get_invoice_totals_for_report` | `account_move.py:164-179` | `invoiceTotalsForReport` (`lib/tax-totals.ts`) | **Ported**: with SII lines, the tax groups whose SII code is 14 are removed from the totals through `pkg-tax`'s `excludeTaxGroupsFromTaxTotalsSummary`; verified that the total amount is not adjusted. |
| `_l10n_cl_include_sii` | `account_move.py:181-183` | `includeSii` | **Ported** for 39/41/110/111/112/34 and the false cases. |
| `_is_manual_document_number` | `account_move.py:185-188` | `isManualDocumentNumber` | **Ported**; non-CL journals default to the base l10n_latam answer (purchase journals are manual), overridable through `baseResult`. |
| `_float_repr_float_round` | `account_move.py:285-286` | `floatReprFloatRound` | **Ported**: Odoo half-up `float_round` then Python digits; verified that 2.675 formats as '2.68'. |
| `_compute_tax_totals` override | `account_move.py:288-296` | - | **Out of scope**: it only flips `display_in_company_currency` on the report's totals dict. |
| `partner_id_vat` related field | `account_move.py:16` | caller input `partnerVat` | **Out of scope**: a related stored field. |

### Account move amounts

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_l10n_cl_get_amounts` | `account_move.py:190-259` | `moveAmounts` (`lib/move-amounts.ts`) | **Ported** with the domestic/export currency swap, out-invoice sign, VAT and taxable/exempt subtotals, second currency block (total, rate, name), global discounts and the two-decimal VAT percent. Tests cover same-currency, other-currency and export invoices. |
| `_l10n_cl_normalize_currency_name` | not defined in the pinned l10n_cl tree | `normalizeCurrencyName` input | **Gap**: the method is called at `account_move.py:211` and `:225` but defined nowhere in the checkout (a grep over odoo-old finds only the calls); it lives in an addon outside this tree. The port takes it as an optional callback, identity by default, and claims no parity. |
| `_l10n_cl_get_withholdings` | `account_move.py:261-283` | `getWithholdings` | **Ported**: ILA/withholding group lines, the SII-code-matched tax base (absolute), percentage and both rounded amounts. Tax groups are matched by xmlid so the function stays DB-free. |

### Account move line amounts

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_l10n_cl_prices_and_taxes` | `models/account_move_line.py:10-40` | `pricesAndTaxes` (`lib/move-line.ts`) | **Ported** using `pkg-tax`'s `computeAll`: the SII-14 filter, the untaxed unit price when no tax is included, the tax-included unit and subtotal otherwise, and `price_net`. The source's first compute uses `round_globally` and the others the company method; both are parameters. |
| `_l10n_cl_get_line_amounts` | `account_move_line.py:42-142` | `lineAmounts` | **Ported** for non-product lines, the domestic/export currency fields, line sign, electronic-ticket document prices, discounts, rounding, exempt flag and the second-currency block. Tests cover the company currency, electronic tickets, 100% discount, other-currency and export cases. |
| `_format_length` | not defined in the pinned l10n_cl tree | `formatLength` input | **Gap**: called at `account_move_line.py:118` and defined nowhere in the checkout. Optional callback, identity by default, no parity claimed. |
| Line fields read as inputs (`price_subtotal`, `price_total`, `balance`, `label`, `invoice_currency_rate`) | `account_move_line.py` and `account_move.py` | the input interfaces | **Out of scope**: they are computed by the account module; the caller supplies them. |

## Verified versus unknown

Tests live in `packages/addon-l10n-cl/tests/`: `rut`, `document-type`,
`chart`, `template-defaults`, `tax-report`, `move-domain`, `move-post`,
`move-sequence`, `move-amounts`, `withholdings`, `move-line` and
`tax-totals`, plus `partner-company` and `catalogs`.

Verified by those tests: the RUT check digit and its failure classes; the
document-type classifications and six-digit padding; every pinned bundle
count; all template-default targets; the report counts and its auto-sequence
numbers (report 10, column 20, first line 30, last line 340); every domain and
post-check branch; the sequence helpers; the amount computations on
hand-transcribed cases; and that the reference partners' RUTs validate.

Unknown or not implemented:

- ORM loading of any data file, and the chart template loader itself.
- The two methods the pinned source calls but does not define
  (`_l10n_cl_normalize_currency_name`, `_format_length`).
- Report rendering, QWeb templates, PDF/XLSX export and the report engine
  (nothing evaluates the tax report rows).
- Locale-dependent formatting (`formatLang`, `_format_lang_totals`).
- Multi-record behavior: every function decides one record at a time and the
  caller loops.
- Odoo floating-point edge cases beyond the values pkg-currency/pkg-tax and
  the tests cover.

Evidence: `odoo-old/addons/l10n_cl/` (models, data, tests) at commit
67611077d3ee, `odoo-old/addons/l10n_latam_invoice_document/models/`,
`odoo-old/addons/account/models/account_tax.py` and
`packages/addon-l10n-cl/tests/`.

## Out of scope

Views and reports (`views/`, `static/`), translations (`i18n/`),
migrations (`migrations/`), demo data (`demo/`, including
`account_demo.py`'s move creation and posting), the ORM records and their
loading, access rules, and the database sidecars themselves. The sidecar
schemas already exist under `packages/pkg-db/prisma/models/l10n_cl/`; this
package supplies the pure data and behavior, not the writes.
