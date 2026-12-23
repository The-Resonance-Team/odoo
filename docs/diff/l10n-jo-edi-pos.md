# Jordan POS localization behavior (l10n_jo_edi_pos)

`packages/addon-l10n-jo-edi-pos` ports the pure, DB-free behavior of Odoo 20's
`l10n_jo_edi_pos` addon (Jordan JoFotara e-invoicing in the Point of Sale) at
commit 67611077d3ee. The public entry point is
`packages/addon-l10n-jo-edi-pos/index.ts`; `lib/` stays private. Inputs are
plain values (no recordsets), and the functions return a value, a state
transition, a node object or the message Odoo would raise. The package depends
on the parent `@odoo/addon-l10n-jo-edi` for the shared Jordan precision, UBL and
validation helpers.

Status is per method, not general parity. **Ported, verified**: the listed
cases are checked against values transcribed from the Odoo source or its
tests. **Ported**: implemented but only partly exercised. **Gap**: behavior
deliberately not ported. **Out of scope**: not pure behavior.

## POS order model

Source: `l10n_jo_edi_pos/models/pos_order.py`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_l10n_jo_edi_pos_uuid` | `pos_order.py:39-43` | `joPosUuid` | **Ported, verified** for a Jordan order without UUID, an existing UUID and a non-Jordan order; the generator is injectable and defaults to `crypto.randomUUID` (Odoo's `uuid.uuid4`). |
| `_onchange_l10n_jo_edi_pos_state` | `pos_order.py:45-47` | `joPosQrOnStateChange` | **Ported**: the onchange clears the QR (returns null); the field write is the caller's. |
| `_get_order_scope_code` | `pos_order.py:49-50` | `joPosScopeCode` | **Ported, verified**. |
| `_l10n_jo_edi_pos_get_payment_type` | `pos_order.py:52-58` | `joPosPaymentType` | **Ported, verified** for no payment, all cash, all bank, duplicates and mixed methods. |
| `_get_order_payment_method_code` | `pos_order.py:60-61` | `joPosPaymentMethodCode` | **Ported, verified** for cash, receivable and no type. |
| `_get_order_tax_payer_type_code` | `pos_order.py:63-68` | `joPosTaxPayerTypeCode` | **Ported, verified** for all three types and the unset fallback. |
| `_submit_to_jofotara` | `pos_order.py:70-86` | `joPosSubmissionResult` | **Ported** response decision (lone error, otherwise `str(EINV_QR)`). **Out of scope**: the HTTP call, base64 payload and the `ir.attachment` creation. |
| `_l10n_jo_edi_pos_get_xml_attachment_name` | `pos_order.py:88-89` | `joPosXmlAttachmentName` | **Ported, verified**. |
| `_l10n_jo_edi_get_field_errors` | `pos_order.py:91-118` | `joPosFieldErrors` | **Ported, verified** for every branch: refund original state, return reason, negative price/quantity, mixed or missing payment methods, the JOD customer threshold (compared at 0.001) and the per-line tax counts. English source messages only (the `_()` translation is not ported). |
| `_l10n_jo_edi_get_validation_errors` | `pos_order.py:120-122` | `joPosValidationErrors` | **Ported, verified**: config errors (parent `l10n_jo_edi`) then field errors. |
| `_l10n_jo_edi_send` | `pos_order.py:124-139` | `joPosSendDecision` | **Ported, verified** decision (validation wins over the web-service error, To Send plus `to_invoice = False` on error, sent/demo on success). The record loop, linking and chatter post are the caller's. |
| `action_pos_order_paid` | `pos_order.py:141-149` | `joPosShouldSendOnPaid` | **Ported, verified** condition; `super()` and the send are the caller's. |
| `button_l10n_jo_edi_pos` | `pos_order.py:151-163` | `joPosErrorNotification` | **Ported**: the danger `display_notification` client action. |
| `_compute_l10n_jo_edi_pos_computed_xml` | `pos_order.py:165-172` | `joPosShouldComputeXml` | **Ported, verified** decision; the XML export is assembled by the caller from the ported builders. |
| `download_l10n_jo_edi_pos_computed_xml` | `pos_order.py:174-185` | `joPosComputedXmlUrl`, `joPosDownloadGuard` | **Ported, verified** for the URL query string and the ValidationError text; raising the error is the caller's. |
| `_is_single_jo_order` | `pos_order.py:187-188` | `joPosIsSingleOrder` | **Ported, verified**. |
| `_prepare_invoice_vals` | `pos_order.py:190-203` | `joPosInvoiceVals` | **Ported, verified** field mapping; the `account.payment.method.line` search is the caller's (its id is an input). |
| `_generate_pos_order_invoice` | `pos_order.py:205-208` | `joPosInvoiceLinkDecision` | **Ported** decision; creating the invoice is the caller's. |
| `_link_xml_and_qr_to_invoice` | `pos_order.py:210-224` | `joPosInvoiceLinkDecision` | **Ported, verified** for the single-Jordan-invoice guards; the attachment copy is the caller's. |

## POS UBL 2.1 export values

Source: `l10n_jo_edi_pos/models/pos_edi_ubl_21_jo.py`, on top of
`pos_edi_ubl/models/pos_edi_ubl_21.py` and `account_edi_ubl_cii`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `HashableNamespace` currency | `pos_edi_ubl_21_jo.py:11-17, 53-61` | `JO_POS_CURRENCY` | **Ported**: name JOD, 9 decimals, round/is_zero at 9 digits (hashability is a Python dict-key concern and does not apply). |
| `format_float` | `pos_edi_ubl_21_jo.py:25-27` | `joPosFormatFloat` | **Ported, verified** for 3-to-9 decimal rendering (the precision argument is ignored, as in Odoo). |
| `_get_tax_category_code` | `pos_edi_ubl_21_jo.py:29-34` | `joPosTaxCategoryCode` | **Ported, verified** for exempt (Z), taxed (S), zero (O) and no tax (O). |
| `_sanitize_phone` | `pos_edi_ubl_21_jo.py:36-37` | `joPosSanitizePhone` | **Ported, verified** for digits, a 20-digit value and none. |
| `_get_pos_order_node` | `pos_edi_ubl_21_jo.py:39-42` | `joPosSellerSupplierPartyNode` | **Gap**: the base POS document composition is `pos_edi_ubl`; the Jordan addition (the seller party node) is ported. |
| `_add_pos_order_config_vals` | `pos_edi_ubl_21_jo.py:44-61` | `joPosConfigVals`, `JO_POS_CURRENCY` | **Ported, verified** for the forced invoice document type, fixed taxes kept as taxes, the refund flag read from the base type before the overwrite, and the sales/income flags. |
| `_add_pos_order_currency_vals` | `pos_edi_ubl_21_jo.py:63-65` | `joPosCurrencyName` | **Ported, verified**: 'JO'. |
| `_add_base_lines_edi_ids` | `pos_edi_ubl_21_jo.py:67-96` | `joPosBaseLinesEdiIds` | **Ported, verified** against both `test_credit_notes_lines_matching*` vectors (with POS negative quantities), the smallest-quantity choice, overflow, precision and skipped document allowance charges. |
| `_add_pos_order_base_lines_vals` | `pos_edi_ubl_21_jo.py:98-131` | `joPosGrossSubtotalAndDiscount`, `joPosDiscountAmount` | **Gap**: preparing base lines, computing tax details at `round_per_line`, rounding them and re-reading the `round_globally` raw totals is the tax engine's; the Jordan-specific arithmetic is ported. |
| `_add_document_line_gross_subtotal_and_discount_vals` | `pos_edi_ubl_21_jo.py:133-154` | `joPosGrossSubtotalAndDiscount` | **Ported, verified** for a 10% discount, a 100% discount and a zero quantity. |
| `_add_pos_order_discount_vals` | `pos_edi_ubl_21_jo.py:156-162` | `joPosDiscountAmount` | **Ported, verified**: the sum of the absolute line discounts. |
| `_get_payment_method_code` | `pos_edi_ubl_21_jo.py:164-165` | `joPosInvoiceTypeCodeName` | **Ported, verified** for the '011'/'021' payment-method vectors. |
| `_add_pos_order_header_nodes` | `pos_edi_ubl_21_jo.py:167-192` | `joPosHeaderValues` | **Ported, verified** for ProfileID, slash-replaced ids, UUID, the testing-mode and real issue dates, InvoiceTypeCode 381/388 with the three-digit name, note, both currency codes, the refund BillingReference (absolute total at 3-to-9 decimals) and the ICV reference. The base header fields it merges into are `pos_edi_ubl`. |
| `_add_pos_order_accounting_customer_party_nodes` | `pos_edi_ubl_21_jo.py:194-200` | `joPosCustomerContactNode` | **Ported, verified**; the party node itself is `joPosPartyNode`. |
| `_add_pos_order_seller_supplier_party_nodes` | `pos_edi_ubl_21_jo.py:202-209` | `joPosSellerSupplierPartyNode` | **Ported, verified**. |
| `_add_pos_order_payment_means_nodes` | `pos_edi_ubl_21_jo.py:211-216` | `joPosPaymentMeansNode` | **Ported, verified** for a refund (code 10, UN/ECE 4461, raw return reason) and an invoice (no node). |
| `_get_party_node` | `pos_edi_ubl_21_jo.py:218-236` | `joPosPartyNode` | **Ported, verified** for a Jordan customer (TN), a non-Jordan customer (PN), a supplier (no identification) and unset values. |
| `_get_address_node` | `pos_edi_ubl_21_jo.py:238-249` | `joPosAddressNode` | **Ported, verified** for postal zone, state code and country code, including empty ones. |
| `_add_pos_order_allowance_charge_nodes` | `pos_edi_ubl_21_jo.py:251-261` | `joPosAllowanceChargeNode` | **Ported, verified**. |
| `_add_pos_order_tax_total_nodes` | `pos_edi_ubl_21_jo.py:263-266` | `joPosShouldEmitTaxTotals` | **Ported, verified**: income taxpayers emit no TaxTotal. |
| `_add_pos_order_monetary_total_nodes` | `pos_edi_ubl_21_jo.py:268-293` | `joPosMonetaryTotalNode` | **Ported, verified** for the tax-exclusive amount with discounts added back, allowance total, tax-inclusive and payable, the sales-refund PrepaidAmount 0 and the tag choice. |
| `_get_pos_order_line_node` | `pos_edi_ubl_21_jo.py:295-305` | line node functions | **Gap**: the composition itself; every Jordan override of it is ported. |
| `_get_pos_order_line_id` | `pos_edi_ubl_21_jo.py:307-308` | `joPosLineId` | **Ported, verified**. |
| `_add_pos_order_line_id_nodes` | `pos_edi_ubl_21_jo.py:310-312` | `joPosLineIdNode` | **Ported, verified**. |
| `_add_pos_order_line_amount_nodes` | `pos_edi_ubl_21_jo.py:314-317` | `joPosLineQuantityUnitCode` | **Ported**: the 'PCE' unit code; the quantity assembly is `pos_edi_ubl`. |
| `_add_pos_order_line_item_nodes` | `pos_edi_ubl_21_jo.py:319-323` | `joPosLineItemNode` | **Ported, verified**: the product name only. |
| `_add_pos_order_line_tax_total_nodes` | `pos_edi_ubl_21_jo.py:325-328` | `joPosShouldEmitTaxTotals` | **Ported, verified**: income taxpayers emit no line TaxTotal. |
| `_sum_tax_details` | `pos_edi_ubl_21_jo.py:330-337` | `joPosSumTaxDetails` | **Ported, verified** for ungrouped entries and fixed taxes, with and without fixed ones. |
| `_get_tax_total_node` | `pos_edi_ubl_21_jo.py:339-361` | `joPosTaxTotalNode` | **Ported, verified** for a line (RoundingAmount, all subtotals), an invoice document (no RoundingAmount, no subtotals), a sales refund (subtotals) and a non-sales refund. |
| `_get_tax_subtotal_node` | `pos_edi_ubl_21_jo.py:363-380` | `joPosTaxSubtotalNode` | **Ported, verified**: the line role reports the line's tax-excluded total, the document role the group's. |
| `_get_tax_category_node` | `pos_edi_ubl_21_jo.py:382-394` | `joPosTaxCategoryNode` | **Ported, verified** for a percent tax (Percent, VAT) and a fixed tax (no Percent, OTH). |
| `_add_pos_order_line_price_nodes` | `pos_edi_ubl_21_jo.py:396-407` | `joPosLinePriceNode` | **Ported, verified**. |
| `_add_pos_order_line_allowance_charge_nodes` | `pos_edi_ubl_21_jo.py:409-419` | `joPosLinePriceNode` | **Ported, verified**: the discount lives under Price, reason DISCOUNT, absolute amount. |

## Company, payment method and accounting bridge

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_l10n_jo_edi_pos_is_cash` | `pos_payment_method.py:14-17` | `joPosIsCashFromJournal` | **Ported, verified**: a cash journal means cash. |
| `_load_pos_data_fields` | `res_company.py:11-16` | `joPosLoadedFields` | **Ported, verified**: a Jordan fiscal country appends the JoFotara switch. |
| `_compute_l10n_jo_edi_is_needed` | `account_move.py:7-11` | `joPosIsEdiNeeded` | **Ported, verified**: a needed move linked to POS orders does not need its own EDI. |
| `res.config.settings` related fields | `res_config_settings.py:7-10` | — | **Out of scope**: ORM related fields. |

