# Vietnam SInvoice E-invoicing (l10n_vn_edi_viettel)

`packages/addon-l10n-vn-edi-viettel` ports the pure, DB-free behavior of
Odoo 20's Viettel SInvoice connector. Its public entry point is
`packages/addon-l10n-vn-edi-viettel/index.ts`; every implementation file in
`lib/` stays private. Functions take plain values: no recordset, ORM, database,
HTTP session or access rule is involved. The JSON payload keeps Odoo's
`False` values as `false` so the document sent to SInvoice is identical.

Status is per method, not general parity. **Ported** means the rewrite decides
what the Odoo method decides; **Gap** means a known difference; **Out of
scope** means the ORM, HTTP, storage or UI part is not ported.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| Service constants | `sinvoice_service.py:13-16` | `SINVOICE_API_URL`, `SINVOICE_AUTH_URL`, `SINVOICE_TIMEOUT`, `SINVOICE_MAX_FILE_SIZE` | **Ported**. |
| `SInvoiceService.__init__`/`__enter__`/`__exit__` | `sinvoice_service.py:22-38` | - | **Out of scope**: the HTTP session lifecycle. |
| `get_access_token` | `sinvoice_service.py:41-59` | `authTokenRequest`, `sinvoiceContactError`; the token decision lives in `isAccessTokenValid`/`parseTokenResponse` | **Ported** request shape and error mapping; the POST itself is out of scope. |
| `_send_request` | `sinvoice_service.py:61-81` | `sinvoiceContactError` and the request builders | **Ported** URL composition, params and error mapping; the transport is out of scope. |
| `create_invoice` | `sinvoice_service.py:87-99` | `createInvoiceRequest`, `invoiceResult` | **Ported** request and result extraction; HTTP out of scope. |
| `lookup_invoice` | `sinvoice_service.py:101-114` | `lookupInvoiceRequest` | **Ported** request; HTTP out of scope. |
| `cancel_invoice` | `sinvoice_service.py:116-135` | `cancelInvoiceRequest` | **Ported** request; HTTP out of scope. Odoo passes `None` params, which `requests` drops from the query string; the builder keeps them as `null`. |
| `update_payment_status` | `sinvoice_service.py:137-152` | `updatePaymentStatusRequest` | **Ported** request. |
| `cancel_payment_status` | `sinvoice_service.py:154-168` | `cancelPaymentStatusRequest` | **Ported** request. |
| `get_invoice_file` | `sinvoice_service.py:170-213` | `getInvoiceFileRequest`, `shouldRetryInvoiceFile`, `invoiceFileRetryDelayMs` | **Partly ported**: request, retry decision and delay; the sleep and HTTP are out of scope. |
| `get_all_invoice_templates` | `sinvoice_service.py:215-233` | `getAllInvoiceTemplatesRequest`, `invoiceTemplates` | **Ported**. |
| `get_custom_fields` | `sinvoice_service.py:235-254` | `getCustomFieldsRequest`, `customFieldsError`, `customFields` | **Ported**. |
| `extract_xml_from_zip` | `sinvoice_service.py:256-303` | `extractXmlFromZip` | **Ported**, verified with the Odoo test vectors. See the gap note below. |
| `format_date` | `sinvoice_service.py:305-311` | `formatDate` | **Ported**. Odoo's naive datetime is read as UTC by the deployment; the rewrite takes an instant. |
| `format_phone_number` | `sinvoice_service.py:313-317` | `formatPhoneNumber` | **Ported**. |
| `account.move` SInvoice fields | `account_move.py:18-137` | `INVOICE_STATES` (selection values) | **Out of scope**: storage. |
| `_compute_show_reset_to_draft_button` | `account_move.py:139-143` | `showResetToDraft` | **Ported**. |
| `_compute_l10n_vn_edi_invoice_state` | `account_move.py:145-156` | `computeInvoiceState` | **Ported**. |
| `_compute_l10n_vn_edi_invoice_symbol` | `account_move.py:158-165` | `defaultInvoiceSymbol` | **Ported**. |
| `_get_fields_to_detach` | `account_move.py:167-171` | `fieldsToDetach` | **Ported**. |
| `_l10n_vn_edi_fetch_invoice_xml_file_data` | `account_move.py:173-200` | `xmlFileFromZipResponse` (with `extractXmlFromZip`) | **Ported** decisions and decoding; the token, HTTP and attachment creation are out of scope. |
| `_l10n_vn_edi_fetch_invoice_pdf_file_data` | `account_move.py:202-229` | `pdfFileFromResponse` | **Ported** decoding; HTTP and attachment creation out of scope. |
| `_l10n_vn_edi_fetch_invoice_files` | `account_move.py:231-282` | `fetchFilesGuard`, `planFetchedAttachments` | **Ported** the guard, the attachment plan and the error report; `ir.attachment` creation, invalidation and the chatter post are out of scope. |
| `action_l10n_vn_edi_update_payment_status` | `account_move.py:284-334` | `sinvoicePaymentStatus`, `planPaymentStatusSync` | **Ported** the status mapping and the update/cancel/none decision; the lock, API calls, `UserError` raising and state write are out of scope. |
| `_post` | `account_move.py:336-352` | `postedInvoiceState` | **Ported** the ready-to-send tag decision. |
| `_l10n_vn_edi_check_invoice_configuration` | `account_move.py:354-383` | `checkInvoiceConfiguration` | **Ported**. Both phone checks are unreachable in Odoo too, because `format_phone_number` only leaves digits; they are kept. |
| `_l10n_vn_edi_send_invoice` | `account_move.py:385-427` | `planInvoiceCreation`, `sentInvoiceValues` | **Ported** the lookup/create decision and the written values; the lock, API and ORM write are out of scope. |
| `_l10n_vn_edi_generate_invoice_json` | `account_move.py:429-442` | `generateInvoiceJson` | **Ported**; the issue-date write and uuid generation stay in the caller, which passes both in. |
| `_l10n_vn_edi_add_general_invoice_information` | `account_move.py:444-493` | `generalInvoiceInfo` | **Ported**, including the exchange-rate formatting and the adjustment/replacement block. |
| `_l10n_vn_edi_add_buyer_information` | `account_move.py:495-519` | `buyerInformation` | **Ported**; the address line is formatted by the caller (addon-base owns `_display_address`). |
| `_l10n_vn_edi_add_seller_information` | `account_move.py:521-550` | `sellerInformation` | **Ported**; same address note. |
| `_l10n_vn_edi_add_payment_information` | `account_move.py:552-560` | `paymentInformation` | **Ported**. |
| `_l10n_vn_edi_add_item_information` | `account_move.py:562-617` | `itemInformation` | **Ported**; the line recordset is passed as plain values (amounts, first tax amount, currency rounding, discount/downpayment flags). |
| `_l10n_vn_edi_add_tax_breakdowns` | `account_move.py:619-639` | `taxBreakdowns` | **Ported** the mapping; `_prepare_invoice_aggregated_taxes` grouping stays in addon-account and the groups are passed in. |
| `l10n_vn_edi_fetch_files_with_tax_code` | `account_move.py:641-664` | `taxCodeFetchError`, `codeOfTaxError` | **Ported** the two guards; the lookup and file fetch are out of scope. |
| `_l10n_vn_edi_is_sent` | `account_move.py:667-671` | `isInvoiceSent` | **Ported**. |
| `_get_mail_thread_data_attachments` | `account_move.py:673-677` | - | **Out of scope**: attachment recordset union. |
| `_is_vn_edi_applicable` | `account_move_send.py:12-13` | `isVnEdiApplicable` | **Ported**. |
| `_get_all_extra_edis` | `account_move_send.py:15-20` | `extraEdiDefinition` | **Ported** the definition; the `super()` merge is out of scope. |
| `_get_invoice_extra_attachments` | `account_move_send.py:26-34` | - | **Out of scope**: attachment recordsets. |
| `_get_placeholder_mail_attachments_data` | `account_move_send.py:36-57` | `placeholderSinvoiceAttachments` | **Ported**. |
| `_generate_sinvoice_file_date` | `account_move_send.py:59-82` | `needsSinvoiceFile`, `sinvoiceFileDecision`, `sinvoiceJsonFileName` | **Ported** the need/generate/error decision; the `ir.attachment` dict and its creation are out of scope. |
| `_hook_invoice_document_before_pdf_report_render` | `account_move_send.py:84-87` | - | **Out of scope**: the send-and-print hook. |
| `_call_web_service_before_invoice_pdf_render` | `account_move_send.py:89-118` | `planSinvoiceSend` | **Ported** the send/regenerate/error decision; the API call, commit and error dict are out of scope. |
| `_call_web_service_after_invoice_pdf_render` | `account_move_send.py:120-144` | `shouldCreateJsonAttachment`, `shouldFetchSinvoiceFiles` | **Ported** the decisions; attachment creation, fetch and commit are out of scope. |
| `res.company` SInvoice fields | `res_company.py:12-34` | - | **Out of scope**: storage. |
| `_l10n_vn_edi_get_credentials_company` | `res_company.py:36-47` | `credentialsCompany` | **Ported**. |
| `_l10n_vn_edi_get_access_token` | `res_company.py:49-75` | `isAccessTokenValid`, `parseTokenResponse` | **Ported** the reuse decision and response handling; the API call and company write are out of scope. |
| `res.config.settings` fields and `action_fetch_symbols` | `res_config_settings.py:9-31` | - | **Out of scope**: settings UI and its action. |
| `res.partner.invoice_edi_format` selection | `res_partner.py:9-11` | - | **Out of scope**: selection registration. |
| `sinvoice.symbol` fields and SQL constraint | `sinvoice.py:31-55` | - | **Out of scope**: storage. |
| `_constrains_changes` | `sinvoice.py:58-79` | `symbolChangeError` | **Ported** the decision and message; the search and `UserError` are out of scope. |
| `_compute_display_name` | `sinvoice.py:81-85` | `symbolDisplayName` | **Ported**. |
| `_l10n_vn_edi_lookup_symbols` | `sinvoice.py:87-93` | - | **Out of scope**: access token plus API call. |
| `action_fetch_symbols` | `sinvoice.py:95-142` | `planSymbolSync` | **Ported** the create/archive plan and the exact `UserError` message; the ORM writes and the reload action are out of scope. |
| `account.journal` default symbol field | `account_journal.py:9-14` | - | **Out of scope**: storage. |
| Reversal wizard fields | `wizard/account_move_reversal.py:11-25` | `ADJUSTMENT_TYPES` | **Out of scope** storage; the selection values are kept as data. |
| `_prepare_default_reversal` | `wizard/account_move_reversal.py:27-38` | `prepareDefaultReversalValues` | **Ported**. |
| `_modify_default_reverse_values` | `wizard/account_move_reversal.py:40-51` | `prepareModifyValues` | **Ported**. |
| `reverse_moves` | `wizard/account_move_reversal.py:53-78` | `requiresTaxApproval`, `taxApprovalError`, `reversalInvoiceState` | **Ported** the approval guard and state tagging; the API call and ORM writes are out of scope. |
| Views, security, i18n, data | `views/`, `security/`, `i18n/`, `data/` | - | **Out of scope**. |

