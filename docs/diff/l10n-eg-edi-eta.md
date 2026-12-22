# Egypt ETA e-invoicing behavior

`packages/addon-l10n-eg-edi-eta` ports the pure, DB-free part of Odoo 20's
`l10n_eg_edi_eta` addon. The public entry point is
`packages/addon-l10n-eg-edi-eta/index.ts`; the modules under `lib/` stay
private. The package computes ETA JSON payloads and UUIDs, the decisions
around them (document type, export, applicability, partner tax type, address
validation, submission state, QR/barcode display, alerts), the ETA client's
domains and URLs, and the rounding helpers. Tax amounts are computed by
`@odoo/pkg-tax`, the port of `account.tax`'s document computation.

The ORM models and computes, the HTTP calls, the thumb-drive/middleware
signing, the data files, views, reports, wizards, assets and translations are
not ported. Every method is mapped below, so the table is the parity claim:
a method marked **Out of scope** has no rewrite behavior.

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against values transcribed from Odoo's own tests.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `serialize_eta_document` | `tools/eta_serialize.py:5-18` | `serializeEtaDocument` | **Ported, verified** for nested dicts, lists (key repeated per element), null/boolean/number leaves and the empty payload. |
| `compute_eta_uuid` | `tools/eta_serialize.py:21-22` | `computeEtaUuid` | **Ported, verified** against a SHA-256 vector and key-order sensitivity. |
| `ETAClient.ETA_DOMAINS` | `lib/eta_client.py:10-17` | `ETA_DOMAINS` | **Ported**: all six domains. |
| `api_domain`, `token_domain`, `invoice_domain` | `lib/eta_client.py:75-91` | `etaApiDomain`, `etaTokenDomain`, `etaInvoiceDomain` | **Ported, verified** for both modes. |
| `get_invoice_url`, `get_receipt_url`, `get_product_eta_codes_url` | `lib/eta_client.py:57-73` | `etaInvoiceUrl`, `etaReceiptUrl`, `etaProductCodesUrl` | **Ported, verified**, including Odoo's codes-portal URLs (`test_11_eta_codes_portal_url`). |
| `get_access_token`, `submit_invoices`, `get_invoice_pdf`, `cancel_invoice`, `submit_receipt` | `lib/eta_client.py:22-55,60-68` | `ETA_ENDPOINTS` | **Out of scope**: the HTTP calls. The endpoint paths they build are ported as constants. |
| `_request` | `lib/eta_client.py:93-126` | `etaRequestTimeout` | **Gap**: the timeout decision (`(20, 40)` for PDF, `20` otherwise) is ported; the `requests` call and its exception handling are out of scope. |
| `_parse_error` | `lib/eta_client.py:127-134` | `parseEtaError` | **Ported**: returns the decoded `{error: {code: '000', message}}` object instead of Odoo's JSON string. |
| `ETA_TOKEN_*`, `ETA_SUBMISSION_STATES`, `ETA_INVOICE_SUBMISSION_STATES`, dummy ids | `models/account_move.py:8-19`, `models/eta_submission.py:6-11` | `ETA_TOKEN_DEFAULT_LIFETIME`, `ETA_TOKEN_EXPIRY_MARGIN`, `ETA_SUBMISSION_STATES`, `ETA_INVOICE_SUBMISSION_STATES`, `ETA_DUMMY_SUBMISSION_ID`, `ETA_INVOICE_DUMMY_RESPONSE` | **Ported** as values; the selection labels are in `ETA_SUBMISSION_STATE_LABELS` (English source strings). |
| `_compute_eta_qr_code_str` | `models/account_move.py:59-67` | `etaQrCodeValue` | **Ported, verified** for the accepted URL, demo mode and missing UUID/long id. |
| `_compute_eta_long_id` | `models/account_move.py:69-73` | `etaInvoiceLongId` | **Ported, verified**. |
| `_compute_l10n_eg_edi_submission_values` | `models/account_move.py:75-81` | `etaSubmissionState` | **Ported, verified**. |
| `_compute_l10n_eg_edi_uuid` | `models/account_move.py:83-86` | `etaInvoiceUuid` | **Ported, verified**. |
| `_compute_show_reset_to_draft_button` | `models/account_move.py:88-98` | `etaHideResetToDraftButton` | **Ported, verified** for every branch. |
| `button_draft` | `models/account_move.py:100-102` | `etaResetToDraftValues` | **Ported** as the write values; the ORM write is out of scope. |
| `action_l10n_eg_cancel_invoice` | `models/account_move.py:104-121` | `etaIsAcceptedOrTest` | **Partial**: the EG/posted/accepted-or-test filter is ported; the wizard action and bus notification are out of scope. |
| `_action_get_eta_invoice_pdf` | `models/account_move.py:123-170` | `etaIsAcceptedOrTest`, `etaPdfFetchError` | **Partial**: the move filter and the demo-mode refusal are ported; the HTTP fetch, attachment and chatter are out of scope. |
| `action_post_sign_invoices` | `models/account_move.py:172-226` | `etaIsSignable`, `etaSigningSetupError` | **Partial**: the invoice filter and the one-company/drive/certificate guards are ported; attachment creation and thumb-drive signing are out of scope. |
| `_get_fields_to_detach` | `models/account_move.py:228-231` | `ETA_DETACHED_FIELDS` | **Ported** as a constant. |
| `_l10n_eg_eta_qr_code` | `models/account_move.py:233-242` | `etaBarcodeUrl` | **Ported, verified** for accepted/test and other states. Uses a `quote_plus` port; Python's exact escaping of exotic characters is unknown. |
| `l10n_eg_log_on_sign_failure` | `models/account_move.py:244-251` | — | **Out of scope**: a chatter message only. |
| `_get_l10n_eg_edi_alerts` | `models/account_move.py:254-445` | `getEtaAlerts` | **Ported, verified**: every alert key and predicate, Odoo's insertion order, the repeated `eg_eta_edi_lines_without_product` key overwrite, and the export weight message with and without the UoM group. The `_get_records_action` payloads are out of scope. Messages are the English source strings. |
| `_l10n_eg_edi_exchange_currency_rate` | `models/account_move.py:447-461` | `exchangeCurrencyRate` | **Ported, verified** for the first product line, another currency, no lines and a zero amount. |
| `_l10n_eg_edi_round` | `models/account_move.py:463-468` | `ediRound` | **Ported, verified**: `json_float_round` at five digits with Odoo's ULP epsilon. |
| `_is_l10n_eg_edi_applicable` | `models/account_move.py:470-477` | `isEtaApplicable` | **Ported, verified** for mode, country, state and submission state. |
| `_get_l10n_eg_eta_document_type` | `models/account_move.py:479-487` | `etaDocumentType` | **Ported, verified** for i/c/d, in_refund, unknown types and every export prefix (ei/ec/ed). |
| `_l10n_eg_eta_is_export` | `models/account_move.py:489-490` | `isEtaExport` | **Ported, verified**. |
| `_l10n_eg_eta_get_origin_move` | `models/account_move.py:492-493` | `etaOriginMove` | **Ported, verified**. |
| `_generate_l10n_eg_edi_json` | `models/account_move.py:495-582` | `buildEtaInvoice` | **Ported, verified** against Odoo's expected JSON for `test_1`, `test_2`, `test_3` (fixed tax) and `test_6` (foreign currency, export weights), key order included. The per-line tax computation is `@odoo/pkg-tax`; see the gap below. |
| `_l10n_eg_eta_prepare_invoice_lines_data` | `models/account_move.py:583-653` | `prepareEtaInvoiceLinesData` | **Ported, verified** through the invoice vectors: balance-derived unit price and discount, UoM-converted export weights, item type, currency exchange fields and per-line totals. |
| `_l10n_eg_eta_prepare_address_data` | `models/account_move.py:654-673` | `prepareEtaAddressData` | **Ported, verified** for receiver, issuer branch, individual (no id) and street/street2 joining. |
| `_l10n_eg_edi_send_invoices_in_batch` | `models/account_move.py:675-686` | — | **Out of scope**: HTTP batching grouped by company. |
| `_l10n_eg_eta_send_invoice` | `models/account_move.py:688-723` | `etaResponseForInvoice` | **Partial**: the accepted-over-rejected response matching is ported; the HTTP call and the attachment updates are out of scope. |
| `_l10n_eg_log_and_update_attachment` | `models/account_move.py:725-781` | `etaSubmissionOutcome`, `etaMergeResponseIntoDocument` | **Partial**: the accepted/test/rejected outcome, the stored fields and the merged request/response JSON are ported; the attachment creation, chatter and bus notification are out of scope. The rejected message is normalized whitespace, not Odoo's translated triple-quoted string. |
| `_l10n_eg_get_eta_invoice_pdf` | `models/account_move.py:783-810` | — | **Out of scope**: HTTP download plus attachment and chatter. |
| `_l10n_eg_edi_cancel_invoices` | `models/account_move.py:812-838` | `etaIsCancellableOnEta` | **Partial**: the EG/test-or-accepted filter is ported; the token loop and HTTP calls are out of scope. |
| `_l10n_eg_edi_process_cancel_invoice` | `models/account_move.py:840-873` | `etaCancelErrorMessage` | **Partial**: the error message is ported; the HTTP call is out of scope. |
| `_l10n_eg_edi_post_cancel` | `models/account_move.py:875-885` | — | **Out of scope**: an ORM log write and a bus notification. |
| `_l10n_eg_edi_simulate_send_invoices` | `models/account_move.py:887-899` | `ETA_INVOICE_DUMMY_RESPONSE`, `ETA_DUMMY_SUBMISSION_ID` | **Ported** as the constants the demo path logs; the write is out of scope. |
| `_l10n_eg_edi_prepare_headers` | `models/account_move.py:901-905` | `etaHeaders` | **Ported, verified**. |
| `_l10n_eg_eta_get_access_token` | `models/account_move.py:907-937` | `etaAccessTokenRequest`, `parseTokenLifetime`, `etaTokenExpiry` | **Partial**: the request values, the `int(expires_in)` fallback and the expiry with the 300 second margin are ported; the HTTP call is out of scope. |
| `_compute_is_latest` | `models/eta_submission.py:27-30` | `etaIsLatestSubmission` | **Ported, verified**. |
| `action_retry`, `action_resign` | `models/eta_submission.py:32-51` | — | **Out of scope**: ORM/HTTP orchestration reusing the alert and signing guards above. |
| `_set_eta_long_id_from_response_json` | `models/eta_submission.py:53-64` | `etaLongIdFromResponseJson` | **Ported, verified**. |
| `l10n_eg_building_no` field, `_commercial_fields`, `_address_fields` | `models/res_partner.py:6-12` | — | **Out of scope**: ORM field plumbing. |
| `_check_l10n_eg_missing_address_data` | `models/res_partner.py:14-22` | `hasEtaMissingAddressData` | **Ported, verified** for complete companies, missing building number/VAT/basic fields, individuals below the threshold and the issuer branch. Odoo returns the national identifier itself for an individual at the threshold, inverting the result; the quirk is preserved and pinned by a test. |
| `_l10n_eg_get_partner_tax_type` | `models/res_partner.py:24-29` | `etaPartnerTaxType` | **Ported, verified** for issuer, EG company, EG individual and foreign partner. |
| company ETA fields, address field names, building-number inverse | `models/res_company.py:6-20` | — | **Out of scope**: ORM fields and writes. |
| `_get_invoicing_threshold` | `models/res_company.py:22-23` | `ETA_DEFAULT_INVOICING_THRESHOLD` | **Ported** as the 150000 default; the `ir.config_parameter` lookup is out of scope. |
| product ETA code computes/inverse/create | `models/product_template.py:7-63` | — | **Out of scope**: ORM fields, computes and writes. |
| `action_open_eta_codes_portal` (template and variant) | `models/product_template.py:28-35,57-64` | `etaProductCodesUrl` | **Ported** as the URL decision; the `ir.actions.act_url` dict is trivial and left to the caller. |
| journal ETA fields | `models/account_journal.py:6-16` | — | **Out of scope**: ORM fields. |
| UoM ETA code fields | `models/uom_uom.py:6-17` | — | **Out of scope**: ORM fields. |
| `_compute_display_name` | `models/eta_activity_type.py:14-16` | `etaActivityTypeDisplayName` | **Ported, verified**. |
| `_prevent_eta_accepted_json_deletion` | `models/ir_attachment.py:7-17` | `etaAttachmentDeletionError` | **Ported, verified** as the predicate and message; the `ondelete` hook is out of scope. |
| `_prevent_eta_accepted_invoice_pdf_deletion` | `models/ir_attachment.py:19-29` | `etaAttachmentDeletionError` | **Ported, verified** as the predicate and message; the `ondelete` hook is out of scope. |
| `_onchange_rate_warning` | `models/res_currency_rate.py:8-23` | `etaCurrencyRateWarning` | **Ported, verified** for the EG branch: five-decimal rates pass, finer rates warn, non-EG returns null. The base module's fallback warning is out of scope. |
| `_get_all_extra_edis` | `models/account_move_send.py:8-27` | `ETA_EXTRA_EDIS`, `etaExtraEdiMode` | **Ported** as descriptors; the ORM applicability lambdas stay with `isEtaApplicable`. |
| `_get_alerts` | `models/account_move_send.py:29-42` | `getEtaAlerts` | **Partial**: the ETA-move selection is the extra-EDI mode mapping; the `account.move.send` framework is out of scope. |
| `_call_web_service_before_invoice_pdf_render` | `models/account_move_send.py:44-56` | `splitEtaMoves` | **Partial**: the demo-over-real split is ported; sending is out of scope. |
| cancel wizard `action_cancel_invoice` | `wizards/l10n_eg_edi_cancel_wizard.py:10-12` | — | **Out of scope**: calls the move's cancel method. |
| thumb drive, settings, views, reports, security, static, i18n, data files, post-init hook | `models/eta_thumb_drive.py`, `models/res_config_settings.py`, `views/`, `data/`, `security/`, `static/`, `i18n/`, `__manifest__.py` | — | **Out of scope**: middleware/certificate storage, configuration UI, deployment data, assets and translations. |