## Receipts and frontend

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `order_receipt_generate_data` | `receipt/pos_order_receipt.py:9-16` | `joPosReceiptQr` | **Ported, verified** for the Jordan decision; the QR image generation is out of scope. |
| Receipt header notices | `receipt/pos_order_receipt.xml:4-9` | `joPosReceiptHeader` | **Ported, verified** for the demo and no-fiscal-value notices. |
| Receipt footer QR | `receipt/pos_order_receipt.xml:11-23` | `joPosReceiptQr` | **Ported** decision; QWeb rendering is out of scope. |
| `l10nJoEdiPosQrSrc` | `static/src/overrides/models/pos_order.js:5-9` | `joPosQrCodeSrc` | **Ported, verified** for a value, special characters, a custom size and unset values. |
| `generateData` | `static/src/overrides/app/utils/generate_printer_data.js:8-16` | `joPosReceiptQr` | **Ported, verified**. |
| `InvoiceButton.click` | `static/src/overrides/models/invoice_button.js:6-22` | `joPosInvoiceButtonBlocked`, `JO_POS_INVOICE_WARNING` | **Ported, verified** guard and dialog texts; opening the dialog is the caller's. |
| `TicketScreen.showJoEdiStatus` / `joEdiStatus` | `static/src/overrides/screens/ticket_screen.js:6-21` | `joPosShowEdiStatus`, `joPosTicketStatus` | **Ported, verified** for all states and the empty default. |
| `TicketScreen.addAdditionalRefundInfo` | `static/src/overrides/screens/ticket_screen.js:23-33` | `joPosShouldAskReturnReason`, `joPosReturnReason` | **Ported** decisions; the popup is the caller's. |
| `FeedbackScreen.setup` | `static/src/overrides/models/feedback_screen.js:7-29` | `joPosFeedbackError` | **Ported, verified** alert body; opening the dialog is the caller's. |

