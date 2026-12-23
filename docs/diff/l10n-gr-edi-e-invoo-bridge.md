# Greece e-invoo direct bridge behavior

`packages/addon-l10n-gr-edi-e-invoo-bridge` ports the pure part of Odoo 20's
`l10n_gr_edi_e_invoo_bridge`, the direct Methodoos API bridge on top of
`l10n_gr_edi` and `l10n_gr_edi_e_invoo`. The public entry point is
`packages/addon-l10n-gr-edi-e-invoo-bridge/index.ts`; every module under
`lib/` stays private.

The port covers the addon's decisions and payload values: the API endpoint,
headers, timeout and response reading, the API-token pre-error and error
documents, the `send_invoice` multipart form, the final-PDF upload plan and
outcome, and the send loop's per-company and per-invoice decisions. It does
not port recordsets, ORM fields and computes, company grouping, row locking,
commits, attachments, HTTP transport, views, translations or
`data/neutralize.sql`. English source strings are returned where Odoo
translates them.

This branch does not carry the parent packages (`addon-l10n-gr-edi`,
`addon-l10n-gr-edi-e-invoo`), so the one parent helper the bridge calls is
reproduced locally with its Odoo citation: `parentTokenFromQrUrl`
(`_l10n_gr_edi_get_provider_parent_token`). Behaviour owned by the parent
addons (`_l10n_gr_edi_prepare_invoice_submission`,
`_l10n_gr_edi_handle_invoice_proxy_result`) is out of scope here.

## Method mapping

Status is per method, not general parity. "Ported, verified" means tests in
`packages/addon-l10n-gr-edi-e-invoo-bridge/tests/` check the listed cases;
"Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `EInvooRequestError` | `exceptions.py:6-8` | `EInvooRequestError`, `E_INVOO_REQUEST_ERROR_MESSAGE` | **Ported, verified**: the default message for an absent, null or empty message, and a custom message kept as given. `LazyTranslate` is not ported; the English source string is used. |
| `EInvooAuthenticationError` | `exceptions.py:11-13` | `EInvooAuthenticationError`, `E_INVOO_AUTHENTICATION_ERROR_MESSAGE` | **Ported, verified**: fixed invalid-token message and the request-error parent, with a `kind` discriminant for the catch order. |
| `E_INVOO_API_URL`, `E_INVOO_TEST_API_URL`, `E_INVOO_TIMEOUT` | `account_move.py:11-13` | `E_INVOO_API_URL`, `E_INVOO_TEST_API_URL`, `E_INVOO_TIMEOUT` | **Ported**: the two hosts and the `(connect 5, read 30)` timeout. |
| `E_INVOO_TOKEN_NOT_SET` | `account_move.py:15` | `E_INVOO_TOKEN_NOT_SET` | **Ported** as the English source string; translation is out of scope. |
| `_l10n_gr_edi_get_pre_error_dict` | `account_move.py:21-35` | `methodoosTokenPreError` | **Ported, verified**: a sale document (receipts included) without a Methodoos token adds `l10n_gr_edi_missing_methodoos_token` with the Settings URL action; no entry for a purchase document or with a token. Merging into the inherited dictionary is out of scope. |
| `_l10n_gr_edi_format_e_invoo_response` | `account_move.py:37-50` | `formatEInvooResponse` | **Ported, verified**: status kept; empty body leaves `response` null; valid JSON is parsed; a JSON decoding error is swallowed; a supplied `response.json` is used; other errors propagate. The `requests.Response` object itself is out of scope. |
| `_l10n_gr_edi_post_e_invoo` | `account_move.py:52-80` | `eInvooPostRequest`, `eInvooNetworkError`, `classifyEInvooResponse` | **Ported** request values and decisions: test/production URL, bearer and accept headers, timeout, no redirects, default request error after a network failure, and an authentication error when `success is False` and the error contains "invalid api token" case-insensitively. The HTTP call, logging and raising are out of scope. |
| `_l10n_gr_edi_issue_invoice` | `account_move.py:82-101` | `issueInvoiceFormValues`, `issueInvoiceRequest` | **Ported, verified**: the fixed `post_invoices` action, XML, name, total, datetime and `move_id` from the invoice id, in Odoo insertion order; `invoice_currency` and `issue_date` only when truthy; multipart parts without a filename. The call itself is out of scope. |
| `_l10n_gr_edi_send_invoices` | `account_move.py:103-139` | `companySendPlan`, `invoiceSendDecision`, `invoiceSendErrorOutcome` | **Ported** decisions: no company token creates an error document per invoice and skips the company; no submission is skipped; an authentication error writes `invoice_error` with the message; another request error only sets the message; a result goes to the parent handler. Company grouping, row locking, the parent submission/result methods and commits are **Out of scope**. |
| `_l10n_gr_edi_try_upload_final_pdf` | `account_move_send.py:11-68` | `finalPdfUploadDocument`, `finalPdfUploadPlan`, `finalPdfUploadOutcome`, `finalPdfUploadErrorOutcome`, `finalPdfUploadRequest` | **Ported, verified**: first issued document with a provider identifier, skip when the PDF was sent, send-data PDF before the attached report (empty bytes fall back), parent token from the QR URL, token/PDF/token errors, 2xx success, provider error or default message, and the document plus invoice-data error values. The HTTP call and ORM writes are out of scope. |
| `_call_web_service_after_invoice_pdf_render` | `account_move_send.py:70-75` | - | **Out of scope**: framework hook that loops over invoice data. |
| `l10n_gr_edi_methodoos_api_token` on `res.company` | `res_company.py:4-11` | - | **Out of scope**: ORM field (`groups`, `copy`). |
| `l10n_gr_edi_methodoos_api_token` on `res.config.settings` | `res_config_settings.py:4-10` | - | **Out of scope**: related ORM field. |
| Company/settings views | `views/res_company_views.xml`, `views/res_config_settings_views.xml` | - | **Out of scope**: views. |
| Neutralize SQL | `data/neutralize.sql` | - | **Out of scope**: database setup. |

