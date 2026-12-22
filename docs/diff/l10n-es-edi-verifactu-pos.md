# Spain Veri*Factu POS localization

## Scope

Odoo 20 `l10n_es_edi_verifactu_pos` extends `l10n_es_edi_verifactu` and
`point_of_sale`: it validates POS orders, builds the Veri*Factu record values
for an order, decides when to cancel or register documents while invoicing,
loads the Veri*Factu fields into the POS frontend, and prints the AEAT QR on
the receipt.

The rewrite adds `packages/addon-l10n-es-edi-verifactu-pos`: one root entry
point, `packages/addon-l10n-es-edi-verifactu-pos/index.ts`, with `lib/`
private. Tests import only that root file. The package imports no other package,
so it declares no addon tier in `.dependency-cruiser.cjs`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; `l10n_es_edi_verifactu_pos/` unless another addon is named.
Line numbers are that checkout's.

"Ported" means the pure body is in the package and unit-tested; it does not
mean the ORM wiring, the frontend patches, views, templates, translations or
DML around it are ported. ORM recordsets are replaced by ids and plain values,
and Odoo `False` becomes `null`.

## Method mapping

### `models/pos_order.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields `l10n_es_edi_verifactu_*`, `l10n_es_invoice_type` | `8-51` | none | **Out of scope**: storage. The refund-reason selection values are `REFUND_REASONS`. |
| `_l10n_es_refund_reason_selection` | `53-55` | `REFUND_REASONS`, `refundReasonTypes` | **Ported**: delegates to the `l10n_es` selection (`l10n_es/models/account_move.py:168-177`) with the English source strings. |
| `_compute_l10n_es_edi_verifactu_warning` | `57-78` | `posOrderWarning` | **Ported**: last document's errors (warning when registered with errors, danger otherwise) and the waiting notice appended at info level. Odoo stores HTML; the text is returned. |
| `_compute_l10n_es_edi_verifactu_state` | `80-84` | `documentsState` | **Ported**. Odoo case: `l10n_es_edi_verifactu/tests/test_document.py` `test_get_state_distinguishes_invalid_from_rejected`. |
| `_compute_l10n_es_edi_verifactu_qr_code` | `86-95` | `posOrderQrCode` | **Ported** for the invoice-else-last-submission selection; the URL builder is the shared-core `qrCodeImgUrl` (see below). Odoo vector: `tests/test_pos_order.py` `test_order_not_invoiced` (exact barcode URL). The barcode report image is out of scope. |
| `_l10n_es_edi_verifactu_get_tax_applicability` | `97-108` | `posTaxApplicability`, `flattenTaxesHierarchy`, `taxApplicability` | **Ported**: no applicability without Veri*Factu, otherwise the first main tax of the flattened line taxes, `'05'` fallback. |
| `l10n_es_edi_verifactu_button_send` | `110-112` | none | **Out of scope**: access check and marking for the next batch. |
| `_l10n_es_edi_verifactu_check` | `114-124` | `posOrderCheck` | **Ported**: paid/posted/invoiced only, and an invoiced order only for cancellation. |
| `_l10n_es_edi_verifactu_get_record_values` | `126-187` | `posRecordValues` | **Ported** for the POS record values: early return on errors, rejected-before, state, document type, simplified name, simplified flag, move type, sign, invoice type, refunded document, record identifier, applicability and the `document_vals` mapping. `tax_details` is an input (the tax engine is `pkg-tax` and the tax-detail grouping is `addon-l10n-es-edi-verifactu`); record-identifier extraction from the JSON is core. |
| `_l10n_es_edi_verifactu_create_documents` | `189-197` | none (`posRecordValues`) | **Out of scope**: ORM loop creating documents. |
| `_l10n_es_edi_verifactu_mark_for_next_batch` | `199-202` | none | **Out of scope**: document creation and `trigger_next_batch` (core `planNextBatch`). |
| `_process_saved_order` | `204-219` | `savedOrderError` | **Ported** for the three checks; Odoo raises the first `UserError`, the port returns its message. The `super()` processing is out of scope. Odoo case: `test_error_above_simplified_limit`. |
| `action_pos_order_paid` | `221-227` | `marksAfterPayment` | **Ported** as the predicate. |
| `_generate_pos_order_invoice` | `229-263` | `invoiceGenerationPlan` | **Ported** as a plan: waiting error, cancellation of an accepted/registered order document, reasserted refund reason and invoice document creation. Odoo case: `test_invoice_later_sent`. Locks, writes and the send call are the caller's. |
| `_prepare_invoice_vals` | `265-276` | `prepareInvoiceVals` | **Ported**: consolidation error, refund reason or explicit F1. Odoo case: `test_consolidated_invoice_for_multiple_orders`. |
| `_l10n_es_edi_verifactu_get_simplified_invoice_name` | `278-279` | `simplifiedInvoiceName` | **Ported**: `<config>/<sequence zfill 6>`, including Python's sign-preserving `zfill`. |
| `l10n_es_edi_verifactu_get_invoice_name` | `281-284` | `posOrderInvoiceName` | **Ported**: invoice name when invoiced, simplified name otherwise. |
| `_update_sequence_number` | `286-289` | `sequenceNumberAllowed` | **Ported**: the sequence is kept for Veri*Factu orders that will be invoiced. Odoo case: `test_order_invoiced_not_simplified` (`sequence_number` 0). |

