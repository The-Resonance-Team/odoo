# Greece e-invoo localization behavior

`packages/addon-l10n-gr-edi-e-invoo` ports the pure part of Odoo 20's
`l10n_gr_edi_e_invoo`, the Greek myDATA e-invoicing provider bridge. The
public entry point is `packages/addon-l10n-gr-edi-e-invoo/index.ts`; every
module under `lib/` stays private.

The port covers the decisions and payload values of the addon: IAP proxy
configuration and identification, move/document state overrides around the
new `invoice_pending` state, the `send_invoice` request and response
classification, final PDF upload decisions, and the invoice-report values.
It does not port recordsets, ORM fields and computes, attachments, HTTP
requests, QWeb XML rendering, barcode image rendering, views or translations.
The English source strings are returned where Odoo translates them.

The parent `l10n_gr_edi` addon is the peer port `packages/addon-l10n-gr-edi`.
This branch does not carry that package, so the two parent helpers this addon
calls are reproduced locally with their Odoo citations: `greekVatCompact`
(`stdnum.gr.vat.compact`) and `getPreErrorString` (`l10n_gr_edi/utils.py`).

## Method mapping

Status is per method, not general parity. "Ported, verified" means tests
transcribed from `l10n_gr_edi_e_invoo/tests/test_e_invoo.py` (or pinned
vectors) cover the listed behavior; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_proxy_urls` | `account_edi_proxy_user.py:27-35` | `proxyUrls` | **Ported, verified**: fixed production URL, test URL from the `l10n_gr_edi.iap_endpoint` override with trailing slashes stripped, no demo URL. The merge into the other proxy types' URL map is not modelled. |
| `_get_proxy_identification` | `account_edi_proxy_user.py:37-49` | `proxyIdentification` | **Ported, verified**: missing VAT returns Odoo's message and the "Go to company" button text; with VAT the Greek VAT is compacted. The `RedirectWarning` action record is reduced to its button text. |
| `_l10n_gr_edi_proxy_request` | `account_edi_proxy_user.py:51-56` | `proxyRequestUrl` | **Ported, verified**: `server + /api/l10n_gr_edi/1/ + route`. The HTTP request, authentication and `lang` parameter are out of scope. |
| `proxy_type` selection and unique index | `account_edi_proxy_user.py:17-25` | `L10N_GR_EDI_PROXY_TYPE` | Selection value **Ported**; the ORM selection extension and `UniqueIndex` are **Out of scope** (schema). |
| `l10n_gr_edi_state` selection extension | `account_move.py:19-22` | `MydataMoveState` (`invoice_pending`) | State value **Ported** as a type; the field is **Out of scope**. |
| `_compute_from_l10n_gr_edi_document_ids` | `account_move.py:31-47` | `pendingDocumentValues` | **Ported, verified**: first submitted document in `datetime DESC, id DESC` order, and only a pending first document overrides the parent's state/mark/classification mark/attachment. Compute wiring is out of scope. |
| `_compute_show_reset_to_draft_button` | `account_move.py:49-55` | `showResetToDraftOverride` | **Ported, verified**: `invoice_pending` forces the button off, other states keep the inherited value. |
| `_check_draftable` | `account_move.py:57-65` | `draftableError` | **Ported, verified**: `invoice_pending` and `invoice_sent` return the `UserError` message; the caller raises. |
| `_compute_l10n_gr_edi_enable_fields` | `account_move.py:67-72` | `enableSendInvoicesOverride` | **Ported, verified**: only `invoice_pending` moves are overridden to `eligible and is_sale`. |
| `_l10n_gr_edi_get_pre_error_dict` | `account_move.py:74-87` | `invalidIssueDateError`, `greeceToday` | **Ported, verified**: sale documents not pending with a date other than the Athens date add `l10n_gr_edi_invalid_issue_date`; the UTC day boundary at 21:59/22:01 is pinned. |
| `_l10n_gr_edi_get_provider_invoice_id` | `account_move.py:89-93` | `providerInvoiceId` | **Ported, verified**: `<database.uuid>-<move id>`. |
| `_l10n_gr_edi_prepare_invoice_proxy_request` | `account_move.py:95-114` | `invoiceProxyRequestValues` | **Ported, verified** for the request dictionary: `float_repr` total at currency precision, Odoo date/datetime strings, provider id. QWeb rendering and XML cleanup (`:98-104`) are a **Gap**: `xml` is taken as already serialized. |
| `_l10n_gr_edi_prepare_invoice_submission` | `account_move.py:116-151` | `planSubmission`, `submissionAttachmentName` | **Ported, verified** decisions: skip when an `invoice_sent` document exists, reuse a pending document (preserving its timestamp and XML), create otherwise; attachment name `mydata_<name with / -> _>.xml`. Document/attachment creation and XML storage are **Out of scope**. |
| `_l10n_gr_edi_handle_invoice_proxy_result` | `account_move.py:153-230` | `classifyInvoiceProxyResult` | **Ported, verified**: success with every provider field writes the sent values; `tf1`/`tf2` write a transmission-failure error; other errors write the provider message when the upstream status is absent, 2xx or 4xx; everything else stays pending with the unknown-result message. ORM writes, PDF discard and error-document unlinking are returned as flags. |
| `_l10n_gr_edi_get_extra_invoice_report_values` | `account_move.py:232-272` | `extraInvoiceReportValues`, `reportDocument` | **Ported, verified** for the values: first sent document, provider URL before AADE URL, provider identification only for provider-issued invoices, barcode flags. `barcode_src` (barcode rendering into an image data URI) is a **Gap**: the barcode request parameters are returned instead. |
| `_l10n_gr_edi_send_invoices` | `account_move.py:274-311` | `planSubmission`, `classifyInvoiceProxyResult`, `classifyProxyError` | **Ported** decisions; row locking, the proxy call and per-invoice commit are **Out of scope**. |
| `l10n_gr_edi_try_send_invoices` | `account_move.py:313-325` | `planTrySend` | **Ported, verified**: only enabled moves, pre-errors become an error document with the joined message, the rest are sent. |
| `_l10n_gr_edi_try_upload_final_pdf` | `account_move_send.py:12-68` | `finalPdfDocument`, `finalPdfUploadRequest`, `pdfUploadOutcome`, `pdfUploadErrorMessage`, `pdfUploadResult` | **Ported, verified**: first issued document with a provider identifier, parent token, base64 PDF, 2xx success, known provider error messages, `pending/sent/error` document values and the actionable invoice error. Reading attachments and writing the ORM are **Out of scope**. |
| `_call_web_service_after_invoice_pdf_render` | `account_move_send.py:70-75` | - | **Out of scope**: framework hook that loops over invoice data. |
| document state extension and new fields | `l10n_gr_edi_document.py:9-31` | `MydataDocumentState`, `ProviderPdfState`, `PdfDocumentSnapshot` | Types **Ported**; fields and selection extension are **Out of scope**. |
| `_l10n_gr_edi_get_provider_parent_token` | `l10n_gr_edi_document.py:33-36` | `parentTokenFromQrUrl` | **Ported, verified**: `urlsplit(url).path` with trailing slashes stripped, last segment, `False` without a path. |
| `_l10n_gr_edi_get_or_create_proxy_user` | `res_company.py:8-22` | `ediModeForCompany`, `proxyUserDomain`, `planProxyUser` | **Ported, verified** decisions: `test`/`prod` from the environment flag, the three-term domain, reuse or register. The search, row lock and registration are **Out of scope**. |

## Helper dependencies

| Odoo/Python helper | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `float_repr` | `odoo/tools/float_utils.py:313-335` | `odooFloatRepr` | **Ported, verified** against Python `%.*f` vectors, including ties-to-even (`0.125 -> 0.12`), binary-representation cases (`2.675 -> 2.67`) and the `float_is_zero` sign drop. |
| `fields.Date.to_string` | `odoo/orm/fields_temporal.py:186-194` | `odooDateToString` | **Ported**, verified through the request values. |
| `fields.Datetime.to_string` | `odoo/orm/fields_temporal.py:271-280` | `odooDatetimeToString` | **Ported**, verified through the request values. |
| `fields.Date.context_today` | `odoo/orm/fields_temporal.py:141-153` | `greeceToday` | **Ported, verified** for the Athens timezone; takes the instant as a parameter. |
| `stdnum.gr.vat.compact` | `account_edi_proxy_user.py:1,48` | `greekVatCompact` | **Ported**, verified for separators, `EL`/`GR` prefixes and the 8-digit padding. |
| `l10n_gr_edi.utils.get_pre_error_string` | `l10n_gr_edi/utils.py:27-29` | `getPreErrorString` | **Ported, verified**: insertion order, newline separated. |

## Verified versus unknown

Verified by `packages/addon-l10n-gr-edi-e-invoo/tests/`:

- `test_invoice_issuance_and_final_pdf_upload`: the success response document
  values, the `send_invoice` request id/date fields, the parent token
  `PARENT-TOKEN` and base64 PDF of `save_final_pdf`, and the `sent` PDF state.
- `test_unknown_result_reuses_pending_submission`: an uninterpretable result
  keeps the pending document, and a retry reuses its timestamp and XML.
- `test_tf_errors_start_a_fresh_submission`: `tf1`/`tf2` become an error
  document, and the next attempt starts a fresh submission.
- `test_issue_date_uses_current_date_in_greece`: 21:59 UTC is still the same
  Athens date, 22:01 UTC is the next one.

Unknown or not implemented:

- QWeb XML rendering, `cleanup_xml_node`, UTF-8 serialization and the exact
  myDATA XML content.
- Barcode rendering and the `barcode_src` image data URI; the PDF report
  layout; translations.
- HTTP transport, proxy authentication, row locking, commits, attachments and
  every other ORM side effect.
- Non-numeric `upstream_status` values: Odoo would raise a Python
  `TypeError` in the range comparison, while the port treats them as out of
  range. Only numeric statuses are modelled.
- The `invoice_pending` selection values on the move and document models are
  represented as TypeScript types, not stored fields.

Evidence: `odoo-old/addons/l10n_gr_edi_e_invoo/` (models, tests, views),
`odoo-old/addons/l10n_gr_edi/` (`models/account_move.py`,
`models/l10n_gr_edi_document.py`, `utils.py`),
`odoo-old/odoo/tools/float_utils.py`,
`odoo-old/odoo/orm/fields_temporal.py`, and the tests under
`packages/addon-l10n-gr-edi-e-invoo/tests/`.