## Helper dependencies

| Odoo/Python helper | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_l10n_gr_edi_get_provider_parent_token` (parent addon) | `l10n_gr_edi_e_invoo/models/l10n_gr_edi_document.py:33-36` | `parentTokenFromQrUrl` | **Reproduced locally, verified**: `urlsplit(url).path`, trailing slashes stripped, last segment, `False` without a path. The parent package is not on this branch. |
| `urllib.parse.urlsplit` | parent `l10n_gr_edi_document.py:34` | private `urlsplitPath` | **Ported** for absolute, protocol-relative, scheme-only and plain values, with the query and fragment dropped. Full RFC 3986 splitting is not claimed. |
| `base64.b64encode(value).decode()` | `account_move_send.py:44` | private `base64Encode` | **Ported, verified** through the `save_invoice_fpdf` payload (`%PDF-1.4 final invoice` and padding cases). |
| `requests.Response.json` | `account_move.py:46` | `EInvooHttpResponse.json` | The caller supplies the parser; `JSON.parse` is the default. |
| Python truthiness and `isinstance(..., dict)` | `account_move.py:43,72-76`; `account_move_send.py:25,33,47,55-56` | `isDict`, Boolean/length checks | **Ported** case by case: empty strings, zero, null and empty bytes are falsy, as in Python. |

## Verified versus unknown

Verified by `packages/addon-l10n-gr-edi-e-invoo-bridge/tests/`:

- `api.test.ts`: both endpoint hosts, headers, timeout and redirect flag,
  network-error message, empty/JSON/invalid-JSON bodies, custom JSON parser,
  token rejection (case-insensitive) and 2xx status range.
- `issue-invoice.test.ts`: the form values and their insertion order from the
  request values of `test_invoice_issuance_and_final_pdf_upload`, the optional
  currency and issue date, and the multipart parts.
- `final-pdf.test.ts`: parent token `PARENT-TOKEN` from
  `https://e-invoo.com/veriry/INVOICE-IDENTIFIER/PARENT-TOKEN`, document
  selection, skip and error plans, the base64 PDF payload, the attached-PDF
  fallback, 2xx success, provider error and default messages, and the
  authentication error caught by the PDF step.
- `send-invoices.test.ts`: the missing-token pre-error action, the missing
  token error document, the company send plan, and each send decision.
- `errors.test.ts`: both exception messages and the parent/subclass relation.

Unknown or not implemented:

- Translations, `LazyTranslate` and locale-dependent messages.
- HTTP transport, logging, proxy authentication, row locking, commits,
  attachments, recordset order/grouping and every other ORM side effect.
- Non-string provider `error` values: Python would fail on `.lower()`, while
  the port treats them as no match. A truthy non-dictionary `response` would
  fail on `.get()` in Python and behaves as empty here.
- `str()` conversion of non-string form values: the bridge's request values
  are all strings, so only those are modelled.
- PDF bytes as attachment storage: the port takes `Uint8Array` content, not
  an `ir.attachment` record.

Evidence: `odoo-old/addons/l10n_gr_edi_e_invoo_bridge/` (models, exceptions,
tests, views, data), `odoo-old/addons/l10n_gr_edi_e_invoo/models/`
(`l10n_gr_edi_document.py`), and the tests under
`packages/addon-l10n-gr-edi-e-invoo-bridge/tests/`.