### `models/pos_config.py` and `models/res_company.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `pos.config.l10n_es_edi_verifactu_required` | `pos_config.py:7-10` | none | **Out of scope**: storage. |
| `_load_pos_data_read` | `pos_config.py:12-22` | `posConfigData` | **Ported**: the first loaded record gets `_verifactu_invoice_types` when data is non-empty and Veri*Factu is required. Odoo mutates `data[0]`; the port returns a new array. |
| `_load_pos_data_fields` | `res_company.py:7-9` | `posDataFields` | **Ported**: unconditional append of `l10n_es_edi_verifactu_required`. |
| `_l10n_es_get_pos_edi_mode` | `res_company.py:11-13` | `posEdiMode` | **Ported**: `verifactu` when required, the super mode otherwise (base returns `False`, `l10n_es/models/res_company.py:54-60`). |

### `models/verifactu_document.py` and `models/account_move.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `l10n_es_edi_verifactu.document.pos_order_id` | `verifactu_document.py:7-11` | none | **Out of scope**: storage. |
| `_l10n_es_edi_verifactu_get_record_values` extension | `account_move.py:7-17` | `invoiceVerifactuValues` | **Ported**: without a reversed entry the refunded POS order's last submission is the refunded document, and the last submission of the invoiced POS order decides `was_simplified_invoice` (`TipoFactura == 'F2'`). The super record values are owned by `addon-l10n-es-edi-verifactu`. |

### Receipt and frontend

| Odoo 20 element | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `order_receipt_generate_data` | `receipt/pos_order_receipt.py:9-16` | `posReceiptData` | **Ported**: with a QR code, the image, the conditions flag and the invoice name (empty without invoice) are added. The QR PNG is generated by `_order_receipt_generate_qr_code` (`point_of_sale/receipt/pos_order_receipt.py:181-196`) and supplied by the caller. |
| Receipt template | `receipt/pos_order_receipt.xml:4-16` | `receiptInvoiceLabel` | **Ported** for the "Simplified " prefix and invoice label; QWeb rendering is out of scope. Odoo case: `test_order_invoiced_not_simplified` asserts "QR tributario:" and "VERI*FACTU" in the rendered HTML. |
| `waitForPushOrder` patch | `static/src/app/models/order.js:4-10` | `waitForPushOrder` | **Ported**. |
| `addAdditionalRefundInfo` patch | `static/src/app/screens/ticket_screen/ticket_screen.js:7-23` | `refundInfoDecision`, `refundReasonFromPopupPayload` | **Ported** as the decision: R5 for a non-invoiced order, popup for an invoiced one. Odoo cases: `tests/test_frontend.py` `test_tour_refund_not_invoiced_uses_r5_without_popup`, `test_tour_refund_invoiced_shows_popup`. The tour and the dialog are out of scope. |
| `beforePostPushOrderResolve` patch | `static/src/app/utils/order_payment_validation.js:4-14` | `posOrderInvoiceName` | **Ported** for the name; the RPC and the patch are out of scope. |
| `generateReceiptData` patch | `static/src/app/utils/printer/generate_printer_data.js:7-19` | `printerQrValue` | **Ported** for the base-URL concatenation; QR image encoding is out of scope. |
| Refund reason popup | `add_verifactu_refund_reason_popup.js:16-25` | `popupDefaultRefundReason` | **Ported** for the default reason (current or R4); the component and its XML are out of scope. |

