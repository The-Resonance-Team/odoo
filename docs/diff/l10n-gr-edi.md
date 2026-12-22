# Greece localization behavior

`packages/addon-l10n-gr-edi` ports the pure behavior of Odoo 20's `l10n_gr_edi`
(myDATA) and its Greek CIUS UBL export helpers. The public entry point is
`packages/addon-l10n-gr-edi/index.ts`; every module under `lib/` is private.
The package takes plain values instead of recordsets: no ORM fields, database,
HTTP client or QWeb rendering is ported, so no end-to-end send is claimed.

Sources: `odoo-old/addons/l10n_gr_edi` (Odoo 20, pinned checkout), with
`stdnum.gr.vat` for the VAT helper the addon imports. Expected values are
transcribed from the addon's Python code, from `tests/test_mydata_invoice.py`,
`tests/test_xml_ubl_gr.py` and the XML fixtures under
`tests/test_files/from_odoo/`.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases are
checked by the package tests against values from the Odoo source or fixtures.

### Helpers and classification data

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `street_split` | `utils.py:4-25` | `streetSplit` | **Ported, verified** for empty/None input, trailing numbers with letter and `/`/`-` separators, leading numbers, the trailing-pattern-first order, Greek letters and no number. Python `\w`/`\d` are approximated with Unicode `\p{L}\p{N}_`/`\p{Nd}` (verified for the tested Greek text). |
| `get_pre_error_string` | `utils.py:27-29` | `getPreErrorString` | **Ported, verified** for insertion order and an empty dictionary. |
| `CLASSIFICATION_MAP` | `preferred_classification.py:4-515` | `CLASSIFICATION_MAP` (`lib/classification-map.json`) | **Ported**, all 45 invoice types compared entry by entry with the Python literal. |
| Selection code lists and type flags (`INVOICE_TYPES_SELECTION`, `INVOICE_TYPES_HAVE_INCOME/EXPENSE`, `CLASSIFICATION_CATEGORY_EXPENSE`, `CLASSIFICATION_VAT_SELECTION`, `TYPES_WITH_*`, `COMBINATIONS_WITH_POSSIBLE_EMPTY_TYPE`) | `preferred_classification.py:516-835` | `lib/classification-data.ts` exports | **Ported**, every list compared with the Odoo literal. Labels are UI text and are not ported. |
| `VAT_CATEGORY_TO_RATE`, `VALID_TAX_CATEGORY_MAP`, `VALID_TAX_AMOUNTS` | `preferred_classification.py:837-861` | same names | **Ported**, compared with the Odoo literals (amount order kept). |
| `_get_l10n_gr_edi_available_cls_category` | `preferred_classification.py:919-937` | `availableClassificationCategory` | **Ported, verified** for invoice type 1.1 (Odoo test), the income/expense filters, associate and unknown types. |
| `_get_l10n_gr_edi_available_cls_type` | `preferred_classification.py:939-965` | `availableClassificationType` | **Ported, verified** for tuple categories (Odoo test), `all_above` against the Odoo test's sorted expectation, `blank` categories and unknown combinations. `all_above` is built from a Python `set` in Odoo: its order is unspecified, and the port keeps first-seen order. |
| `_get_l10n_gr_edi_available_cls_vat` | `preferred_classification.py:967-981` | `availableClassificationVat` | **Ported, verified** for expense categories, income categories and unknown combinations. |
| `_compute_l10n_gr_edi_available_cls_category` / `_type` (preferred classification) | `preferred_classification.py:902-917` | the three helpers above | **Ported** through the helpers; the field computes are ORM wiring. |

