# Spain POS TicketBAI localization behavior

`packages/addon-l10n-es-edi-tbai-pos` ports the pure, database-free behavior of
Odoo 20's `l10n_es_edi_tbai_pos` addon. The public entry point is
`packages/addon-l10n-es-edi-tbai-pos/index.ts`; everything under `lib/` is
private.

What is represented: the TicketBAI refund-reason catalog and the POS config
payload that filters it, the POS data fields and EDI mode of the company, the
POS order TicketBAI state, posting document plan and return value, the QR
source decision, the chain-head retry plan and its search domain, the saved-order
and consolidated-invoice validations, the EDI document/attachment/credit-note
values, the VAT regime code, the EDI values payload with its sign handling, the
receipt QR image data and the decisions of the web-client patches (push wait,
QR fetch, refund popup, printer data).

What is not represented: the ORM fields, computes, writes, searches and cursor
commits; the RPC and the TicketBAI web service; the QWeb views, receipt template
and popup component; the QR image rendering; the tax engine base-line
preparation; the translations. No database or endpoint behavior is claimed.

## Declared tier

None. The package imports no other package, so no `ADDON_TIERS` entry is
required. Behavior owned by the base `l10n_es_edi_tbai` port
(`addon-l10n-es-edi-tbai`) stays at a boundary: the caller supplies the
prepared base lines with their tax details, the generated TicketBAI QR, and the
flattened tax regime codes.

## Method mapping

Status is per method, not general parity. "Ported, verified" means the listed
tests check the ported behavior against values transcribed from the Odoo source
or its tests; "Ported" means covered only by its own unit tests; "Partial" means
part of the method is ported and the rest is listed; "Gap" means pure behavior
that is not ported; "Out of scope" means ORM/HTTP/QWeb/UI behavior.

### `models/pos_order.py`

The fields (8-46) are storage and are out of scope.

| Odoo method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_l10n_es_refund_reason_selection` | 48-50 | `refundReasonSelection` | **Ported, verified**: the five reasons of the shared `l10n_es` catalog (`l10n_es/models/account_move.py:167-174`) in source order. |
| `_compute_l10n_es_tbai_state` | 56-63 | `computeTbaiPosState` | **Ported, verified** for required/invoiced, not required, accepted and rejected documents. |
| `_process_saved_order` | 69-84 | `savedOrderError` | **Ported, verified** for the early return, the strict simplified-invoice limit (`>`) and its exact message, and both refund/invoicing mismatches. The `super()` processing is out of scope. |
| `action_pos_order_paid` | 86-102 | `chainRetryPlan`, `chainHeadOrderDomain` | **Partial**: the retry decision (stale chain head, another order, commit allowed, retry self) and the order search domain are ported and tested. The posts themselves and the cursor commit are out of scope. |
| `_prepare_invoice_vals` | 104-115 | `prepareInvoiceVals` | **Ported, verified** for the mixed-required error, the different-refund-reason error, the agreed reason value and the unset reason. The `super()` values are supplied by the caller. |
| `get_l10n_es_pos_tbai_qrurl` | 121-128 | `tbaiQrUrl` | **Ported, verified** for the invoice-first preference, the accepted check and the absence of a fallback from a rejected invoice document. `_get_tbai_qr` is base-module behavior (`getTbaiQr`). |
| `l10n_es_tbai_retry_post` | 134-137 | `retryPostError` | **Ported**: the message to raise is returned; raising the `UserError` is a boundary. |
| `_l10n_es_tbai_post` | 139-158 | `postDocumentPlan`, `postResultError` | **Partial**: the unlink-rejected/create/reuse plan and the return value (error, accepted, response message) are ported and tested. The ORM writes and `_post_to_web_service` are out of scope. |
| `_l10n_es_tbai_get_document_name` | 160-162 | `documentName` | **Ported, verified**. |
| `_l10n_es_tbai_create_edi_document` | 164-170 | `createEdiDocumentValues` | **Ported**: the create values, with the ignored `cancel` argument preserved (`is_cancel` is always false). The `sudo().create()` is out of scope. |
| `_l10n_es_tbai_get_regime_code` | 176-187 | `posRegimeCode` | **Ported, verified** for the first tax code, the suffix stripping, the special-regime fallback, the TicketBAI overrides and the `01` default. The tax hierarchy flattening is `account.tax` base behavior: the caller passes the flattened codes. |
| `_l10n_es_tbai_get_values` | 189-215 | `baseLineNames`, `signBaseLineAmounts`, `tbaiPosValues` | **Partial**: the name step, the sign loop and the values assembly are ported and tested. `_prepare_base_lines_for_taxes_computation` (POS tax engine) and `_add_base_lines_tax_amounts` (ported as `addBaseLinesTaxAmounts` in `addon-l10n-es-edi-tbai`) are boundaries. |
| `_l10n_es_tbai_get_attachment_values` | 217-222 | `attachmentValues` | **Ported, verified**. |
| `_l10n_es_tbai_get_credit_note_values` | 224-230 | `creditNoteValues` | **Ported, verified** for a linked refunded order, no order and an empty post document. |

### `models/pos_config.py`

| Odoo method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_load_pos_data_read` | 7-19 | `posConfigLoadDataWithRefundReasons` | **Ported, verified** for the ES-only gate, non-empty data, the first record and the `R5` filter. The `ir.model.fields` lookup that builds the selection is replaced by the catalog; the ORM read is out of scope. |

