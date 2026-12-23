# Romania eTransport (l10n_ro_edi_stock) behavior

`packages/addon-l10n-ro-edi-stock` ports the pure behavior of Odoo 20's
`l10n_ro_edi_stock` (which extends `l10n_ro_edi` and `stock_delivery`). The
public entry point is `packages/addon-l10n-ro-edi-stock/index.ts`; every
module under `lib/` is private. Recordsets are plain values: the package
owns no database models, fields, HTTP client, QWeb renderer, attachments,
chatter, views, reports or assets.

Status is per method, not general parity. **Ported** means the pure decision
or value mapping is implemented with a test; **Gap** means a documented
difference or a piece left to a caller; **Out of scope** means ORM, HTTP, UI
or rendering behavior this package does not claim.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `DOCUMENT_STATES` | `l10n_ro_edi_stock_document.py:3-7` | `DOCUMENT_STATES` | **Ported** data (the `selection_add`/cascade and fields are storage). |
| `l10n_ro_edi_stock_document` fields | `l10n_ro_edi_stock_document.py:10-20` | - | **Out of scope**: ORM fields and relations. |
| `DeliveryCarrier.l10n_ro_edi_stock_partner_id` | `delivery_carrier.py:4-7` | `CarrierRef` / `validateCarrier` | **Out of scope** field; the value is consumed by validation and the template. |
| `SCHEMATRON_ERROR_ID_PATTERN` | `etransport_api.py:8` | `SCHEMATRON_ERROR_ID_PATTERN` | **Ported**, using `\p{Nd}` to match Python's Unicode `\d`. |
| `ETRANSPORT_URLS` | `etransport_api.py:10-13` | `ETRANSPORT_URLS` | **Ported** data. |
| `_cleanup_errors` | `etransport_api.py:16-24` | `cleanupErrors`, `cleanupSchematronError` | **Ported**: schematron errors keep `textEroare`, others are trimmed, a missing `textEroare` stays undefined and a part without `=` throws Odoo's `ValueError`. |
| `ETransportAPI.get_status` | `etransport_api.py:27-33` | `buildStatusRequest` | **Ported** request values; the HTTP call is **out of scope**. |
| `ETransportAPI.upload_data` | `etransport_api.py:35-42` | `buildUploadRequest`, `getUploadEndpoint` | **Ported** request values; the HTTP call is **out of scope**. |
| `ETransportAPI._make_etransport_request` | `etransport_api.py:44-80` | `buildEtransportRequest`, `interpretEtransportResponse` | **Ported** URL, headers, method and the 401/403/204/404 and `ExecutionStatus` branches. **Gap**: the session/HTTP call, the UTF-8 body encoding and JSON parsing (the caller passes parsed JSON or the parse error text). Missing JSON keys throw like Odoo's `KeyError`; Python's `TypeError` on joining a `None` schematron error is not reproduced. |
| `OPERATION_TYPES`, `OPERATION_SCOPES`, `OPERATION_TYPE_TO_ALLOWED_SCOPE_CODES` | `stock_picking.py:13-50` | same names | **Ported** data. |
| `LOCATION_TYPES`, `LOCATION_TYPE_MAP` | `stock_picking.py:52-63` | same names | **Ported** data (keys are `customsCode`/`bcpCodes`). |
| `BORDER_CROSSING_POINTS`, `CUSTOMS_OFFICES`, `STATE_CODES` | `stock_picking.py:65-242` | same names | **Ported** data, labels verbatim. |
| `_eu_country_vat` | `stock_picking.py:244-246` | `EU_COUNTRY_VAT`, `getCountryCode` | **Ported**. |
| `stock.picking` eTransport fields | `stock_picking.py:251-307` | - | **Out of scope**: ORM fields, computes' store wiring and selections. |
| `_l10n_ro_edi_stock_reset_variable_selection_fields` | `stock_picking.py:309-319`; `stock_picking_batch.py:74-84` | `resetVariableSelectionFields` | **Ported**. |
| `_compute_l10n_ro_edi_stock_default_location_type` | `stock_picking.py:321-336`; `stock_picking_batch.py:86-101` | `defaultLocationTypes` | **Ported**. The batch's end branch assigns the start value (a no-op), so the resulting pair is the same. |
| `_compute_l10n_ro_edi_stock_available_operation_scopes` | `stock_picking.py:338-346`; `stock_picking_batch.py:103-111` | `availableOperationScopes` | **Ported**. |
| `_compute_l10n_ro_edi_stock_available_location_types` | `stock_picking.py:348-352`; `stock_picking_batch.py:113-117` | `availableLocationTypes` | **Ported**. |
| `_compute_l10n_ro_edi_stock_current_document_state` | `stock_picking.py:354-360`; `stock_picking_batch.py:119-125` | `computeCurrentDocumentState` | **Ported**. |
| `_compute_l10n_ro_edi_stock_current_document_uit` | `stock_picking.py:362-368`; `stock_picking_batch.py:127-133` | `computeCurrentDocumentUit` | **Ported**. |
| `_compute_l10n_ro_edi_stock_enable` | `stock_picking.py:370-377`; `stock_picking_batch.py:135-138` | `computePickingEnable`, `computeBatchEnable` | **Ported**: the picking uses the company country, the batch the fiscal country. |
| `_compute_l10n_ro_edi_stock_enable_send` | `stock_picking.py:379-387`; `stock_picking_batch.py:140-146` | `computePickingEnableSend`, `computeBatchEnableSend` | **Ported**. |
| `_compute_l10n_ro_edi_stock_enable_fetch` | `stock_picking.py:389-392`; `stock_picking_batch.py:148-151` | `computeEnableFetch` | **Ported**. |
| `_compute_l10n_ro_edi_stock_enable_amend` | `stock_picking.py:394-403`; `stock_picking_batch.py:153-159` | `computePickingEnableAmend`, `computeBatchEnableAmend` | **Ported**, including the batch's missing parentheses (a disabled batch can amend a failed document that had a validated predecessor). |
| `_compute_l10n_ro_edi_stock_fields_readonly` | `stock_picking.py:405-411`; `stock_picking_batch.py:161-167` | `computeFieldsReadonly` | **Ported**. |
| `stock.picking.button_validate` | `stock_picking.py:413-423` | - | **Out of scope**: the stock workflow and `demo_mode` context. Its carrier check is ported below. |
| `stock.picking._l10n_ro_edi_stock_validate_carrier` | `stock_picking.py:425-434` | `validateCarrier` | **Ported** as the first UserError message instead of raising. |
| `stock.picking._l10n_ro_edi_stock_validate_carrier_filter` | `stock.picking.py:436-446` | `carrierFilterEnabled` | **Ported**. |
| `stock.picking._l10n_ro_edi_stock_validate_data` | `stock_picking.py:448-576` | `validateEtransportData` | **Ported** in Odoo's order with the early returns. **Gap**: Odoo joins an unordered set of intrastat product names; the port keeps first-seen order. |
| `stock.picking._l10n_ro_edi_stock_validate_fetch_data` | `stock_picking.py:578-600`; `stock_picking_batch.py:190-212` | `validateFetchData` | **Ported**. |
| `action_l10n_ro_edi_stock_send_etransport` / `..._fetch_status` | `stock_picking.py:602-613`; `stock_picking_batch.py:214-225` | `getSendType`, `planSendOutcome`, `planFetchOutcome` | **Ported** context default and outcome branches; the ORM button actions are **out of scope**. |
| `_l10n_ro_edi_stock_get_current_document` | `stock_picking.py:615-620`; `stock_picking_batch.py:227-229` | `getCurrentDocument` | **Ported** with the document `_order` `datetime DESC, id DESC` (`ciusro_document.py:7`). |
| `_l10n_ro_edi_stock_get_all_documents` | `stock_picking.py:622-631`; `stock_picking_batch.py:231-237` | `getAllDocuments` | **Ported**. |
| `_l10n_ro_edi_stock_get_last_document` | `stock_picking.py:633-640`; `stock_picking_batch.py:239-243` | `getLastDocument` | **Ported**. |
| `_l10n_ro_edi_stock_create_document_stock_sent` | `stock_picking.py:642-650`; `stock_picking_batch.py:245-253` | `planSentDocument` | **Ported** field values; the record create and `BinaryBytes` attachment are **out of scope**. |
| `_l10n_ro_edi_stock_create_document_stock_sending_failed` | `stock_picking.py:652-666`; `stock_picking_batch.py:255-269` | `planSendingFailedDocument` | **Ported** field values; the attachment write is **out of scope**. |
| `_l10n_ro_edi_stock_create_document_stock_validated` | `stock_picking.py:668-680`; `stock_picking_batch.py:271-283` | `planValidatedDocument` | **Ported** field values; the record create is **out of scope**. |
| `stock.picking._l10n_ro_edi_stock_send_etransport_document` | `stock_picking.py:682-772`; `stock_picking_batch.py:285-378` | `planSendOutcome` | **Ported** branches and values: validation failure, ANAF error, success; amend fallbacks; the picking/batch differences in deleted states and the raw XML kept on an amended success. **Out of scope**: unlink/create, attachment creation, chatter post, QWeb render. |
| `stock.picking._l10n_ro_edi_stock_fetch_document_status` | `stock_picking.py:774-828`; `stock_picking_batch.py:380-435` | `planFetchOutcome` | **Ported** state mapping (`ok`, `in prelucrare`, `XML cu erori nepreluat de sistem`, unhandled) and delete sets. **Out of scope**: record writes and unlink. |
| `stock.picking._l10n_ro_edi_stock_get_template_data` | `stock_picking.py:830-935` | `getTemplateData` | **Ported** values. `move.uom_id._get_unece_code()` comes from base/addon-uom and is an input; QWeb rendering is **out of scope**. |
| `_l10n_ro_edi_stock_get_available_location_types` | `stock_picking.py:937-947` | `availableLocationTypes` | **Ported**. |
| `_l10n_ro_edi_stock_get_cod` | `stock_picking.py:949-954` | `getCod` | **Ported**: upper-case, every RO removed. |
| `_l10n_ro_edi_stock_get_gross_weight` | `stock_picking.py:956-960` | `getGrossWeight` | **Ported**. |
| `_l10n_ro_edi_stock_report_unhandled_document_state` | `stock_picking.py:962-967`; `stock_picking_batch.py:437-439` | `planFetchOutcome` message | **Ported** message; the chatter post is **out of scope**. |
| `stock.picking.batch.action_done` | `stock_picking_batch.py:169-188` | `checkBatchConsistency` | **Ported** carrier/commercial-partner consistency, carrier error first. **Out of scope**: the batch workflow. **Gap**: an empty batch returns null where Odoo's `picking_ids[0]` raises `IndexError`. |
| `res.partner.has_vat` | `odoo/addons/base/models/res_partner.py:942-946` | `hasVat` | **Ported**: a VAT is real unless empty or one of `/`, `na`, `NA`. |
| `l10n_ro_edi.document` fields and `_order` | `l10n_ro_edi/models/ciusro_document.py:5-24` | `sortDocuments` | The order is **ported**; the fields and records are **out of scope**. |
| document state field `message` getter | `static/src/components/document_state/document_state_field.js` | `formatDocumentMessage` | **Ported** formatting; the asset registration is **out of scope**. |
| `data/template_etransport.xml` | data file | `EtransportTemplateData` | The key structure is **ported** as typed values; QWeb rendering is **out of scope**. |
| views, reports, i18n, assets | `views/`, `report/`, `i18n/`, `static/` | - | **Out of scope**. Messages are returned as Odoo's English source strings (no translation). |

