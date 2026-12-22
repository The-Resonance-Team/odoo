# Indonesia e-Faktur (Coretax)

## Scope

Odoo 20 `l10n_id_efaktur_coretax` extends Indonesian accounting with the
Coretax e-Faktur export: XML values per invoice and per good/service line, the
download pre-checks, and the `l10n_id_efaktur_coretax.document` that stores
the generated file. Its Python side is the nine models under `models/`, one
controller, and QWeb/CSV data.

The rewrite lives in `packages/addon-l10n-id-efaktur-coretax`: one root entry
point, `index.ts`, with the implementation private under `lib/`. It imports
`@odoo/pkg-currency` (Odoo float rounding and comparison) and `@odoo/pkg-tax`
(`float_repr`); it imports no addon, so it has no addon tier in
`.dependency-cruiser.cjs`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_id_efaktur_coretax/` unless stated otherwise).
The base `l10n_id` localization is not ported in this repo, so the chart
template itself is outside this package; the tax-group xmlids it defines are
kept as string keys.

"Ported" means the pure body is in the package and unit-tested. It does not
mean the ORM wiring, the QWeb rendering or the HTTP download around it is
ported.

## Method mapping

### `account.move` (`models/account_move.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `COUNTRY_CODE_MAP` | `6-35` | `COUNTRY_CODE_MAP`, `buyerCountryCode` in `lib/country-codes.ts` | **Ported**: all 250 alpha-2 -> alpha-3 entries, checked key-for-key against the source; a missing or unknown code returns undefined (Odoo's `None`). Evidence `tests/reference-data.test.ts`. |
| `TAX_TRANSACTION_CODE` | `37-48` | `TAX_TRANSACTION_CODE` in `lib/selections.ts` | **Ported**: the ten values and labels. Evidence `tests/reference-data.test.ts`. |
| `l10n_id_coretax_add_info_07`, `l10n_id_coretax_facility_info_07`, `l10n_id_coretax_add_info_08`, `l10n_id_coretax_facility_info_08` | `54-147` | `ADD_INFO_07`, `FACILITY_INFO_07`, `ADD_INFO_08`, `FACILITY_INFO_08` | **Ported** as selection data (31/31/10/10 entries). The stored fields themselves are out of scope. |
| `l10n_id_coretax_efaktur_available`, `l10n_id_coretax_document`, `l10n_id_coretax_custom_doc`, `l10n_id_coretax_custom_doc_month_year`, `l10n_id_kode_transaksi` | `150-171` | fields of the input types | **Out of scope**: field storage and views; the values are inputs of the ported functions. |
| `_compute_kode_transaksi` | `173-177` | `computeKodeTransaksi` | **Ported**: the commercial partner's code is copied, null included. Evidence `tests/move-decisions.test.ts`. |
| `_compute_l10n_id_coretax_efaktur_available` | `179-191` | `isEfakturAvailable` | **Ported**: country ID, `out_invoice` and at least one line tax. Evidence `tests/move-decisions.test.ts`. |
| `_compute_l10n_id_coretax_facility_info` | `194-204` | `facilityInfoFromAddInfo` | **Ported**: only codes 07/08, TD.005xx -> TD.011xx by last two characters; null means "no change". Evidence `tests/reference-data.test.ts` (Odoo `test_efaktur_change_facility_add_info`). |
| `_compute_l10n_id_coretax_add_info` | `206-215` | `addInfoFromFacilityInfo` | **Ported**: the inverse direction. Same evidence. |
| `_validate_tax_groups` | `217-283` | `validateTaxGroups` in `lib/tax-groups.ts` | **Ported** per invoice: PPN/STLG group counts, luxury/non-luxury/STLG line combinations and the 0% rules of codes 01-06/09/10 versus 07/08, with Odoo's messages. The recordset loop is the caller's. The `can only have one STLG group` branch is unreachable in Odoo too (the groups are a set). Evidence `tests/tax-groups.test.ts`. |
| `download_efaktur` | `285-373` | `checkDownloadCompanies`, `collectDownloadErrors`, `formatDownloadValidationError`, `documentLinkDecision`, `documentMismatchAction`, `DOCUMENT_MISMATCH_MESSAGE` in `lib/download.ts` | **Gap** for the effects: it creates the document, writes it on the invoices and raises UserError/ValidationError/RedirectWarning. **Ported** are the decisions and messages: multi-company guard, ordered reason list, ValidationError body, create/download/redirect branch and the redirect action. The down-payment and negative-line checks receive their account-side detection as inputs. Evidence `tests/download.test.ts`. |
| `download_xml` | `374-375` | `downloadAttachmentsAction` | **Ported** as the act_url action; the HTTP response is out of scope. |
| `_l10n_id_coretax_build_invoice_vals` | `377-417` | `buildInvoiceVals` in `lib/invoice.ts` | **Ported**: every TaxInvoice header value, the buyer-document mapping, the country map, the TKU suffixes and the 07/08 AddInfo/FacilityStamp. `_display_address(separator=' ')` is an input because it belongs to the base partner port. Evidence `tests/invoice-vals.test.ts` and the sample.xml golden in `tests/xml.test.ts`. |
| `_l10n_id_coretax_dispatch_negative_lines` | `419-443` | `markNegativeLinesAsGlobalDiscount`, `remainingNegativeBaseLines` in `lib/negative-lines.ts` | **Gap**: the proportional distribution and rounding are `account.tax`'s (`_dispatch_global_discount_lines`, `_squash_global_discount_lines`, `_add_and_round_raw_gross_total_excluded_and_discount`), which pkg-tax explicitly defers. **Ported** is the addon-owned part: keep taxed product base lines, mark untyped negative lines as global discounts, and report lines still negative afterwards. Evidence `tests/invoice-vals.test.ts`. |
| `prepare_efaktur_vals` | `445-460` | `prepareEfakturVals` | **Ported** for posted moves, header plus one GoodService per base line. The preceding dispatch is the gap above, so lines are supplied already distributed. Evidence `tests/invoice-vals.test.ts`. |

### `account.move.line` (`models/account_move_line.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_l10n_id_coretax_is_negative_line` | `10-16` | `isNegativeLine` in `lib/negative-lines.ts` | **Ported**: `float_compare(price_subtotal, 0, currency.rounding) < 0`. Evidence `tests/move-decisions.test.ts`. |
| `_l10n_id_coretax_build_invoice_line_vals` | `18-91` | `buildInvoiceLineVals` in `lib/invoice.ts` | **Ported**: Opt by product type, code and unit fallbacks, newline flattening, the PPN/STLG split, OtherTaxBase (11/12 for non-luxury PPN, the tax base otherwise, 0 without PPN), and VAT/STLG recomputed from the rounded base, formatted with `float_repr`. Qty and the rates keep Python's float rendering. Evidence `tests/invoice-vals.test.ts` with the Odoo vectors (`test_efaktur_xml_other_tax_base_per_tax_group`, `test_efaktur_tax_include_with_discount`, `test_efaktur_with_new_tax_group_in_different_line`). |

### `l10n_id_efaktur_coretax.document` (`models/efaktur_document.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| model fields (`name`, `company_id`, `active`, `invoice_ids`, `attachment_id`) | `9-26` | none | **Out of scope**: storage, mail thread mixin and the invoice domain. |
| `_compute_name` | `28-36` | `documentName` in `lib/download.ts` | **Ported**: sorted invoice names, first and last only, joined with "....", inside "YYYYMMDD - Efaktur (...)". Evidence `tests/download.test.ts`. |
| `action_download` | `38-46` | `downloadAttachmentsAction`, `downloadAttachmentsUrl`, `downloadResponseKind`, `zipFileName` | **Ported** as decisions: the attachment route, the act_url action and one-raw/many-zip. The HTTP controller response and the attachment access check are out of scope. Evidence `tests/download.test.ts`. |
| `_generate_xml` | `48-86` | `documentGenerationError`, `attachmentFileName`, `generationMessage` | **Ported** decisions: the transaction-code and customer-invoice guards in order, the timestamped attachment name and the chatter text. Writing `ir.attachment` and `message_post` are **Out of scope**. Evidence `tests/download.test.ts`. |
| `_generate_efaktur_invoice` | `88-93` | `buildEfakturXml` in `lib/xml.ts` | **Ported** structure: TaxInvoiceBulk, TIN, one TaxInvoice per prepared invoice and its ListOfGoodService, in template order. The QWeb renderer and `cleanup_xml_node` are out of scope; the output is the equivalent compact XML. Evidence `tests/xml.test.ts` against `tests/results/sample.xml`. |
| `action_regenerate` | `94-95` | `generationMessage(true)` | **Out of scope** as a button; only its message is represented. |

### Product, UoM and partner models

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `EfakturProductCode._compute_display_name` | `models/product_code.py:16-18` | `productCodeDisplayName` in `lib/efaktur-codes.ts` | **Ported**: "code - description". Evidence `tests/reference-data.test.ts`. |
| `EfakturProductCode._search_display_name` | `models/product_code.py:20-26` | `productCodeSearchDomain` | **Ported** for the reversible branch (exactly one " - "); the `super()` ORM search is out of scope and represented by null. Evidence `tests/reference-data.test.ts`. |
| `ProductTemplate._compute_l10n_id_product_code` | `models/product_template.py:18-25` | `defaultProductCodeXmlid`, `defaultProductCode` | **Ported**: service products get `product_code_000000_service`, everything else `product_code_000000_goods`; both codes are 000000. Evidence `tests/reference-data.test.ts`. |
| `l10n_id_buyer_document_type`, `l10n_id_buyer_document_number`, `l10n_id_kode_transaksi` | `models/res_partner.py:8-22` | `BUYER_DOCUMENT_TYPES`, `DEFAULT_BUYER_DOCUMENT_TYPE`, `DEFAULT_TRANSACTION_CODE` | **Ported** as selections and defaults (TIN, 04); field storage is out of scope. |
| `_l10n_id_efaktur_tku_branch` | `models/res_partner.py:26-30` | `tkuBranch` in `lib/partner.ts` | **Ported**: stripped ID_TKU or '000000'. Evidence `tests/reference-data.test.ts`. |
| `_compute_is_company` | `models/res_partner.py:32-45` | `computePartnerIsCompany` | **Ported** for Indonesian partners: child with non-zero TKU is a company, commercial partner by VAT prefix 0/10. Null means the base compute decides; that base branch is out of scope. Evidence `tests/reference-data.test.ts` (Odoo `test_l10n_id_is_company.py`). |
| `EfakturUomCode._compute_display_name` | `models/uom_code.py:13-17` | `uomCodeDisplayName` | **Ported**: "name (code)". Evidence `tests/reference-data.test.ts`. |
| `Uom.l10n_id_uom_code` | `models/uom_uom.py:9-13` | `UOM_CODES`, `UOM_CODE_BY_UOM_XMLID`, `efakturUomCode` | **Ported** as data: all 39 UoM codes and all 13 uom.uom.csv mappings, checked against the CSVs. The stored Many2one is out of scope. |

### Data and controller

| Odoo 20 artifact | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `data/l10n_id_efaktur_coretax.product.code.csv` | 1968 rows | `DEFAULT_PRODUCT_CODE` and the two default records | **Gap**: the catalog is ORM-loaded data; only the records the Python names (000000 goods/service) are represented. |
| `data/l10n_id_efaktur_coretax.uom.code.csv` | 39 rows | `UOM_CODES` | **Ported** as data, verified against the CSV. |
| `data/uom.uom.csv` | 13 rows | `UOM_CODE_BY_UOM_XMLID` | **Ported** as data, verified against the CSV. |
| `data/efaktur_templates.xml` | whole file | `buildEfakturXml` | **Ported** as the element structure and order; QWeb evaluation and whitespace cleanup are out of scope. |
| `data/ir_action.xml`, `views/`, `security/`, `i18n/` | whole files | none | **Out of scope**: server action, views, access rules and translations. |
| `controllers/download_efaktur.py` | `10-42` | `downloadResponseKind`, `zipFileName` | **Ported** the raw-versus-zip decision and the zip name; headers, access checks, the attachment content and `_build_zip_from_attachments` are **Out of scope**. |

## Out of scope

- ORM fields, computes, onchanges, constraints, record rules and the mail
  thread/activity mixins.
- Views, menus, security CSV, server actions, translations and assets.
- QWeb rendering and `cleanup_xml_node`; the HTTP controller and attachment
  storage/download.
- The `l10n_id` chart template, taxes and accounts themselves (not ported in
  this repo) and the base `res.partner._display_address` /
  `_compute_is_company` super implementations.
- `account.tax`'s global-discount distribution, the account-module down
  payment detection, and the `_get_rounded_base_and_tax_lines` tax-details
  computation the line builder consumes.

## Unknown

- No differential run against Odoo: the vectors come from the Odoo source and
  its tests, not from an executed Odoo.
- The full product-code catalog is not represented, so no product code outside
  the 000000 defaults is verified.
- Python versus JavaScript number rendering agrees for the tested quantities
  and rates; Python switches to scientific notation at 1e16 while JS does at
  1e21, and tiny exponents are normalized, not exhaustively compared.
- Multi-record loops (one invoice, one line at a time here) and the order in
  which Odoo's recordset iterates partners are the caller's responsibility.

## Intentional differences

- Recordsets and ORM fields are plain input objects; Odoo's `False` becomes
  null; record ids are numbers.
- Messages are returned in English, the source of Odoo's translated strings;
  the caller raises and translates. `formatDownloadValidationError` returns
  null instead of raising ValidationError.
- Qty, VATRate and STLGRate are pre-rendered strings in the payload because
  Python's `str` keeps ".0" on floats and JavaScript's does not.
- A line with several STLG taxes takes the first amount; Odoo would raise a
  singleton error on `stlg_tax.amount`.
- A missing buyer VAT contributes an empty prefix to BuyerTin/BuyerIDTKU; Odoo
  would concatenate `False`. The download pre-check requires the VAT first.
- The country map and the selection/catalog data were checked against the
  source by extraction; the long selection labels are transcribed, with first
  and last values asserted in tests.