### Verified versus unknown

Verified by the 89 tests (258 expects) under
`packages/addon-l10n-eg-edi-eta/tests/`: the four whole-invoice vectors
transcribed from `test_edi_json.py` (`test_1`, `test_2`, the fixed-tax line of
`test_3`, and the foreign-currency export of `test_6`); the serialization
vector and UUID; the rounding, comparison and exchange-rate helpers; every
document-type branch; the partner type and address validators; the submission
state, QR/barcode, reset-to-draft, response and attachment decisions; and the
alert key set and order.

Unknown or not implemented:

- Tax-line rounding reconciliation: Odoo passes the posted journal tax lines to
  `_round_base_lines_tax_details`, which `@odoo/pkg-tax` does not model. Tax
  amounts here come from the document computation only.
- `serializeEtaDocument` formatting of non-JSON-scalar leaves: Python `str()`
  of an int prints without `.0`, exponent notation differs (`1e-07` vs `1e-7`)
  and list/dict reprs are not supported (they throw). Integral JS numbers are
  treated as floats (`1.0`), matching the ETA payload's float fields.
- `etaMergeResponseIntoDocument` emits `JSON.stringify` (no spaces) where Odoo
  stores `json.dumps` (spaces); the parsed document is equal.
- An unset country in `prepareEtaAddressData` is `null`; Odoo's `False`
  serializes as JSON `false`.
- Translations are not ported: messages are the English source strings, and
  the rejected-invoice message whitespace is normalized.
- `etaBarcodeUrl` implements `quote_plus`; escaping of exotic characters is
  not vector-tested.
- Dates are read in UTC (`Date` getters); Odoo's `invoice_date` is a date, so
  the time part is always midnight.
- ORM fields, computes and writes; HTTP transport; thumb-drive signing;
  attachments, chatter and bus notifications; data files, views, reports,
  wizards and translations.

Evidence: `odoo-old/addons/l10n_eg_edi_eta/` (models, lib, tools, tests),
`odoo-old/addons/uom/models/uom_uom.py`,
`odoo-old/addons/product/models/product_template.py`,
`odoo-old/odoo/tools/float_utils.py`, `packages/pkg-tax/`, and the tests under
`packages/addon-l10n-eg-edi-eta/tests/`.