### `account.move.line`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_l10n_gr_edi_cpv_code` | `account_move_line.py:71-76` | `cpvCodeForLine` | **Ported, verified** for a product code and an empty one. |
| `_compute_l10n_gr_edi_detail_type` | `account_move_line.py:79-83` | — | **Gap**: the compute always clears the field; there is no behavior to port beyond the field default. |
| `_compute_l10n_gr_edi_available_cls_category` | `account_move_line.py:87-110` | `lineAvailableClassificationCategory` | **Ported, verified** for sale income, detail type 1, expense-sending types, purchases, associate types with/without correlation and no type. |
| `_compute_l10n_gr_edi_available_cls_type` / `_cls_vat` | `account_move_line.py:113-125` | `availableClassificationType` / `availableClassificationVat` | **Ported** through the helpers. |
| `_l10n_gr_edi_get_preferred_classification_id` | `account_move_line.py:128-173` | `selectPreferredClassification` | **Ported, verified** for a fiscal-position/product match, the `with_category` domain, the default `1.1 / category1_2 / E3_561_007` row and the case where the default row is filtered out (null). Odoo's ORM search order and creation of the default row are left to the caller. |
| `_compute_l10n_gr_edi_cls_category` / `_cls_type` | `account_move_line.py:175-201` | `computedClassificationValue` | **Ported, verified** for the preferred, kept-current and cleared branches. |
| `_compute_l10n_gr_edi_need_exemption_category` | `account_move_line.py:207-210` | `needTaxExemptionCategory` | **Ported, verified** for one zero tax, one non-zero tax, two taxes and none. |
| `_compute_l10n_gr_edi_tax_exemption_category` | `account_move_line.py:213-220` | `taxExemptionCategory` | **Ported, verified** for the tax default, the `1` fallback, a kept value, a taxed line and a non-Greek move. |

### `account.move`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_from_l10n_gr_edi_document_ids` | `account_move.py:114-129` | `documentSummary` | **Ported, verified** for the first sent/fetched document, error-only documents and none. The caller must pass documents in the model order (`datetime DESC, id DESC`). |
| `_compute_show_reset_to_draft_button` | `account_move.py:131-138` | `blocksResetToDraft` | **Ported, verified** for sent invoice/bill and other states. |
| `_compute_l10n_gr_edi_alerts` | `account_move.py:140-148` | `preErrorDict` | **Ported** as the validation it wraps; the compute's `_origin` handling is ORM. |
| `_compute_l10n_gr_edi_enable_fields` | `account_move.py:150-169` | `mydataEnableFlags` | **Ported, verified** for a posted invoice, an already sent invoice, a fetched bill with/without mark, and the view-only cases. |
| `_compute_l10n_gr_edi_payment_method` | `account_move.py:171-179` | `defaultPaymentMethod` | **Ported, verified** for Greek default/kept and non-Greek cleared. |
| `_compute_l10n_gr_edi_available_inv_type` | `account_move.py:183-191` | `availableInvoiceType` | **Ported, verified** for sale (Odoo test string), purchase and entry. |
| `_compute_l10n_gr_edi_inv_type` | `account_move.py:193-216` | `invoiceType` | **Ported, verified** for defaults, refunds with/without correlation, kept values, entries, fiscal-position preference (available and not) and non-Greek companies. |
| `_compute_l10n_gr_edi_need_fields` | `account_move.py:218-226` | `needInvoiceFields` | **Ported, verified** for correlate types on sale/purchase and mandatory/forbidden payment types. |
| `_l10n_gr_edi_eligible_for_mydata` | `account_move.py:230-236` | `eligibleForMydata` | **Ported, verified** for posted/draft and GR/non-GR. |
| `_get_name_invoice_report` | `account_move.py:238-243` | `invoiceReportName` | **Ported, verified** for sent invoice, sent bill and no state. |
| `_l10n_gr_edi_get_extra_invoice_report_values` | `account_move.py:245-268` | `barcodeReportValues` | **Ported, verified** for the exact `/report/barcode/?` URL of a sent document and an unsent one. |
| `_l10n_gr_edi_add_address_vals` | `account_move.py:270-330` | `addressValues` | **Ported, verified** for a Greek pair, a non-Greek issuer, forbidden-counterpart types, mandatory-counterpart types, a non-Greek counterpart and `EL`/`GR` removal. Odoo's ISO-8859-7 byte encoding of names/cities is **not** ported (Unicode strings are kept). |
| `_l10n_gr_edi_add_payment_method_vals` | `account_move.py:332-357` | `paymentDetails` | **Ported, verified** for the zero entry of a mandatory type, a forbidden-payment type, matched debits/credits and the debit-before-credit order across terms. |
| `_l10n_gr_edi_common_base_line_details_values` | `account_move.py:359-389` | `commonBaseLineDetailsValues` | **Ported, verified** for income, expense, VAT classification, the `X` prefix and no category. |
| `_l10n_gr_edi_add_sum_classification_vals` | `account_move.py:391-442` | `sumClassificationValues` | **Ported, verified** for the invoice fixture lines, aggregation in first-seen order and an empty list. Odoo mutates the input dictionary; the port returns the summaries. |
| `_l10n_gr_edi_get_invoices_xml_vals` | `account.move.py:444-501` | `invoiceXmlValues`, `invoicesXmlValues`, `invoiceDetailValues` | **Ported, verified** against `mydata_invoice.xml` (complete values), the forbidden quantity of `mydata_invoice_11_2.xml`, a category 7 line and multi-invoice wrapping. Odoo's `__move__` mapping key is not returned. |
| `_l10n_gr_edi_get_expense_classification_xml_vals` | `account_move.py:503-531` | `expenseClassificationXmlValues` | **Ported, verified** against `mydata_cls_expense.xml` and a missing mark. |
| `_l10n_gr_edi_get_pre_error_dict` | `account_move.py:533-631` | `preErrorDict` | **Ported, verified** for every message the Odoo tests assert (credentials, invoice type, missing cls category/type, allowed empty type, multi tax, missing tax, missing exemption, invalid amount) plus posted state, company/partner VAT and ZIP, mandatory counterpart, forbidden classification and skipped section/note lines. Odoo's action dictionaries are replaced by a `target` (`company`, `partner`, `gr_settings`). |
| `_l10n_gr_edi_send_invoices`, `_l10n_gr_edi_send_expense_classification` | `account_move.py:633-647` | — | **Out of scope**: HTTP client, document creation and XML rendering. |
| `l10n_gr_edi_try_send_invoices`, `l10n_gr_edi_try_send_expense_classification` | `account_move.py:649-678` | `preErrorDict` | **Gap**: the validation is ported, but the error-document creation, commit and `UserError` raising are ORM side effects. |
| `_l10n_gr_edi_try_send_batch` | `account_move.py:680-691` | `batchSendGuard` | **Ported, verified** for the sale refusal, the not-ready refusal and ready bills. |
| `_need_ubl_cii_xml` | `account_move.py:693-703` | `needUblCiiXml` | **Ported, verified** for `ubl_gr` with/without mark, another format and a false base answer. |

