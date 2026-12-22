# Jordan localization behavior (l10n_jo_edi)

`packages/addon-l10n-jo-edi` ports the pure, DB-free behavior of Odoo 20's
`l10n_jo_edi` addon (Jordan JoFotara e-invoicing, UBL 2.1) at commit
67611077d3ee. The public entry point is `packages/addon-l10n-jo-edi/index.ts`;
`lib/` stays private. Inputs are plain values (no recordsets), and the
functions return a value, a state transition, a node object or the message
Odoo would raise. The ORM models and computes, views, QWeb reports, HTTP
client, static JS dialog, demo data and i18n stay out.

Status is per method, not general parity. **Ported, verified**: the listed
cases are checked against values transcribed from the Odoo source or its XML
test files. **Ported**: implemented but only partly exercised. **Gap**:
behavior deliberately not ported. **Out of scope**: not pure behavior.

## Move-level decisions

Source: `l10n_jo_edi/models/account_move.py` and `__init__.py`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_l10n_jo_edi_is_needed` | `account_move.py:69-75` | `joIsEdiNeeded` | **Ported, verified** for JO customer invoice/refund and non-JO or vendor moves. |
| `_compute_show_reset_to_draft_button` | `account_move.py:77-81` | `joShowResetToDraft` | **Ported, verified**; the ORM filter is the caller's. |
| `_compute_l10n_jo_edi_uuid` | `account_move.py:83-87` | `joInvoiceUuid` | **Ported, verified** with an injected generator; the default is `crypto.randomUUID` (Odoo's `uuid.uuid4`). |
| `_compute_l10n_jo_edi_computed_xml` | `account_move.py:89-96` | `joShouldComputeXml` | **Ported** decision; the XML export itself is assembled by the caller from the ported builders. |
| `_compute_l10n_jo_edi_invoice_type` | `account_move.py:98-107` | `joInvoiceType` | **Ported, verified** for JO (local), another country (export), no country (unset), a preserved 'development' and a non-needed move. |
| `_compute_preferred_payment_method_line_id` | `account_move.py:109-120` | `joExpectedPaymentJournalType` | **Gap**: the journal search and the payment method line assignment are ORM; only the bank/cash preference is ported. |
| `_l10n_jo_edi_get_computed_xml_url` | `account_move.py:122-132` | `joComputedXmlUrl` | **Ported, verified** for the exact query string (field, filename, mimetype, download). |
| `_l10n_jo_qr_code_src` | `account_move.py:134-143` | `joQrCodeSrc` | **Ported, verified**; an unset QR encodes `False` like werkzeug `url_encode`. |
| `_l10n_jo_edi_is_legal` | `account_move.py:145-147` | `joIsLegal` | **Ported, verified**. |
| `_is_sales_refund` | `account_move.py:149-151` | `joIsSalesRefund` | **Ported, verified**. |
| `_get_invoice_scope_code` | `account_move.py:153-161` | `joInvoiceScopeCode` | **Ported, verified** for all six types and the unset fallback. |
| `_get_invoice_payment_method_code` | `account_move.py:163-164` | `joInvoicePaymentMethodCode` | **Ported, verified** for cash, bank and no line. |
| `_get_invoice_tax_payer_type_code` | `account_move.py:166-171` | `joInvoiceTaxPayerTypeCode` | **Ported, verified** for the three types and the unset fallback. |
| `button_draft` | `account_move.py:173-182` | `joDraftResetValues` | **Ported** reset values; the write and `super()` are the caller's. |
| `_get_fields_to_detach` | `account_move.py:184-188` | `joFieldsToDetach` | **Ported, verified**. |
| `_post` | `account_move.py:190-194` | `joPostState` | **Ported** state decision; posting is the caller's. |
| `_get_name_invoice_report` | `account_move.py:196-201` | `joInvoiceReportName` | **Ported, verified** for sent/demo with and without XML and other states; the report template itself is out of scope. |
| `_l10n_jo_build_jofotara_headers` | `account_move.py:203-204` | `joJofotaraHeaders` | **Ported, verified**; the method only delegates to the company. |
| `_send_l10n_jo_edi_request` | `account_move.py:206-207` | — | **Out of scope**: HTTP client. |
| `_submit_to_jofotara` | `account_move.py:209-227` | — | **Out of scope**: web-service call and attachment creation; the XML it encodes comes from the ported builders. |
| `_l10n_jo_edi_get_xml_attachment_name` | `account_move.py:229-230` | `joXmlAttachmentName` | **Ported, verified**. |
| `_l10n_jo_edi_get_validation_errors` | `account_move.py:232-234` | `joValidationErrors` | **Ported, verified**: config errors then field errors. |
| `_l10n_jo_edi_get_field_errors` | `account_move.py:236-293` | `joFieldErrors` | **Ported, verified** for every branch: payment method, invoice type, restricted types, customer/supplier VAT, refund link/currency/reference, negative lines, per-line tax counts, TIN/country and non-Jordan country. English source messages only (the `_()` translation is not ported). |
| `_mark_sent_jo_edi` | `account_move.py:295-297` | `joSentState` | **Ported, verified**; clearing the error is part of the returned state change. |
| `_l10n_jo_edi_send` | `account_move.py:299-311` | `joSendDecision` | **Ported** decision (lock guard, validation-first error, sent/demo state); `_with_locked_records`, the web-service call and the chatter post are gaps. |
| `_post_init_hook` | `__init__.py:4-8` | `joPostInitRounding` | **Ported** chart decision; the company search and write are the caller's. |

## UBL 2.1 export values

Source: `l10n_jo_edi/models/account_edi_xml_ubl_21_jo.py`, on top of
`account_edi_ubl_cii/models/account_edi_xml_ubl_20.py`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `JO_MAX_DP` | `account_edi_xml_ubl_21_jo.py:9` | `JO_MAX_DP` | **Ported**. |
| `HashableNamespace` currency | `account_edi_xml_ubl_21_jo.py:12-17, 36-41` | `JO_CURRENCY` | **Ported**: name JO, 9 decimals, round/is_zero at 9 digits (hashability is a Python dict-key concern and does not apply). |
| `_add_invoice_config_vals` | `account_edi_xml_ubl_21_jo.py:29-42` | `joInvoiceConfigVals`, `JO_CURRENCY` | **Ported, verified** for document type 'invoice' and fixed taxes kept as taxes. |
| `_add_base_lines_edi_ids` | `account_edi_xml_ubl_21_jo.py:44-73` | `joBaseLinesEdiIds` | **Ported, verified** against both `test_credit_notes_lines_matching*` vectors, the smallest-quantity choice, quantity overflow, price/discount precision, skipped document allowance charges and product mismatch. |
| `_add_invoice_base_lines_vals` | `account_edi_xml_ubl_21_jo.py:75-116` | `joGrossSubtotalAndDiscount` | **Gap**: preparing base lines, adding tax details and rounding them is the tax engine's (pkg-tax); the Jordan-specific helpers are ported. |
| `format_float` | `account_edi_xml_ubl_21_jo.py:118-120` | `joFormatFloat` | **Ported, verified** for 3-to-9 decimal rendering (the precision argument is ignored, as in Odoo). |
| `_get_tax_category_code` | `account_edi_xml_ubl_21_jo.py:122-127` | `joTaxCategoryCode` | **Ported, verified** for exempt (Z), taxed (S), zero (O) and no tax (O). |
| `_sanitize_phone` | `account_edi_xml_ubl_21_jo.py:129-130` | `joSanitizePhone` | **Ported, verified** for Odoo's partner phone, a 20-digit value and non-digits. |
| `_add_invoice_header_nodes` | `account_edi_xml_ubl_21_jo.py:136-175` | `joInvoiceHeaderValues` | **Ported, verified** against `type_3.xml`/`type_4.xml` for ProfileID, ID slash replacement, InvoiceTypeCode (381/388 and the 3-digit name), currency codes, BillingReference and the ICV AdditionalDocumentReference. Base UBL header fields and the IssueDate/Note are out of scope. |
| `_add_invoice_accounting_customer_party_nodes` | `account_edi_xml_ubl_21_jo.py:177-184` | `joCustomerContactNode` | **Ported, verified**; the party node itself is `joPartyNode`. |
| `_add_invoice_seller_supplier_party_nodes` | `account_edi_xml_ubl_21_jo.py:186-197` | `joSellerSupplierPartyNode` | **Ported, verified**. |
| `_add_invoice_delivery_nodes` | `account_edi_xml_ubl_21_jo.py:199-200` | — | **Out of scope**: a no-op override; no delivery node is emitted. |
| `_add_invoice_payment_means_nodes` | `account_edi_xml_ubl_21_jo.py:202-213` | `joPaymentMeansNode` | **Ported, verified** against `type_4.xml` (code 10, UN/ECE 4461, slash-replaced instruction note) and the invoice case (no node, it does not call the base method). |
| `_get_party_node` | `account_edi_xml_ubl_21_jo.py:215-237` | `joPartyNode` | **Ported, verified** against `type_1.xml`/`type_3.xml`: no supplier identification, TN for a Jordan customer, PN otherwise, empty VAT for '/' or none. |
| `_get_address_node` | `account_edi_xml_ubl_21_jo.py:239-252` | `joAddressNode` | **Ported, verified** for PostalZone, CountrySubentityCode and Country identification. |
| `_add_document_tax_total_nodes` | `account_edi_xml_ubl_21_jo.py:254-269` | `joDocumentTaxTotal` | **Ported, verified** against `type_1.xml` (income: no TaxTotal), `type_3.xml` (invoice: TaxAmount only), `type_4.xml` (refund: subtotals) and `type_5.xml` (fixed tax excluded from the document total). |
| `_add_invoice_monetary_total_nodes` | `account_edi_xml_ubl_21_jo.py:271-321` | `joMonetaryTotals`, `joMonetaryTotalNode` | **Ported, verified** against `type_3.xml` (1000 / 100 / 990), `type_5.xml` (fixed + percent), `type_1.xml` (no tax), `type_4.xml` (PrepaidAmount 0 on refunds) and a two-line aggregation. |
| `_add_document_allowance_charge_nodes` | `account_edi_xml_ubl_21_jo.py:323-325` | `joDocumentAllowanceCharge` | **Ported, verified**; one node recaps the line discounts. |
| `_get_document_allowance_charge_node` | `account_edi_xml_ubl_21_jo.py:327-343` | `joDocumentAllowanceCharge` | **Ported, verified** against `type_3.xml` and a two-line sum. |
| `_get_tax_subtotal_node` | `account_edi_xml_ubl_21_jo.py:345-348` | `joDocumentTaxSubtotalNode` | **Ported, verified**: the base subtotal without its Percent. |
| `_get_tax_category_node` | `account_edi_xml_ubl_21_jo.py:350-370` | `joTaxCategoryNode` | **Ported, verified** for a percent tax (Percent, VAT) and a fixed tax (no Percent, OTH). |
| `_add_invoice_line_id_nodes` | `account_edi_xml_ubl_21_jo.py:372-375` | `joLineIdNode` | **Ported, verified** for a matched id and the line-index fallback. |
| `_get_line_edi_id` | `account_edi_xml_ubl_21_jo.py:377-379` | `joLineEdiId` | **Ported, verified**: the default id is returned unchanged. |
| `_add_document_line_gross_subtotal_and_discount_vals` | `account_edi_xml_ubl_21_jo.py:381-402` | `joGrossSubtotalAndDiscount` | **Ported, verified** against `type_3.xml`/`type_5.xml`, a 100% discount, a 25% discount, zero quantity and a vector where the 9-decimal unit price changes the subtotal. |
| `_add_invoice_line_amount_nodes` | `account_edi_xml_ubl_21_jo.py:404-407` | `joLineQuantityUnitCode` | **Ported** constant 'PCE'; the quantity text and LineExtensionAmount are base UBL assembly. |
| `_add_invoice_line_allowance_charge_nodes` | `account_edi_xml_ubl_21_jo.py:409-411` | `joLineAllowanceChargeNode` | **Ported** no-op decision; the discount is emitted under Price. |
| `_add_document_line_tax_total_nodes` | `account_edi_xml_ubl_21_jo.py:413-455` | `joLineTaxTotal` | **Ported, verified** against `type_3.xml`, `type_5.xml` (two subtotals, percent-only TaxAmount, RoundingAmount) and income (no node). |
| `_add_invoice_line_item_nodes` | `account_edi_xml_ubl_21_jo.py:457-459` | `joClearItemDescription` | **Ported**; the base item node assembly is out of scope. |
| `_add_document_line_tax_category_nodes` | `account_edi_xml_ubl_21_jo.py:461-463` | `joLineClassifiedTaxCategoryNode` | **Ported** no-op decision: no ClassifiedTaxCategory in Jordan. |
| `_add_invoice_line_price_nodes` | `account_edi_xml_ubl_21_jo.py:465-474` | `joLinePriceNode` | **Ported, verified** against `type_3.xml` (PriceAmount 10.000, discount 100.000). |
| `_get_line_discount_allowance_charge_node` | `account_edi_xml_ubl_21_jo.py:476-487` | `joLinePriceNode` | **Ported, verified**: always emitted, reason DISCOUNT, absolute amount. |

## Submission, company and attachment behavior

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `JoFotaraRejection` | `account_move_send.py:7-13` | `joRejectionDecision` | **Ported** decision and context (`l10n_jo_edi.xml_url`); the exception class and `_format_error_text` are gaps. |
| `_l10n_jo_is_edi_applicable` | `account_move_send.py:19-20` | `joEdiApplicable` | **Ported, verified**. |
| `_get_all_extra_edis` | `account_move_send.py:22-27` | `joExtraEdiLabel` | **Ported, verified** label; registering the EDI in the send wizard is out of scope. |
| `_get_alerts` | `account_move_send.py:33-58` | `joValidationAlerts` | **Ported, verified** for the per-defect grouping, first-seen order and the non-eligible alert; the recordset actions are replaced by move ids. |
| `_get_invoice_extra_attachments` | `account_move_send.py:60-62` | — | **Out of scope**: recordset concatenation. |
| `_get_placeholder_mail_attachments_data` | `account_move_send.py:64-78` | `joPlaceholderAttachment` | **Ported, verified**. |
| `_call_web_service_before_invoice_pdf_render` | `account_move_send.py:84-109` | `joSendDecision` (validation/submission part) | **Out of scope**: HTTP and wizard orchestration; committing the cursor is not portable. |
| `_hook_if_errors` | `account_move_send.py:111-119` | `joRejectionDecision` | **Ported** decision; the formatted error text is a gap (account module). |
| `_l10n_jo_edi_get_config_errors` | `res_company.py:21-38` | `joConfigErrors` | **Ported, verified** for a complete, partially missing and fully missing configuration. |
| `_l10n_jo_build_jofotara_headers` | `res_company.py:40-45` | `joJofotaraHeaders` | **Ported, verified**. |
| `_send_l10n_jo_edi_request` | `res_company.py:47-64` | — | **Out of scope**: HTTP client (timeout, 403, JSON response). |
| `_l10n_jo_is_exempt_tax` | `account_tax.py:7-11` | `joIsExemptTax` | **Gap**: the exempt report tag matching and the tax search are ORM; the id membership is ported. |
| `_except_submitted_invoices_pdfs` | `ir_attachment.py:9-20` | `joInvoicePdfDeleteError` | **Ported, verified** guard decision; the browse/filter/raise is the caller's. |

## Out of scope

- ORM fields, computes with store/depends, recordset iteration, access rules,
  companies and translations of `account_move.py`, `res_company.py`,
  `res_config_settings.py`, `account_tax.py` and `ir_attachment.py`.
- HTTP submission to JoFotara, response handling, attachment creation and
  the commit of the cursor.
- The QWeb invoice report and templates, the views, the static JS error
  dialog, the demo company and the i18n files.
- Data loading and `data/neutralize.sql`.

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-jo-edi/tests/`: the 18
scope/payment/taxpayer codes; header, party, phone, payment-means, tax-category
and subtotal values transcribed from `type_1.xml`, `type_3.xml`,
`type_4.xml` and `type_5.xml`; the monetary totals, document tax total, line
tax total, line price and allowance charge of those vectors; both credit-note line
matching vectors; the 9-decimal gross unit price ordering; and every
validation branch.

Unknown or not implemented:

- Full XML parity: the base UBL nodes (IssueDate, Note, LineExtensionAmount,
  UoM codes, product item fields, etc.) are assembled by the caller, so the
  rewrite does not produce a complete document.
- End-to-end precision against the JoFotara portal: the Odoo precision tests
  run the full tax engine; the rewrite checks the Jordan formulas on supplied
  tax details.
- Python `str.isdigit()` accepts some non-decimal digit characters (for
  example superscripts); the rewrite accepts Unicode decimal digits only.
- The `_()` translations: English source strings are returned.
- Multi-record behavior: every function handles one invoice or one line; the
  caller loops.

Evidence: `odoo-old/addons/l10n_jo_edi` at 67611077d3ee,
`odoo-old/addons/account_edi_ubl_cii/models/account_edi_xml_ubl_20.py`,
`odoo-old/addons/account_edi_ubl_cii/models/account_edi_common.py` and
`packages/addon-l10n-jo-edi/`.
