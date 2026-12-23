# Greece myDATA delivery note

`packages/addon-l10n-gr-edi-delivery-note` ports the pure behavior of Odoo 20's
`l10n_gr_edi_delivery_note`, the bridge between `l10n_gr_edi` myDATA sending and
the `stock`/`sale_stock` delivery orders. The public entry point is
`packages/addon-l10n-gr-edi-delivery-note/index.ts`; every module under `lib/`
is private. The package takes plain values instead of recordsets: no ORM
fields, database, HTTP client, QWeb rendering or PDF report is ported, so no
end-to-end delivery-note send is claimed.

Sources: `odoo-old/addons/l10n_gr_edi_delivery_note` (Odoo 20, pinned
checkout). Expected values are transcribed from the addon's Python code and
from `tests/test_mydata_delivery_note.py` (the UoM mapping, the pre-error
scenario and the mocked send results). The package imports the merged parent
`@odoo/addon-l10n-gr-edi` through its entry point for `streetSplit`, the
classification data, the document helpers and the `PreErrorEntry` type.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases are
checked by the package tests against values from the Odoo source or its tests.

### `stock.move`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `MEASUREMENT_UNIT_SELECTION` | `stock_move.py:4-11` | `MEASUREMENT_UNIT_SELECTION` | **Ported, verified** for the six code/name pairs in order. |
| `l10n_gr_edi_measurement_unit` field | `stock_move.py:17-22` | `measurementUnit` | **Out of scope**: field schema and storage; the compute is ported. |
| `_compute_l10n_gr_edi_measurement_unit` | `stock_move.py:24-31` | `measurementUnit` | **Ported, verified** for the six Odoo UoM names (the Odoo test `test_l10n_gr_edi_matching_uom`), the ton UoM (invalid), a non-Greek company, a missing UoM and an unknown name. The English UoM name is an argument (Odoo reads it with `lang='en_US'`). |
| `_get_new_picking_values` | `stock_move.py:33-50` | `newPickingValues` | **Ported, verified** for a Greek company (both split addresses, ZIP and city copied), a non-Greek company (base values unchanged) and missing ZIP/city (kept as null, Odoo's False). |

### `stock.picking`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_default_l10n_gr_edi_move_purpose` | `stock_picking.py:12-13` | `defaultMovePurpose` | **Ported, verified** for a Greek and a non-Greek company. |
| `_compute_is_greek_company` | `stock_picking.py:81-84` | `isGreekCompany` | **Ported, verified** for GR, another country and no country. |
| `_compute_from_l10n_gr_edi_document_ids` | `stock_picking.py:86-100` | `pickingDocumentSummary` | **Ported, verified** for no document, a sent document (state, mark and attachment), an error document, a sent document after an error one and mixed non-delivery states. The caller passes documents in the model order (`datetime DESC, id DESC`). |
| `_compute_l10n_gr_edi_alerts` | `stock_picking.py:120-127` | `pickingAlerts` | **Ported, verified** for a Greek done picking, a Greek non-done one and a non-Greek one. Odoo reads the saved record (`_origin`) and stores a JSON field; the caller passes that record's pre-errors. |
| `_onchange_l10n_gr_edi_other_move_purpose` | `stock_picking.py:129-133` | `otherMovePurposeOnchange` | **Ported, verified** for purposes 1/19 with and without free text. |
| `_onchange_l10n_gr_edi_loading_address` | `stock_picking.py:135-150` | `loadingAddressOnchange` | **Ported, verified** for a Greek company, missing ZIP/city (`''`), a non-Greek company (cleared) and a done picking (`null` = untouched). |
| `_onchange_l10n_gr_edi_delivery_address` | `stock_picking.py:152-167` | `deliveryAddressOnchange` | **Ported, verified** for the same four branches on the partner address. |
| `_onchange_l10n_gr_edi_vehicle_number` | `stock_picking.py:169-173` | `vehicleNumberOnchange` | **Ported, verified** for both company kinds with and without a number. |
| `_prepare_return_picking_default_values` | `stock_picking.py:175-180` | `returnPickingValues` | **Ported, verified** for a Greek company (purpose `'5'`) and another one (base values). |
| `_l10n_gr_edi_get_extra_invoice_report_values` | `stock_picking.py:182-199` | `deliveryNoteReportValues` | **Ported, verified** for a sent document (exact `/report/barcode/?` URL of the Odoo test URL and the mark), an errored one and none. Uses a Python-exact `quote_plus`; Odoo would stringify an unset URL as `None`, here it is `''` (a sent document always has one). |
| `_l10n_gr_edi_add_address_vals` | `stock_picking.py:201-250` | `pickingAddressValues` | **Ported, verified** for the full key set, `EL`/`GR` removal (every occurrence), default branch 0, empty city and street. Odoo's ISO-8859-7 byte encoding of names and cities is **not** ported (Unicode strings are kept). |
| `_l10n_gr_edi_get_pickings_xml_vals` | `stock_picking.py:252-316` | `pickingsXmlValues`, `pickingXmlValues`, `pickingDetailValues` | **Ported, verified** for the complete payload of a two-line picking, `Date` and string `date_done`, a name without `/`, unset header values, ascending-id processing and no picking. Odoo's `__move__` mapping key is not returned (it is not rendered). |
| `_l10n_gr_edi_get_pre_error_dict` | `stock_picking.py:318-391` | `pickingPreErrorDict` | **Ported, verified** for a clean delivery, the not-done check, the Odoo test's company/partner scenario (all seven keys in insertion order and every message), a missing partner, a missing AADE key and the per-line UoM errors (including the Odoo test's `l10n_gr_edi_1_missing_uom`). Odoo's action dictionaries are replaced by a `target` (`company`, `partner`, `gr_settings`). |
| `_l10n_gr_edi_attach_report_picking` | `stock_picking.py:393-410` | `deliveryNoteAttachmentName`, `DELIVERY_NOTE_SENT_MESSAGE` | **Ported** for the PDF attachment name and the chatter message; the QWeb PDF render, the attachment creation and the message post are **out of scope** (report and ORM side effects). |
| `_l10n_gr_edi_send_delivery_note` | `stock_picking.py:412-424` | `deliveryNoteSendError`, `latestDocumentMessage` | **Ported** for the UserError message and the latest-document selection; the XML generation, the HTTP request to `SendInvoices`, the send-result handling and the state update are **out of scope** (the parent ports the pure send planning). |
| `action_l10n_gr_edi_try_send_delivery_note` | `stock_picking.py:426-431` | `deliveryNoteSendGuard` | **Ported** for the ValidationError guard; record locking and the send are **out of scope**. |
| `l10n_gr_edi_move_purpose` selection | `stock_picking.py:43-69` | `MOVE_PURPOSE_CODES` | **Ported** as the 19 codes; labels are UI text. |
| Fields (`is_greek_company`, marks, documents, attachment, alerts, addresses, vehicle number, …) | `stock_picking.py:15-79` | the functions above | **Out of scope**: schema, storage and view wiring. |