### `account.move.send`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_is_gr_edi_applicable` | `account_move_send.py:8-10` | `isGrEdiApplicable` | **Ported, verified** for both flag values. |
| `_is_applicable_to_move` | `account_move_send.py:12-22` | `isApplicableToMove` | **Ported, verified** for marked/unmarked `ubl_gr`, the partner Peppol format fallback, another method, another country and a false base answer. |
| `_get_all_extra_edis` | `account_move_send.py:24-28` | `extraEdis`, `GR_EDI_EXTRA_EDI` | **Ported, verified** for keeping base extras and the myDATA label. |
| `_get_alerts` (Greek Peppol part) | `account_move_send.py:42-52` | `peppolRequiresMydata`, `PEPPOL_REQUIRES_MYDATA_MESSAGE` | **Ported, verified** for the alert condition and its exact message. The document-alert branch is ORM (recordset display names and actions). |
| `_call_web_service_before_invoice_pdf_render` (error block) | `account_move_send.py:66-85` | `invoiceSendError` | **Ported, verified** for an errored `gr_edi` invoice, a sent one and one without `gr_edi`. The actual send call is out of scope. |

### `l10n_gr_edi.document`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_make_mydata_request` | `l10n_gr_edi_document.py:10-68` | — | **Out of scope**: HTTP client and lxml response parsing. |
| `_l10n_gr_edi_get_document_state` | `l10n_gr_edi_document.py:99-104` | `documentState` | **Ported, verified** for the four combinations. |
| `_l10n_gr_edi_get_document_record_vals` | `l10n_gr_edi_document.py:106-107` | covered by `errorDocumentValues`/`sentDocumentValues` | **Ported** (the `move_id` value). |
| `_l10n_gr_edi_get_xml_template` | `l10n_gr_edi_document.py:110-112` | `xmlTemplateForRecord` | **Ported, verified** for purchase and sale. |
| `_l10n_gr_edi_get_error_states` | `l10n_gr_edi_document.py:114-115` | `MYDATA_ERROR_STATES` | **Ported, verified**. |
| `_l10n_gr_edi_create_error_document` | `l10n_gr_edi_document.py:118-138` | `errorDocumentValues`, `attachmentName` | **Ported, verified** for the values and the `mydata_*.xml` name. Attachment creation is ORM. |
| `_l10n_gr_edi_create_sent_document` | `l10n_gr_edi_document.py:140-167` | `sentDocumentValues` | **Ported, verified** for a bill with classification mark and an invoice without it. |
| `_l10n_gr_edi_handle_send_result` | `l10n_gr_edi_document.py:169-207` | `planSendResult` | **Ported, verified** for a top-level error, indexed sent/error entries and an empty response. Unlinking previous error documents and creating attachments are left to the caller; Odoo's response order is insertion order while JS orders integer keys ascending (documented limitation). |
| `_l10n_gr_edi_generate_xml_content` | `l10n_gr_edi_document.py:209-211` | — | **Out of scope**: QWeb rendering, XML cleanup and ISO-8859-7 serialization. |
| `action_download` | `l10n_gr_edi_document.py:213-217` | — | **Out of scope**: URL action. |

