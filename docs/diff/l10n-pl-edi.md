# Poland KSeF (FA(3)) localization behavior

`packages/addon-l10n-pl-edi` ports the pure, DB-free behavior of Odoo 20's
`l10n_pl_edi` (pinned source `odoo-old/addons/l10n_pl_edi`). The public entry
point is `packages/addon-l10n-pl-edi/index.ts`; every module under `lib/` is
private. Recordsets, ORM fields, the QWeb template, HTTP calls to KSeF,
certificates/XAdES signing, encryption, attachments, cron jobs, views and
reports are out of scope. The package imports only `pkg-*` packages
(`@odoo/pkg-currency`, `@odoo/pkg-tax`), so it declares no addon tier.

FA(3) XML is read with a small namespace-agnostic reader (`lib/xml.ts`) that
mirrors the `{*}Tag` lookups Odoo makes with lxml; it is infrastructure, not a
ported Odoo method. The ported behavior on top of it is in `bill-import.ts`
and `qr.ts`.

### Method mapping

Status is per method, not general parity. "Ported, verified" means the listed
rewrite entry point is covered by tests with vectors from the Odoo source or its
tests; "Gap" names what is left; "Out of scope" means the behavior needs the ORM,
HTTP, storage or rendering and is not claimed.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `exceptions.py` classes | `exceptions.py:4-16` | `KsefRateLimitError`, `KsefUnavailableError`, `KsefTimeoutError` | **Ported**: same names, inheritance (timeout is unavailable) and `retry_after` parsing. They extend `Error` instead of Odoo's `UserError`. |
| `_l10n_pl_edi_check_mandatory_fields` | `models/account_move.py:64-73` | `checkMandatoryCompanyFields` | **Ported, verified** for no error, missing VAT, each missing address part and both errors (VAT first). The messages keep Odoo's trailing newline. |
| `_l10n_pl_edi_get_ksef_invoice_type` | `models/account_move.py:75-111` | `ksefInvoiceType` | **Ported, verified** for VAT, KOR without origin, KOR/KOR_ZAL/KOR_ROZ after the origin type, ZAL, ROZ, a positive downpayment and a zero-at-rounding downpayment. The sale downpayment lines are passed as booleans. |
| `_l10n_pl_edi_get_related_invoices` | `models/account_move.py:113-135` | `relatedAdvanceInvoiceNumbers` | **Ported** for the posted-ZAL filter and OrderedSet dedupe. **Gap**: `line_ids.sale_line_ids.order_id` (requires `sale`) is resolved by the caller, which passes the sale orders' invoices. |
| `_l10n_pl_edi_get_xml_values` | `models/account_move.py:137-297` | `buildKsefXmlValues`, `buildInvoiceLineValues`, `buildCorrectionInfo`, `buyerIdentification`, `advanceExchangeRate`, `deliveryDateTag` | **Ported** for the computed values: line values with index-based `NrWierszaFa`, `UU_ID`, P_7/P_8A/P_8B/P_9A/P_11/P_12 and the correction sign; correction info; tax summary; special-transaction flags; `P_23`, `PrefiksPodatnika` and reverse charge; buyer identification branches; `KursWalutyZ` (0.50000 vector from `test_l10n_pl_edi.py:585-620`) and P_6. **Gap/out of scope**: the record fields (invoice, seller, buyer, addresses, `DataWytworzeniaFa` from the clock) and the QWeb dictionary of callables; the caller supplies resolved values. |
| `_l10n_pl_edi_render_xml` | `models/account_move.py:299-307` | none | **Out of scope**: QWeb rendering and the empty-line strip. |
| `_l10n_pl_edi_get_qr_host` | `models/account_move.py:309-313` | `ksefQrHost` | **Ported, verified** for prod and test. |
| `_l10n_pl_edi_get_qr_hash` | `models/account_move.py:315-320` | `ksefXmlHash` | **Ported, verified**: urlsafe base64 SHA-256 without padding, empty for no content (vector computed with Python's hashlib). |
| `_l10n_pl_edi_get_xml_bytes` | `models/account_move.py:322-324` | none | **Out of scope**: attachment storage; the functions take the bytes directly. |
| `_l10n_pl_edi_get_qr_xml_values` | `models/account_move.py:326-341` | `parseKsefQrXmlValues` | **Ported, verified** for the seller NIP and P_1, empty content and unreadable XML. **Gap**: the date is returned as the ISO string, not as a date object. |
| `_l10n_pl_edi_generate_qr_link` | `models/account_move.py:343-352` | `buildKsefQrLink` | **Ported, verified** for the PL-only guard, the test/prod hosts, and the empty result without hash, NIP, date or readable XML. **Gap**: an unparseable P_1 raises in Odoo and returns `''` here. |
| `_l10n_pl_edi_generate_qr` | `models/account_move.py:354-362` | none | **Out of scope**: barcode rendering and the image data URI. |
| `_l10n_pl_edi_handle_ksef_unavailable` | `models/account_move.py:364-375` | none | **Out of scope**: a hook that always returns False (no override in this addon). |
| `_l10n_pl_edi_get_status_mapping` | `models/account_move.py:377-394` | `KSEF_STATUS_MAPPING`, `ksefStatusUpdate` | **Ported, verified** for all twelve codes, 200, 500 with and without a description, 550 (no description appended, `test_l10n_pl_edi.py:1392-1404`), an unknown code and a missing code. |
| `action_l10n_pl_edi_update_invoice_status` | `models/account_move.py:396-453` | `ksefStatusUpdate` (the mapping decision) | **Partially ported**: the status/header decision. **Out of scope**: the KSeF HTTP call, `message_post`, field writes and PDF refresh. |
| `_l10n_pl_edi_store_pdf`, `action_l10n_pl_edi_get_invoice_UPO`, `_cron_l10n_pl_edi_check_invoice_status` | `models/account_move.py:455-553` | none | **Out of scope**: report rendering, attachments, UPO download, cron. |
| `button_draft` | `models/account_move.py:555-571` | `shouldResetKsefFields`, `KSEF_RESET_FIELDS` | **Ported decision**, verified for PL/rejected only and the five cleared fields. The ORM write is out of scope. |
| `_compute_show_reset_to_draft_button` | `models/account_move.py:573-583` | `showResetToDraft` | **Ported**, verified for sent, accepted, rejected, no status and an already-hidden button. |
| `_get_fields_to_detach` | `models/account_move.py:585-588` | `KSEF_DETACH_FIELDS` | **Ported**: the two binary fields. |
| `l10n_pl_edi_get_ksef_bill_vals_from_xml` | `models/account_move.py:590-780` | `parseFa3BillXml`, `taxAmountFromP12`, `taxXmlIdFromP12`, `P12_TO_TAX_XML_ID`, `decimalSubtract`, `partnerVatCandidates`, `taxFallbackDomain`, `chooseMappedTax` | **Ported, verified** against Odoo's import fixtures: net unit prices (3.19, 5.00, 5.00), gross price backed out from P_12 (5.25 at 5% is 5), zero-value line, P_10 discount with exact decimal subtraction (41.37, 118.3 from `test_l10n_pl_edi.py:1060-1085`), the vendor/header values of `fa3_bill.xml`, the uninterpretable-rate message and the P_12 map. **Gap/out of scope**: the partner/currency/fiscal-position/tax searches and creations, ORM `Command` values and the tax-missing `UserError` raising (the caller owns the ORM). |
| `_cron_l10n_pl_edi_download_bills`, `_l10n_pl_edi_download_bills_from_ksef`, `_fetch_bills_data`, `_decode_fa3_ksef` | `models/account_move.py:761-780, 857-920` | none (decisions extracted separately) | **Out of scope**: HTTP, ORM writes, savepoints, attachments, PDF. |
| `_handle_download_bills_from_ksef_error` | `models/account_move.py:782-788` | `downloadRetryDecision` | **Ported decision**, verified for a retry delay and for raising. The cron trigger is out of scope. |
| `_fetch_bills_metadata` | `models/account_move.py:790-855` | `collectInvoiceMetadata`, `metadataQuery`, `addDays`, `addMonths`, `newBillNumbers` | **Ported, verified** against the Odoo tests: the far-in-the-past slide over three windows (`test_l10n_pl_edi.py:1090-1145`), the populated-window walk with paging and dedupe (`:1175-1230`), the 2026-01-31 start, and rate-limit versus raise. **Gap/out of scope**: the ORM search/create of bills and their messages. Month arithmetic is implemented directly (calendar clamp like `relativedelta`). |
| `_get_edi_decoder` | `models/account_move.py:921-928` | `isFa3KsefXml` | **Ported decision**: `kodSystemowy == 'FA (3)'`. The decoder dispatch is out of scope. |
| `_get_all_extra_edis` | `models/account_move_send.py:15-27` | `PL_KSEF_EXTRA_EDI`, `isPlKsefApplicable` | **Ported**, verified for the declaration and for PL/register applicability. |
| `_get_alerts` | `models/account_move_send.py:29-39` | `checkMandatoryCompanyFields` | **Ported decision**. The move dispatch (`extra_edis` or `fa3_pl`) is the caller's. |
| `_call_web_service_before_invoice_pdf_render` | `models/account_move_send.py:41-131` | `isKsefSendCandidate`, `isFutureDated`, `ksefSendError` | **Partially ported**: the candidate predicate, the future-date skip and the error shape. **Out of scope**: the session, XML send, writes, commits and the KSeF HTTP calls. |
| `_l10n_pl_edi_try_status_fetch_from_ksef` | `models/account_move_send.py:132-161` | `ksefStatusFetchWarning` | **Partially ported**: the warning payload. **Out of scope**: the sleep/retry loop and cron trigger. |
| `_compute_show_fetch_in_einvoices_button`, `button_fetch_in_einvoices` | `models/account_journal.py:6-17` | none | **Out of scope**: ORM compute and UI action. |
| `_compute_l10n_pl_edi_register` | `models/res_company.py:17-22` | `isKsefRegisterEnabled` | **Ported**: enabled iff a certificate is set. |
| `_cron_l10n_pl_edi_refresh_tokens` | `models/res_company.py:24-43` | none | **Out of scope**: authentication and token storage. |
| `_l10n_pl_edi_ksef_authenticate` | `models/res_config_settings.py:76-117` | `ksefAuthenticationError` | **Partially ported**: the three input checks (Polish VAT, certificate, private key) with Odoo's messages. **Out of scope**: XAdES signing, challenge, token redemption and ORM writes. |
| `_compute_l10n_pl_edi_certificate`, `_l10n_pl_edi_reset`, `_set_l10n_pl_edi_certificate` | `models/res_config_settings.py:40-74` | none | **Out of scope**: ORM compute/inverse/onchange. |
| `_get_suggested_invoice_edi_format` | `models/res_partner.py:9-14` | `suggestedInvoiceEdiFormat` | **Ported**: `fa3_pl` for PL. **Gap**: other countries defer to the base implementation, which is not modelled (returns `undefined`). |
| `_get_address_format` | `models/res_partner.py:16-20` | `addressFormatWithoutCountryName` | **Ported**, verified against the PL country format; `displayAddress` ported from base `res_partner.py:1309-1341` gives the inline address used for `AdresL1`. |
| `_get_api_url`, `_make_headers` | `tools/ksef_api_service.py:34-45` | `ksefApiUrl`, `ksefEndpoint`, `ksefApiHeaders` | **Ported**, verified for prod/test and the bearer header. |
| `_get_request_error_class` | `tools/ksef_api_service.py:47-57` | `requestErrorKind` | **Ported**, verified for timeout, connection error, 5xx, 4xx and no response (`test_l10n_pl_edi.py:1285-1315`). |
| `_make_request` | `tools/ksef_api_service.py:59-88` | `httpStatusDecision` | **Partially ported**: the 401 retry, 429 with Retry-After and error branches. **Out of scope**: HTTP, token refresh, logging and exception raising. |
| `send_invoice` | `tools/ksef_api_service.py:206-235` | `ksefInvoicePayload`, `KSEF_SESSION_FORM_CODE` | **Partially ported**: the payload shape and the `offlineMode` flag (`test_l10n_pl_edi.py:1230-1245`). **Out of scope**: AES-CBC encryption, padding and the HTTP call. |
| `get_invoices_status`, `get_invoice_status`, `get_invoice_upo` | `tools/ksef_api_service.py:257-322` | `ksefContinuationHeaders` | **Partially ported**: the continuation-token header. **Out of scope**: the HTTP calls and their session/ORM dependencies. |
| `get_invoice_hash` | `tools/ksef_api_service.py:288-289` | `invoiceHashBase64` | **Ported**, verified on a known SHA-256. |
| `find_invoice_in_session` | `tools/ksef_api_service.py:291-305` | `findInvoiceInSession` | **Ported, verified** for paging by continuation token until the hash matches (`test_l10n_pl_edi.py:1373-1387`), stopping at the match (`:1391-1404`) and no match. The HTTP page fetch is injected. |
| `_get_public_keys`, `open_ksef_session`, `refresh_access_token`, `close_ksef_session`, `get_session_status`, `get_challenge`, `authenticate_xades`, `authenticate_token`, `check_auth_status`, `redeem_token` | `tools/ksef_api_service.py:90-204, 237-256, 324-398` | none | **Out of scope**: certificates, RSA/OAEP, sessions, token flows and retry loops. |
| `query_invoice_metadata`, `get_invoice_by_ksef_number` | `tools/ksef_api_service.py:400-415` | none (their error shape feeds `downloadRetryDecision`) | **Out of scope**: the HTTP calls. |
| Fields, constraint, selection additions, views, data, reports | `models/*`, `data/*`, `views/*`, `__manifest__.py` | none | **Out of scope**: schema and UI; the rewrite's storage is designed separately (see [Modern schema](modern-schema-rewrite.md)). |

### Verified versus unknown

Verified by the tests under `packages/addon-l10n-pl-edi/tests/`: the NIP
checksum and VAT splitting, the address formatting, the XML reader, the invoice
type decision, the tax-tag amount helpers and P_12 priority, the FA(3) line and
correction values, the QR hash and link, the bill importer against Odoo's
fixtures, the status mapping and reset decisions, the send and payment
decisions, the KSeF API decisions and the metadata window walk.

Unknown or not implemented:

- Full FA(3) schema validation (`fa3_schema.xsd`) and the QWeb template output.
- Any behavior needing KSeF itself: sessions, encryption, XAdES, UPO, PDF.
- ORM-side effects (messages, attachments, crons, button visibility in views).
- `stdnum` VAT normalization for countries other than PL in `splitVat`.
- Python exception semantics: places where Odoo raises, this port returns a
  documented empty value or throws a plain `Error`.

Evidence: `odoo-old/addons/l10n_pl_edi/` (models, tools, exceptions, data
template, tests and fixtures), `odoo-old/odoo/tools/business_data.py:34-73`,
`odoo-old/odoo/tools/float_utils.py:313-334`,
`odoo-old/odoo/addons/base/models/res_partner.py:1309-1341` and
`odoo-old/odoo/addons/base/data/res_country_data.xml:1216-1223`.