## Known gaps and differences

- `extract_xml_from_zip`: the stable Odoo messages and the size limit are
  identical. The generic failure keeps Odoo's `Failed to extract XML from
  SInvoice ZIP: ` prefix but carries the rewrite reader's reason instead of
  Python's exception text.
- `sinvoiceContactError`: Odoo interpolates `data` with Python `str`; the
  rewrite uses `String(data)`. Scalar values match, container values do not.
- `parseTokenResponse`: Odoo raises `KeyError` when `expires_in` is missing;
  the rewrite reports the parse error instead.
- `formatDate`: Odoo calls `datetime.timestamp()` on a naive datetime, which
  depends on the process timezone (UTC in Odoo deployments); the rewrite takes
  a `Date` instant.
- `shortenText` inside `itemInformation` counts UTF-16 code units where
  Python counts code points. Vietnamese text is unaffected.
- The exchange rate in `generalInvoiceInfo` is skipped when a non-VND company
  currency needs a conversion rate the caller did not pass; Odoo always has
  one from `res.currency._get_conversion_rate`.
- `generalInvoiceInfo` takes the transaction uuid and issue date as inputs:
  Odoo generates the uuid and writes `Datetime.now()` on the invoice while
  composing.

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-vn-edi-viettel/tests/`:
the full JSON documents of `test_json_data_generation` and
`test_json_data_generation_no_product`; the adjustment and replacement
blocks, foreign-currency rates, note, discount and rounding vectors of
`test_edi.py`; the ZIP extraction vectors (`test_unzip_single_zip_response`,
`test_unzip_double_zip_response`, `test_unzip_no_xml_in_zip`,
`test_non_zip_sinvoice_file_is_an_error`); the symbol sync scenarios of
`test_sinvoice.py`; and the token expiry vector of `test_access_token`.

Unknown or not claimed:

- Anything requiring a live SInvoice endpoint: authentication, the real
  response shapes beyond the mocked ones, retry timing and invoice approval.
- The SInvoice server's validation of the JSON document.
- Multi-record iteration: the pure functions decide one invoice or one
  company at a time and the caller loops.

Evidence: `odoo-old/addons/l10n_vn_edi_viettel/models/`,
`odoo-old/addons/l10n_vn_edi_viettel/wizard/`,
`odoo-old/addons/l10n_vn_edi_viettel/tests/` at commit `67611077d3ee`, and the
tests under `packages/addon-l10n-vn-edi-viettel/tests/`.