### UBL GR (CIUS) export

The UBL base builder (`account_edi_ubl_cii`'s `ubl_bis3`) is not ported; only the GR-specific deltas are.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_export_invoice_filename` | `account_edi_xml_ubl_gr.py:11-12` | `exportInvoiceFilename` | **Ported, verified**. |
| `_format_greek_invoice_number` | `account_edi_xml_ubl_gr.py:14-28` | `greekInvoiceNumber` | **Ported, verified** against both fixture headers and a missing branch/type. Uses `stdnum.gr.vat.compact`, reimplemented as `greekVatCompact`. |
| `_add_invoice_header_nodes` | `account_edi_xml_ubl_gr.py:30-44` | `addInvoiceHeaderNodes` | **Ported, verified** for the BT-1 id and the BT-10 buyer reference (fixture), and its absence. The base header nodes are out of scope. |
| `_get_invoice_node` | `account_edi_xml_ubl_gr.py:46-79` | `addInvoiceNodeGreekValues` | **Ported, verified** for the M.AR.K reference, project/contract references, the single-reference wrapping, a credit note with the original number and one without a reversed entry (fixtures). |
| `_ubl_add_party_endpoint_id_node` | `account_edi_xml_ubl_gr.py:81-86` | `addPartyEndpointId` | **Ported, verified** for scheme 9933, another scheme and no endpoint. |
| `_ubl_add_party_identification_nodes` | `account_edi_xml_ubl_gr.py:88-101` | `addPartyIdentification` | **Ported, verified** for the customer (fixture), a supplier and no code. |
| `_add_invoice_line_item_nodes` | `account_edi_xml_ubl_gr.py:103-120` | `addLineItemNodes` | **Ported, verified** for an existing item node, a created one and no CPV code (fixtures). |
| `_export_invoice_constraints` / `_validate_greek_business_rules` | `account_edi_xml_ubl_gr.py:122-154` | `greekBusinessRuleConstraints` | **Ported, verified** for the clean fixture invoice, each header rule's code and message, a correlated credit note and the BT-158 line rule. The base constraints are out of scope. |

### Other models

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_l10n_gr_edi_get_vat_category` | `account_tax.py:16-26` | `vatCategoryForTax` | **Ported, verified** for every mapped rate, the 4% article 31 case (Odoo test's `[6, 10, 9]`), `int()` truncation and an unknown amount (Odoo `KeyError`, here `RangeError`). The article 31 tax set comes from chart-template refs; the caller passes `isArticle31Vat4Tax`. |
| `_compute_l10n_gr_edi_branch_number` | `res_partner.py:31-37` | `branchNumberForCountry` | **Ported, verified** for GR default/kept and other countries. |
| `_check_l10n_gr_edi_contracting_authority_format` | `res_partner.py:7,39-45` | `contractingAuthorityCodeError`, `isValidContractingAuthorityCode`, `CONTRACTING_AUTHORITY_CODE_REGEX` | **Ported, verified** for the real code, empty, malformed codes and the Greek-only constraint. Odoo raises `ValidationError`; the port returns its message. |
| `_get_edi_builder` | `res_partner.py:47-50` | — | **Out of scope**: registry dispatch to the EDI builder record. |
| `_get_suggested_invoice_edi_format` | `res_partner.py:52-53` | `suggestedInvoiceEdiFormat` | **Ported, verified** for code, name and neither (`undefined` means the base decides). |
| `_get_ubl_cii_formats_info` | `res_partner.py:55-57` | `UBL_GR_FORMAT_INFO` | **Ported, verified** for the GR entry; merging with the base info is left to the caller. |
| `_prepare_default_reversal` | `wizard/account_move_reversal.py:8-12` | `prepareDefaultReversal` | **Ported, verified** for a marked Greek invoice, an unmarked one and a non-Greek one. |
| `_cron_l10n_gr_edi_fetch_invoices` | `res_company.py:25-127` | — | **Out of scope**: HTTP client, lxml parsing and ORM bill creation. |
| Field definitions (`account_fiscal_position.py`, `product_template.py`, `res_config_settings.py`, `account_move.py`/`account_move_line.py` fields) | see sources | — | **Out of scope**: schema and UI. |
| `data/*` (`template.xml`, `ir_cron.xml`, `neutralize.sql`), `views/*`, `security/*`, `i18n/*` | addon data | — | **Out of scope**: ORM loading, QWeb templates, views and reports. |

## Supporting external helpers

| Helper | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `stdnum.gr.vat.compact` | `stdnum/gr/vat.py` | `greekVatCompact` | **Ported, verified** for the 8-digit padding, prefix and separator stripping and empty input. Odoo calls it at `account_edi_xml_ubl_gr.py:19` and `:84`. |
| `stdnum.gr.vat.calc_check_digit` | `stdnum/gr/vat.py` | `greekVatCheckDigit` | **Ported, verified** for two numbers. |
| `stdnum.gr.vat.validate` | `stdnum/gr/vat.py` | `isValidGreekVat` | **Ported, verified** for a valid VAT, a wrong check digit, a wrong length and non-digits. Not called by the addon; ported as part of the same external helper. |

## Verified versus unknown

Verified by the package tests (`packages/addon-l10n-gr-edi/tests/`): the
classification data compared with the Odoo literals, the two Odoo
classification tests, the invoice and expense-classification payload values
against the XML fixtures, the UBL GR node deltas against both fixtures, every
pre-send error message asserted by the Odoo tests, the send/state decisions and
the partner helpers.

Unknown or not implemented:

- ORM fields, computes/store wiring, recordset iteration, access rules,
  company context, translations and every database side effect.
- QWeb rendering of `template.xml`, XML cleanup and ISO-8859-7 serialization;
  the port produces the template values only.
- HTTP calls to myDATA (send and fetch), response XML parsing and the
  document creation/commit flow.
- Views, PDF report and barcode rendering, cron data and i18n.
- Python `set` ordering in `all_above`, JS integer-key ordering in
  `planSendResult`, and full Unicode equivalence of the `streetSplit`
  regular expressions.
- ISO-8859-7 byte encoding of non-Greek issuer/counterpart names and cities.
- `l10n_gr_edi_e_invoo_bridge` and other modules extending this addon.

Evidence: `/home/xiro/workspace/odoo-rewrite/odoo-old/addons/l10n_gr_edi`
(Odoo 20 checkout, read-only), the `stdnum` Greek VAT helper, and the tests
under `packages/addon-l10n-gr-edi/tests/`.