### `account.move`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_l10n_gr_edi_correlated_picking_ids` | `account_move.py:14-21` | `correlatedPickings` | **Ported, verified** for marked outgoing pickings in order, unmarked and incoming ones, and non-customer move types (empty). `mapped` deduplication is left to the caller. |
| `_l10n_gr_edi_get_invoices_xml_vals` | `account_move.py:23-34` | `invoicesWithConnectedMarks` | **Ported, verified** for a regular type with marks, no marks (`[]`) and the three correlate types (key absent). Odoo mutates the dictionaries; the port returns new ones. |

### `l10n_gr_edi.document`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_l10n_gr_edi_get_document_state` | `l10n_gr_edi_document.py:19-23` | `documentStateForRecord` | **Ported, verified** for a picking (sent/error) and a move (parent sale/purchase states). |
| `_l10n_gr_edi_get_document_record_vals` | `l10n_gr_edi_document.py:25-29` | `documentRecordValues` | **Ported, verified** for `{picking_id}` and the parent `{move_id}`. |
| `_l10n_gr_edi_get_xml_template` | `l10n_gr_edi_document.py:31-35` | `documentXmlTemplate` | **Ported, verified** for a picking and for parent sale/purchase records. |
| `_l10n_gr_edi_get_error_states` | `l10n_gr_edi_document.py:37-39` | `DELIVERY_NOTE_ERROR_STATES` | **Ported, verified** as the parent error states plus `delivery_note_error`, without the sent states. |
| `picking_id` field and `state` selection extension | `l10n_gr_edi_document.py:7-17` | `DeliveryNoteDocumentState`, `GreeceDocumentState` | **Out of scope**: schema; the state union is typed. |

### Other models and data

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `views/*`, `security/ir.access.csv`, `i18n/*` | addon data | — | **Out of scope**: ORM loading, views and translations. |

## Verified versus unknown

Verified by the package tests (`packages/addon-l10n-gr-edi-delivery-note/tests/`):
the six UoM codes and the invalid ton, the address and onchange branches, the
new-picking values, the document summary and state mapping, the delivery-note
payload values, the Python-compatible barcode URL, every pre-error message and
key order, and the correlated-picking and connected-marks decisions.

Unknown or not implemented:

- ORM fields, computes/store wiring, recordset iteration, `_origin`, access
  rules, company context, translations and every database side effect.
- QWeb rendering of `l10n_gr_edi.mydata_invoice` and ISO-8859-7 serialization;
  the port produces the template values only.
- The HTTP calls to myDATA (`SendInvoices`) and the document creation/commit
  flow behind `_l10n_gr_edi_send_delivery_note`.
- PDF delivery-slip rendering, barcode image rendering, attachment and chatter
  posting.
- ISO-8859-7 byte encoding of issuer/counterpart names and cities; a missing
  barcode URL is `''` instead of Python's `None` text.
- `l10n_gr_edi_e_invoo` and other modules extending the delivery note.

Evidence: `/home/xiro/workspace/odoo-rewrite/odoo-old/addons/l10n_gr_edi_delivery_note`
(Odoo 20 checkout, read-only) and the tests under
`packages/addon-l10n-gr-edi-delivery-note/tests/`.
