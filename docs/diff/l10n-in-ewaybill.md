# Indian e-waybill behavior

## Scope

Odoo 20 `l10n_in_ewaybill` is the Indian GST e-waybill bridge on top of
`l10n_in`. Its Python is `models/l10n_in_ewaybill.py` (790 lines),
`tools/ewaybill_api.py` (209), `models/error_codes.py` (337), the cancel
wizard and small `account.move`/`res.company` extensions. The rest is
presentation and integration: views, the PDF report, security, translations
and the type data XML.

The rewrite lives in `packages/addon-l10n-in-ewaybill`: one root entry point,
`index.ts`, with the implementation private under `lib/` (partners,
document, payload, tax details, checks, errors and the remaining decisions).
Tests import only the root file. The package imports `@odoo/pkg-currency`
(`floatRound`, the port of Odoo's `float_round`) and no other addon, so it
has no addon tier in `.dependency-cruiser.cjs`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_in_ewaybill/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in the package and unit-tested; it does not
mean the ORM wiring, the government HTTP call or the translation around it is
ported. Inputs are plain data interfaces that mirror the Odoo fields
(`lib/types.ts`).

## Method mapping

### `l10n.in.ewaybill` (`models/l10n_in_ewaybill.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields (`name`, `state`, partners, type, transport, cancel, attachment…) | `21-147` | none | **Out of scope**: ORM fields, computes and storage. Their values are inputs of the ported functions. |
| `_get_ewaybill_dependencies`, `_compute_linked_attachment_id` | `152-153,193-206` | none | **Out of scope**: ORM dependency and attachment search. |
| `_get_ewaybill_document_details` | `155-166` | `getDocumentDetails` | **Ported**: purchase documents use `ref` falling back to `name`, others `name`; the date is `move.date`. Evidence `tests/document.test.ts`. |
| `_get_ewaybill_company` | `168-170` | none | **Out of scope**: returns a company record. |
| `_get_seller_buyer_details` + `l10n_in._get_l10n_in_seller_buyer_party` | `172-185`; `l10n_in/models/account_invoice.py:549-557` | `getSellerBuyerDetails` | **Ported**: the outbound (vendor bill) mapping and the sale/company mapping, with the warehouse-address fallback. Evidence `tests/document.test.ts`. |
| `_is_incoming`, `_compute_supply_type` | `187-190,220-223` | `isIncoming`, `supplyType` | **Ported**: incoming is `move.is_outbound()` and yields supply type 'I'. Evidence `tests/document.test.ts`. |
| `_compute_ewaybill_document_details`, `_compute_ewaybill_company`, `_compute_document_partners_details` | `208-218,225-237` | the document helpers | **Ported** as decisions; assigning the compute results to fields is out of scope. |
| `_compute_is_editable` | `239-251` | `computeIsEditable` | **Ported** for both branches. Evidence `tests/document.test.ts`. |
| `_compute_content` | `253-261` | `ewaybillGenerateDirectJson` | **Ported** for the payload; the Binary field and `json.dumps` encoding are out of scope. |
| `_compute_display_name` | `263-266` | `displayName` | **Ported**. Evidence `tests/ewaybill.test.ts`. |
| `_compute_vehicle_type` | `268-271` | `computeVehicleType` | **Ported**: ship transport (mode '4') of a pending e-waybill is 'O'. Evidence `tests/ewaybill.test.ts`. |
| `action_export_content_json` | `273-278` | `exportContentAction` | **Ported** as the action dict. Evidence `tests/ewaybill.test.ts`. |
| `action_generate_ewaybill`, `action_cancel_ewaybill`, `action_reset_to_pending`, `action_print` | `280-309` | `checkConfiguration`, `getCancellationRequestVals` | **Gap**: the actions orchestrate the government API, ORM writes and a PDF report. Only their pure pieces are ported. |
| `_get_default_help_message` | `311-317` | `getDefaultHelpMessage` | **Ported**; the translation wrapper is not. Evidence `tests/ewaybill.test.ts`. |
| `_check_configuration` | `319-332` | `checkConfiguration` | **Ported**: every check in Odoo's method order. Evidence `tests/checks.test.ts`. |
| `_check_transporter` | `334-341` | `checkTransporter` | **Ported**: invalid transporter GSTIN when not a road vehicle, and regular vehicle for ship. Evidence `tests/partners.test.ts`. |
| `_check_partners` | `343-350` | `checkPartners` | **Ported**: each distinct partner validated. Odoo iterates a set, so message order is unspecified; the port keeps first-seen order. |
| `_check_state` | `352-359` | `checkState` | **Ported**; `moveState` null means no linked move. Evidence `tests/checks.test.ts`. |
| `_check_pincode` | `361-368` | `checkPincode` | **Ported**. Evidence `tests/partners.test.ts`. |
| `_l10n_in_validate_partner` | `370-386` | `validatePartner` | **Ported**: TIN, state, six-digit zip and country rules, display-name prefix. Evidence `tests/partners.test.ts`. |
| `_check_document_number` | `388-391` | `checkDocumentNumber` | **Ported**: 1-16 characters. Odoo raises on a False value; the port reports the message. |
| `_check_lines` | `393-414` | `checkLines`, `checkInvalidHsnCode` | **Ported**: product presence, non-service product and per-line HSN validity. Evidence `tests/checks.test.ts`. |
| `_check_gst_treatment`, `_get_billing_partner` | `416-427` | `checkGstTreatment`, `getBillingPartner` | **Ported**. Evidence `tests/partners.test.ts`, `tests/document.test.ts`. |
| `_write_error`, `_write_successfully_response`, `_lock_ewaybill` | `429-446` | none | **Out of scope**: ORM writes and the database row lock. |
| `_l10n_in_ewaybill_handle_zero_distance_alert_if_present` | `448-455` | `handleZeroDistanceAlertIfPresent` | **Ported**: both Odoo test alerts (surrounding text and single). Evidence `tests/ewaybill.test.ts`. |
| `_handle_internal_warning_if_present` | `457-466` | `takeInternalWarnings` | **Ported** as the decision (pop `odoo_warning`, post vs write); the chatter and error writes are out of scope. Evidence `tests/errors.test.ts`. |
| `_handle_error` | `468-474` | `errorBlockingLevel` | **Ported** for the warning/error decision; the ORM write is out of scope. Evidence `tests/errors.test.ts`. |
| `_get_ewaybill_request_json` | `476-477` | `ewaybillGenerateDirectJson` | **Ported** (same payload). |
| `_create_and_post_response_attachment` | `479-504` | none | **Out of scope**: attachments, message post and JSON formatting. |
| `_get_cancellation_request_vals` | `506-513` | `getCancellationRequestVals` | **Ported**: both Odoo vectors (with and without remarks). Evidence `tests/ewaybill.test.ts`. |
| `_ewaybill_cancel`, `_generate_ewaybill`, `_log_retry_message_on_generate` | `515-569` | none | **Gap**: the government HTTP transaction, lock, commits and response writes. The pure response handling is ported. |
| `_convert_str_datetime_to_date` | `571-587` | `convertStrDatetimeToDate` | **Ported** for the three documented formats, empty/unknown values and an impossible date (RangeError like ValueError). Evidence `tests/dates.test.ts`. |
| `_get_partner_state_code` | `589-593` | `getPartnerStateCode` | **Ported**: 99 for non-Indian or SEZ ship-to, otherwise `state_id.l10n_in_tin`. Odoo's `int()` failure becomes a RangeError. Evidence `tests/partners.test.ts`, `tests/payload.test.ts`. |
| `_get_l10n_in_ewaybill_line_details` | `595-619` | `getEwaybillLineDetails` | **Ported**: product/description truncation, UOM before the dash, HSN digits, signed taxable amount, GST rates and cess. Odoo's UoM, full-discount and cess vectors are covered by `tests/tax-details.test.ts`. |
| `_prepare_ewaybill_base_json_payload` (incl. nested `get_transaction_type` and `prepare_details`) | `621-686` | `prepareEwaybillBaseJsonPayload`, `getTransactionType` | **Ported**: all keys, the four transaction types, state codes, pincodes and the Export/Import URP overrides. The Odoo export/SEZ vectors are covered by `tests/payload.test.ts`. |
| `_prepare_ewaybill_transportation_json_payload` | `688-700` | `prepareEwaybillTransportationJsonPayload` | **Ported**: only non-empty values, Odoo key order. Evidence `tests/payload.test.ts`. |
| `_prepare_ewaybill_tax_details_json_payload` | `702-734` | `prepareEwaybillTaxDetailsJsonPayload` | **Ported** given `_l10n_in_prepare_tax_details()` output (a Gap below): item list, totals, rounding, other base values and the overseas reverse-charge adjustment. The Odoo global-discount vector is reproduced; the reverse-charge branch has no Odoo vector. |
| `_ewaybill_generate_direct_json` | `736-741` | `ewaybillGenerateDirectJson` | **Ported**: the Odoo `test_edi_json` payload is reproduced (except `docNo` being null instead of JSON false for an empty Char). Evidence `tests/payload.test.ts`. |
| `_set_data_from_attachment` | `743-764` | `extractAttachmentData` | **Ported** from parsed JSON: both key generations. Evidence `tests/ewaybill.test.ts`. |
| `_generate_and_attach_pdf`, `_unlink_l10n_in_ewaybill_prevent` | `766-790` | none | **Out of scope**: QWeb PDF report and the unlink guard. |

### `EWayBillError` and `EWayBillApi` (`tools/ewaybill_api.py`)

| Odoo 20 method or table | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `ERROR_CODES` | `models/error_codes.py:7-337` | `EWAYBILL_ERROR_CODES` (`lib/error-codes.json`) | **Ported**: all 329 government codes and messages as data. Evidence `tests/errors.test.ts`. Translations are not ported. |
| `EWayBillError.__init__`, `_set_missing_error_message`, `_find_missing_error_message`, `get_all_error_message`, `get_error_codes` | `18-45` | `EWayBillError`, `setMissingErrorMessage`, `findMissingErrorMessage` | **Ported**: message filling, the support fallback, '<br/>' joining, code list and the `odoo_warning` default. Evidence `tests/errors.test.ts`. |
| `EWayBillApi` (`__init__`, JSON-RPC, authentication, generate/cancel transactions, get-by-consigner, no-config error) | `48-209` | none | **Out of scope / Gap**: IAP HTTP client, token handling and response retries against the government portal. The error objects it raises are ported. |

### Cancel wizard (`wizard/l10n_in_ewaybill_cancel.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `cancel_reason` selection | `13-18` with `l10n_in/models/account_invoice.py:14-19` | `CANCEL_REASON_LABELS` | **Ported** as the label table. Evidence `tests/ewaybill.test.ts`. |
| `cancel_ewaybill` | `21-27` | `getCancellationRequestVals` | **Gap**: writes the reason to the e-waybill and calls the government API. The payload builder is ported. |

### `l10n_in` and base helpers called by this addon

| Odoo 20 method or constant | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_l10n_in_prepare_tax_details`, `_prepare_invoice_aggregated_taxes` | `l10n_in/models/account_invoice.py:504-547` | input `EwaybillTaxDetails` | **Gap**: the tax aggregation engine is not ported. The e-waybill builder takes its output shape as input, so its per-line and total behavior is ported but the tax engine itself is not claimed. |
| `_get_l10n_in_tax_details_by_line_code` | `l10n_in/models/account_invoice.py:582-593` | `getTaxDetailsByLineCode` | **Ported**: first rate kept, amounts summed, reverse-charge flag. Evidence `tests/tax-details.test.ts`. |
| `_l10n_in_extract_digits`, `_l10n_in_is_service_hsn`, `_l10n_in_round_value` | `l10n_in/models/account_invoice.py:559-580` | `extractDigits`, `isServiceHsn`, `l10nInRoundValue` | **Ported**; rounding reuses `floatRound` from `@odoo/pkg-currency/float-round` and re-reads the fixed representation like `json_float_round`. |
| `account.move.line._l10n_in_check_invalid_hsn_code` | `l10n_in/models/account_move_line.py:60-71` | `checkInvalidHsnCode` | **Ported**. Evidence `tests/checks.test.ts`. |
| `res.partner.check_vat_in` | `base res_partner.py:2089-2102`; `l10n_in/models/res_partner.py:14-15,240-248` | `isValidGstin`, `TEST_GST_NUMBER`, `TEST_GST_NUMBER_BVM` | **Ported**: all six GSTIN formats and the always-valid EDI test numbers. Evidence `tests/gstin.test.ts`. |
| `_l10n_in_get_warehouse_address` | `l10n_in/models/account_invoice.py:459-462` | `warehouseAddress` input | **Out of scope**: overridden by the stock bridges; the port takes the resulting partner. |
| `EDI_CANCEL_REASON` | `l10n_in/models/account_invoice.py:14-19` | `CANCEL_REASON_LABELS` | **Ported**. |
| `account.move.is_inbound/is_outbound/is_purchase_document` | `account/models/account_move.py:7404-7422` | `isInboundMoveType`, `isOutboundMoveType`, `isPurchaseDocumentType` | **Ported** with the receipt variants. Evidence `tests/document.test.ts`. |
| `fields.Date.context_today` | `odoo/orm/fields_temporal.py:141-154` | `documentDateString` | **Ported** for the Asia/Kolkata context: naive UTC shown in UTC+05:30 then formatted DD/MM/YYYY. Evidence `tests/dates.test.ts`. |
| `json_float_round` | `odoo/tools/float_utils.py:369-405` | `l10nInRoundValue` | **Ported** on top of `floatRound`; the shortest-representation re-read is `toFixed` + `parseFloat`. |

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-in-ewaybill/tests/`, transcribed
from `l10n_in_ewaybill/tests/test_ewaybill_json.py` where Odoo has a vector:
the full `test_edi_json` payload (partners, item lines, UoM conversion,
100% discount, zero quantity and global discount totals); the zero-distance
alert extraction; the export (overseas and SEZ) base fields; the cancellation
payload with and without remarks; and the GSTIN, HSN, pincode, transporter
and document checks.

Unknown or not implemented:

- The `l10n_in` tax aggregation (`_l10n_in_prepare_tax_details`) that feeds
  the tax payload; its Odoo tag ids and reverse-charge grouping are not
  modelled. The overseas reverse-charge adjustment has no Odoo vector here.
- The government HTTP transactions, authentication, IAP credits, retries,
  locks, commits, attachments and chatter messages.
- ORM fields, computes, views, reports, security, translations and the type
  data XML loading.
- Odoo's JSON `false` for an empty Char (`docNo`) is `null` here, and
  non-ASCII digits are matched as ASCII by the HSN regexes. Float
  stringification extremes and Python `int()`/translation edge cases are not
  differential-tested.

Evidence: `odoo-old/addons/l10n_in_ewaybill/`, the helpers it calls in
`odoo-old/addons/l10n_in/` and `odoo-old/odoo/`, and the tests under
`packages/addon-l10n-in-ewaybill/tests/`.