## Out of scope

- ORM fields, computes with store/depends, recordset iteration, searches,
  access rules, views, actions, menus and translations of `pos_order.py`,
  `pos_payment_method.py`, `res_company.py`, `res_config_settings.py` and
  `account_move.py`.
- HTTP submission to JoFotara, response transport, base64 payload and
  attachment creation.
- The QWeb receipts, the static JS dialogs and tours, the demo company, the
  assets and the i18n files.
- The base POS UBL composition from `pos_edi_ubl` (document node order,
  quantities, line extension amounts) and the QR image rendering.

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-jo-edi-pos/tests/`: the
three code digits, payment-type set semantics, UUID and state decisions, the
field mappings, invoice values and linking, submission responses; header,
party, contact, seller, payment-means, allowance-charge, monetary-total and
line node values; both credit-note matching vectors; the 9-decimal gross unit
price ordering; every field-error branch and the JOD threshold; the receipt
and frontend guards.

Unknown or not implemented:

- Full XML parity: the base POS UBL nodes are assembled by the caller, so the
  rewrite does not produce a complete document.
- End-to-end precision against the JoFotara portal: the Odoo precision tests
  run the full tax engine; the rewrite checks the Jordan formulas on supplied
  tax details.
- `date_order.date()`: the port takes the date part of the stored datetime
  string and does not re-apply a timezone.
- The `_()` translations: English source strings are returned.
- Multi-record behavior: every function handles one order or one line; the
  caller loops.
- `HashableNamespace` hashing: Python needs it for dict keys; the port passes
  plain values, so it has no equivalent.

Evidence: `odoo-old/addons/l10n_jo_edi_pos` at 67611077d3ee,
`odoo-old/addons/l10n_jo_edi`, `odoo-old/addons/pos_edi_ubl`,
`odoo-old/addons/point_of_sale/static/src/utils.js` and
`packages/addon-l10n-jo-edi/`.