## Verified values

`packages/addon-l10n-ro-edi-stock/tests/` mirrors the Odoo test suite:

- `template.test.ts` and `template-partners.test.ts` rebuild the delivery,
  receipt, export and both dropship scenarios of
  `tests/test_etransport_flows.py` and `test_etransport_dropship_flows.py`
  and assert the values of the expected files
  `test_send_and_amend_etransport_1.xml`, `..._2.xml`,
  `test_intra_community_purchase_1.xml`, `test_export_1.xml`,
  `test_dropship_domestic_vendor_b2c_1.xml` and
  `test_dropship_foreign_vendor_b2c_1.xml` (the same 2025-01-14 frozen date,
  product_a standard price 800.0, quantity and weight 10, UNECE unit C62).
  The amend UIT, PF fallback, EL country mapping, RO-prefix stripping,
  package gross weight and two-digit rounding are also covered.
- `validation.test.ts` and `validation-route.test.ts` cover every message
  branch, including the Python list repr for several missing address fields,
  the early returns and the dropship B2B refusals.
- `operations.test.ts`, `documents.test.ts`, `enable.test.ts`,
  `carrier-batch.test.ts`, `etransport-api.test.ts` and
  `send-plan.test.ts` pin the scope/location selections, document ordering,
  every enable flag (including the batch amend precedence), carrier filtering,
  ANAF request/response values and the send/fetch plans.

## Known gaps

- No XML is rendered and no HTTP request is made; a caller owns both.
- JSON parsing and Python's exact `JSONDecodeError` text are not reproduced;
  the caller passes the parsed body or the error message.
- Translated messages, ORM field storage/compute wiring, record creation and
  unlinking, attachments (`BinaryBytes`), chatter, views, reports and assets
  are not ported.
- The intrastat product-name order is deterministic in the port instead of
  Odoo's set order.
- An empty batch is treated as consistent instead of raising `IndexError`.

Evidence: `odoo-old/addons/l10n_ro_edi_stock/` (models, data template and
tests), `odoo-old/addons/l10n_ro_edi/models/ciusro_document.py`,
`odoo-old/odoo/addons/base/models/res_partner.py` and the tests under
`packages/addon-l10n-ro-edi-stock/tests/`.