### `models/res_company.py`

| Odoo method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_load_pos_data_fields` | 7-9 | `posDataFields` | **Ported, verified**. |
| `_l10n_es_get_pos_edi_mode` | 11-13 | `posEdiMode` | **Ported, verified** for an enabled and a disabled company with `false` and `verifactu` super values. |

### `receipt/pos_order_receipt.py`

| Odoo method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `order_receipt_generate_data` | 9-15 | `receiptDataWithTbaiQr` | **Partial**: the ES-only `image` key assignment is ported and tested. `_order_receipt_generate_qr_code` (QR rendering) is out of scope: the caller supplies the generated source. |

### `static/src/app`

| Odoo method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `PosOrder.waitForPushOrder` | `models/order.js:6-10` | `waitForPushOrder` | **Ported, verified**. |
| `OrderPaymentValidation.afterOrderValidation` | `utils/order_payment_validation.js:7-17` | `fetchQrAfterValidation`, `validationQrSrc` | **Partial**: the enabled-company fetch decision and the `uiState` assignment are ported. The RPC is a boundary. |
| `TicketScreen.addAdditionalRefundInfo` | `screens/ticket_screen/ticket_screen.js:11-29` | `refundReasonWrite` | **Ported, verified** for the enabled/account-move gate and the reason + `to_invoice` write. The popup and dialog service are out of scope. |
| `TicketScreen.print` | `screens/ticket_screen/ticket_screen.js:30-44` | `printQrFetchNeeded` | **Ported, verified** for the enabled company, numeric order id and missing cached QR. The RPC is a boundary. |
| `GeneratePrinterData.generateReceiptData` | `utils/printer/generate_printer_data.js:10-22` | `printerDataWithTbaiQr` | **Partial**: the image key assignment is ported. `generateQrCode` is out of scope: the caller supplies the rendered data URL. |
| `AddTbaiRefundReasonPopup.setup`, `confirm` | `components/popups/add_tbai_refund_reason_popup/add_tbai_refund_reason_popup.js:24-34` | `refundReasonPopupDefault`, `refundReasonPopupPayload` | **Ported, verified**. The component, its template and the dialog are out of scope. |

### Not ported at all

The manifest and its assets, the views (`views/pos_order_view.xml`), the
receipt template (`receipt/pos_order_receipt.xml`), the popup template and the
`i18n` translations are declarative or UI and are out of scope.

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-es-edi-tbai-pos/tests/`:

- The refund catalog, the R5 filter, the copies and the ES-only first-record
  payload, including empty data, other countries and input immutability.
- The POS data field list and the EDI mode with each super value.
- The order state for every branch, the posting document plan, the return
  value, the retry error, the QR document preference and no-fallback rule, the
  chain-head domain, and the retry plan for every guard.
- The saved-order errors with the exact messages, the strict limit, the float
  formatting and both refund mismatch directions.
- The consolidated invoice values with the exact errors, the agreed reason,
  the unset reason and input immutability.
- The document name, create values, attachment values and credit-note values.
- The AEAT suffix stripping, the special regime table with and without the
  TicketBAI override, and the regime code precedence and default.
- The base-line name step, the sign loop (three negated fields, subtotal
  untouched) and the full EDI values dict; the refund amounts are the ones of
  `test_tbai_xml_order_and_refund_amounts_with_discount_and_giftcard`.
- The receipt image key for Spain (even with an empty source) and the
  non-Spanish pass-through.
- Every web-client decision: push wait, validation and print QR fetch,
  refund popup default and payload, printer data, and their immutability.

Unknown or not implemented:

- The actual ORM writes, searches, cursor commits and record rules.
- The RPC endpoints and the TicketBAI web service responses.
- The QR image rendering and the receipt/popup rendering.
- The tax engine base-line preparation and rounding, and the chain sequence
  that keeps the TicketBAI numbers unique across devices.
- Translated labels and messages: the port uses the English source strings.

Evidence: `odoo-old/addons/l10n_es_edi_tbai_pos/` (`models/pos_order.py`,
`models/pos_config.py`, `models/res_company.py`,
`receipt/pos_order_receipt.py`, `static/src/app/`, `static/tests/unit/`),
`odoo-old/addons/l10n_es/models/account_move.py`,
`odoo-old/addons/l10n_es/models/res_company.py`,
`odoo-old/addons/l10n_es/models/account_tax.py`,
`odoo-old/addons/l10n_es_edi_tbai/models/res_company.py`,
`odoo-old/addons/point_of_sale/models/pos_order_line.py` and the tests under
`packages/addon-l10n-es-edi-tbai-pos/tests/`.
