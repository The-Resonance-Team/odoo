# Argentina stock localization behavior

`packages/addon-l10n-ar-stock` ports the pure behavior of Odoo 20's
`l10n_ar_stock` addon: the delivery guide flags on transfers, the creation and
sending validations, the Argentine Remito document-type helpers, the CAI
payload, the picking-type sequence mapping, the batch button decisions and the
notification payloads. The public entry point is
`packages/addon-l10n-ar-stock/index.ts`; every module in `lib/` is private.

The addon extends `stock.picking`, `stock.picking.type` and
`stock.picking.batch`, and depends on `l10n_ar` and `stock_account`. The ORM
fields, computes and constraints, the ir.sequence execution, the data loading,
the views, the QWeb report and the mail sending are out of scope or gaps, per
method below. No database or endpoint behavior is claimed.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's output; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| delivery guide fields | `models/stock_picking.py:8-23` | inputs of `PickingRef` | **Out of scope**: field storage belongs to the schema and the ledger. |
| `_compute_l10n_ar_delivery_guide_flags` | `models/stock_picking.py:27-39` | `computeDeliveryGuideFlags` | **Ported, verified**: done/not done, document type present or not, guide number present or not, outgoing/incoming. Send does not require a document type, and Odoo stores the number in the Boolean flag before the ORM coerces it. |
| `l10n_ar_action_create_delivery_guide` classification | `models/stock_picking.py:47-54` | `categorizeDeliveryGuideCreation` | **Ported, verified**: the if/elif precedence (guide number, then state, then document type), input order and the eligible case. |
| `l10n_ar_action_create_delivery_guide` errors | `models/stock_picking.py:55-63` | `deliveryGuideCreationErrors`, `deliveryGuideCreationErrorMessage` | **Ported, verified**: the three bullets with the mapped-name list rendering, and the joined UserError message. Raising and the record writes are out of scope. |
| CAI range check | `models/stock_picking.py:71-77` | `checkCaiSequenceRange` | **Ported, verified**: only with start, end and authorization code; inclusive bounds; above and below the range. The message is returned instead of raised. |
| delivery guide number generation | `models/stock_picking.py:65-70,78` | none | **Gap**: `ir.sequence.next_by_id()` is the core sequence engine, not ported here. The prefix and next-number mapping it reads is ported in `computeDeliverySequenceFields`. |
| `l10n_ar_cai_data` payload | `models/stock_picking.py:79-85` | `buildCaiData` | **Ported (payload), verified**: every key, the date as the `strftime('%Y-%m-%d')` calendar date, and `false` for unset values. Storing the JSON is out of scope. |
| `l10n_ar_action_send_delivery_guide` | `models/stock_picking.py:87-105` | `processingDeliveryGuidesAction` | **Ported (payload), verified**: the `display_notification` action returned when queueing. The sync send, the cron user write and `_trigger()` are out of scope; the cron xmlid is `DELIVERY_GUIDE_CRON_XMLID`. |
| `_l10n_ar_validate_send_delivery_guide` | `models/stock_picking.py:107-138` | `categorizeDeliveryGuideSend`, `deliveryGuideSendErrors`, `deliveryGuideSendErrorMessage` | **Ported, verified**: the if/elif precedence, `all_errors` concatenation without queued records, the four bullets and the joined UserError message. Raising is out of scope. |
| `_l10n_ar_send_delivery_guide` | `models/stock_picking.py:140-169` | `deliveryGuideAttachmentName` | **Out of scope** for the PDF render, attachment creation and `message_post_with_source`; the attachment name (151-158) is **Ported (payload), verified**. |
| `_l10n_ar_render_delivery_guide_pdfs` | `models/stock_picking.py:171-196` | none | **Out of scope**: report engine and PDF streaming. |
| `_l10n_ar_handle_cron_failures` | `models/stock_picking.py:198-227` | `DELIVERY_GUIDE_CRON_FAILURE_MESSAGES`, `cronFailureChatterPosts`, `deliveryGuideSendFailedNotification` | **Ported (payloads), verified**: the three chatter messages in category order, and the per-user warning payload. Posting, bus delivery and the dequeue write are out of scope. |
| `_cron_l10n_ar_send_delivery_guide` | `models/stock_picking.py:229-272` | `deliveryGuideCronDomain`, `DELIVERY_GUIDE_CRON_BATCH_SIZE`, `deliveryGuideCronBatch`, `groupPickingsByCronUser`, `excludePickings`, `deliveryGuidesSentNotification` | **Ported (pure parts), verified**: the domain, id ordering with the batch limit, first-occurrence grouping, order-preserving removal of failed records, and the per-user success payload. Locking, searches, sending and `_commit_progress` are out of scope. |
| picking type delivery guide fields | `models/stock_picking_type.py:10-54` | inputs of the sequence helpers | **Out of scope**: field storage and views. |
| `_get_allowed_document_type_ids` | `models/stock_picking_type.py:58-63` | `DELIVERY_GUIDE_DOCUMENT_TYPE_XMLIDS`, `allowedDeliveryGuideDocumentTypeIds` | **Ported, verified**: both xmlids in Odoo order and the resolver result. `dc_r_r` is code 91 / letter R and `dc_remito_x` is code 94 / letter X in l10n_ar's data. |
| `_constrains_l10n_ar_sequence_number` | `models/stock_picking_type.py:67-73` | `sequenceNumberError`, `sequenceNumbersError` | **Ported, verified**: exactly eight ASCII digits, empty values skipped, start checked before end, and the message. The constraint trigger is out of scope. |
| `_compute_l10n_ar_stock_sequence_fields` | `models/stock_picking_type.py:77-85` | `computeDeliverySequenceFields` | **Ported, verified**: no sequence, all trailing dashes stripped, false prefix as the empty string, zero next number. |
| `_ensure_l10n_ar_stock_sequence` | `models/stock_picking_type.py:89-98` | `deliverySequenceCreationValues` | **Ported (payload), verified**: the translated name, company, padding 8 and no-gap implementation. Creating the sequence is out of scope. |
| `_set_l10n_ar_stock_delivery_sequence_prefix` | `models/stock_picking_type.py:100-104` | `deliverySequencePrefixValue` | **Ported, verified**: one dash is always appended; a falsy prefix writes nothing. The write is out of scope. |
| `_set_l10n_ar_stock_next_delivery_number` | `models/stock_picking_type.py:106-110` | `nextDeliveryNumberValue` | **Ported, verified**: zero and false write nothing. The write is out of scope. |
| batch delivery guide fields | `models/stock_picking_batch.py:7-12` | inputs of `BatchDeliveryGuideInput` | **Out of scope**: field storage and views. |
| `_compute_l10n_ar_delivery_guide_buttons` | `models/stock_picking_batch.py:14-28` | `computeDeliveryGuideButtons` | **Ported, verified**: done batch, document type, any picking flag, and the empty cases. |
| `l10n_ar_action_create_delivery_guide` (batch) | `models/stock_picking_batch.py:30-31` | `selectBatchPickingsToGenerate` | **Ported (selection), verified**: the `filtered` on the generate flag. The delegation is out of scope. |
| `l10n_ar_action_send_delivery_guide` (batch) | `models/stock_picking_batch.py:33-34` | `selectBatchPickingsToSend` | **Ported (selection), verified**: the `filtered` on the send flag. The async send is out of scope. |
| mail template | `data/mail_template_data.xml` | `deliveryGuideMailSubject`, `DELIVERY_GUIDE_TEMPLATE_XMLID` | **Ported (subject payload), verified**. The template record, body HTML and rendering are out of scope. |
| cron and server actions | `data/ir_cron_data.xml`, `data/ir_actions_server_data.xml` | `DELIVERY_GUIDE_CRON_XMLID` | **Out of scope**: data loading. The server actions call the ported methods. |
| report and views | `views/` | `DELIVERY_GUIDE_REPORT_XMLID` | **Out of scope**: the QWeb delivery guide report and the UI. |
| translations | `i18n/` | none | **Out of scope**: the English source strings are returned. |

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-ar-stock/tests/`: both flag
branches and their precedence, the creation and send categories and their
if/elif order, the exact error strings with Python list rendering, the CAI
range bounds and message, the CAI payload keys, the eight-digit sequence
constraint, the sequence field mapping and inverse values, the allowed
document types, the batch button decisions and filters, the cron domain,
batch slice, grouping and removal, and every notification and mail payload.

Unknown or not implemented:

- ORM compute/store wiring, constraint triggers, recordset iteration,
  translations and the `_()` interpolation (the English source string is
  returned).
- `ir.sequence` execution and the delivery guide number format it produces;
  `ir.cron` triggering, locking, progress commits and the queued send itself.
- PDF/QWeb rendering, attachment creation, mail posting and bus delivery.
- The report template values beyond the attachment name, and the UI buttons.
- Non-constrained sequence values: Odoo's `int()` would raise a ValueError,
  where `checkCaiSequenceRange` also throws on non-numeric input.

Evidence: `odoo-old/addons/l10n_ar_stock` at commit 67611077d3ee
(`models/stock_picking.py`, `models/stock_picking_type.py`,
`models/stock_picking_batch.py`, `data/`, `views/`, `tests/`) and the tests
under `packages/addon-l10n-ar-stock/tests/`.

## Checks

- `bun check` (in the package): no type errors.
- `bun test` (in the package): 57 tests across 8 files, all passing.