### Tests and data

| Odoo 20 test | Rewrite test | Status |
| --- | --- | --- |
| `test_pos_order.py::test_record_identifier` | `tests/record.test.ts` record identifier from the last submission | **Ported** for the decision; the full JSON extraction is core. |
| `test_pos_order.py::test_error_above_simplified_limit` | `tests/invoicing.test.ts` | **Ported**: exact "above 400.0€" message. |
| `test_pos_order.py::test_order_not_invoiced` | `tests/record.test.ts`, `tests/documents.test.ts` | **Ported** for the record values and exact QR URL. The two JSON payloads (`tests/files/*.json`) are rendered by the core package, which is not part of this package. |
| `test_pos_order.py::test_order_invoiced_simplified` | `tests/invoicing.test.ts` | **Ported** for the F1 invoice type and invoice-document plan. |
| `test_pos_order.py::test_order_invoiced_not_simplified` | `tests/invoicing.test.ts`, `tests/receipt.test.ts` | **Ported** for the kept sequence and the receipt label. |
| `test_pos_order.py::test_consolidated_invoice_for_multiple_orders` | `tests/invoicing.test.ts` | **Ported**: consolidation error. |
| `test_pos_order.py::test_invoice_later_sent` | `tests/invoicing.test.ts` | **Ported** as the cancellation plus invoice-document plan. |
| `test_frontend.py` tours | `tests/refund.test.ts` | **Ported** as the refund decisions; the tours are out of scope. |

The manifest, `i18n/`, `security/`, `views/`, the static XML/SCSS and the test tours
are **out of scope** (metadata, translations, access rules, views, assets).

## Shared-core seam

The addon depends on `l10n_es_edi_verifactu`, whose pure port
(`addon-l10n-es-edi-verifactu`) is not present in this worktree. To stay a working,
self-contained deep module, this package keeps local pure mirrors of the three
core helpers its decisions need, each cited at its use:
`isWaitingDocument` / `lastDocument` / `documentsState`
(`l10n_es_edi_verifactu/models/verifactu_document.py:301-321`),
`qrCodeImgUrl` (`verifactu_document.py:323-342`), and
`flattenTaxesHierarchy` / `taxApplicability`
(`account/models/account_tax.py:877-903, 4863-4864`,
`l10n_es/models/account_tax.py:88-96`). The canonical ports live in
`addon-l10n-es-edi-verifactu` (see its own ledger); no import is declared here.

## Verified versus unknown

Verified by the package tests: document waiting/selection/state, POS warning text and
level, QR selection and the exact AEAT barcode URLs, tax flattening and applicability,
simplified invoice names (including sign-preserving padding), order checks, record
values for sales/refunds/cancellations, refunded-document selection, saved-order
errors, invoice values and generation plans, sequence decision, POS data loading,
refund decisions and receipt data.

Unknown or not implemented:

- ORM fields, computes/store wiring, recordset iteration, access rules, locks and
  multi-company context.
- The Veri*Factu document creation, chaining, batching/sending and AEAT responses
  (owned by `addon-l10n-es-edi-verifactu`).
- Tax details computation (`pkg-tax` plus the core grouping functions) and the full
  JSON payload rendering; the package passes and returns them opaquely.
- QR image/PNG generation, barcode report rendering, receipt QWeb rendering and the
  POS frontend patches/tours.
- Translations: English source strings are used.

Evidence: `odoo-old/addons/l10n_es_edi_verifactu_pos/` (`models`, `receipt`,
`static/src`, `tests`), `odoo-old/addons/l10n_es_edi_verifactu/models/verifactu_document.py`,
`odoo-old/addons/l10n_es/models/account_move.py`, `odoo-old/addons/l10n_es/models/account_tax.py`,
`odoo-old/addons/account/models/account_tax.py` and the tests under
`packages/addon-l10n-es-edi-verifactu-pos/tests/`.
