# Taiwan ECPay e-invoicing (l10n_tw_edi_ecpay)

`packages/addon-l10n-tw-edi-ecpay` ports the pure, DB-free behavior of
Odoo 20's ECPay e-invoice connector. Its public entry point is
`packages/addon-l10n-tw-edi-ecpay/index.ts`; every implementation file in
`lib/` stays private. Functions take plain values: no recordset, ORM,
database, HTTP session or access rule is involved. Odoo's `False` values are
kept as `false` in the payloads so the JSON document is the same.

Status is per method, not general parity. **Ported** means the rewrite decides
what the Odoo method decides; **Gap** means a known difference; **Out of
scope** means the ORM, HTTP, storage or UI part is not ported.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `account.move` ECPay fields | `account_move.py:20-167` | - | **Out of scope**: storage. The selection values live in the input types. |
| `_compute_need_cancel_request` | `account_move.py:170-173` | - | **Out of scope**: only calls `super()`; the base compute belongs to addon-account. |
| `_compute_show_reset_to_draft_button` | `account_move.py:175-182` | `computeShowResetToDraft` | **Ported**; the base value is an input. |
| `_need_cancel_request` | `account_move.py:184-186` | `computeNeedCancelRequest` | **Ported**. |
| `button_request_cancel` | `account_move.py:188-202` | `cancelRequestAction` | **Ported** the action dict and its condition; the `super()` fallback is null. |
| `button_draft` | `account_move.py:204-220` | `draftResetPlan` | **Ported** the filter, the reset values and the unlink decision; the write, unlink and `super()` are out of scope. |
| `_compute_is_print` | `account_move.py:222-226` | `computeIsPrint` | **Ported**; `undefined` means Odoo leaves the stored value. |
| `_compute_love_code` | `account_move.py:228-232` | `computeLoveCode` | **Ported**; same no-change convention. |
| `_compute_carrier_info` | `account_move.py:234-240` | `computeCarrierInfo` | **Ported**; same no-change convention. |
| `_compute_l10n_tw_edi_invoice_type` | `account_move.py:242-249` | `invoiceTypeFromTaxTypes` | **Ported**. |
| `_compute_l10n_tw_edi_is_zero_tax_rate` | `account_move.py:251-255` | `isZeroTaxRateFor` | **Ported**. |
| `_compute_l10n_tw_edi_is_b2b` | `account_move.py:257-262` | `computeIsB2b` | **Ported**; the commercial partner's flag is an input. |
| `_get_mail_thread_data_attachments` | `account_move.py:264-267` | - | **Out of scope**: attachment recordset union. |
| `_l10n_tw_edi_check_tax_type_on_invoice_lines` | `account_move.py:269-333` | `checkTaxTypeOnInvoiceLines` | **Ported** every check and message; the product-line filter is the caller's. |
| `_l10n_tw_edi_determine_tax_types` | `account_move.py:335-369` | `determineTaxTypes` | **Ported**. |
| `_l10n_tw_edi_convert_currency_to_twd` | `account_move.py:371-379` | `convertToTwd` | **Ported** the TWD shortcut; the conversion is the caller's. The method has no caller in this addon. |
| `_reformat_phone_number` | `account_move.py:381-411` | `reformatPhoneNumber` | **Ported**. |
| `_l10n_tw_edi_check_before_generate_invoice_json` | `account_move.py:413-459` | `checkBeforeGenerateInvoiceJson` | **Ported** every condition, message and the chatter-versus-raise delivery; the raise and `message_post` are out of scope. |
| `_l10n_tw_edi_prepare_item_list` | `account_move.py:461-580` | `prepareItemList`, `allowanceBaseLineRate` | **Ported** every branch, rounding, amount adjustment, exchange difference, `Items`/`Details` choice and `TaxAmount`/`ItemTax` rule. Tax details are inputs (addon-account/pkg-tax); the item-sequence write is the caller's. |
| `_l10n_tw_edi_generate_invoice_json` | `account_move.py:582-627` | `generateInvoiceJson` | **Ported** the document; the pre-flight check and the related-number write are the caller's (`relateNumber` is an input). |
| `_l10n_tw_edi_check_before_generate_issue_allowance_json` | `account_move.py:629-643` | `checkBeforeGenerateIssueAllowanceJson` | **Ported** the three guards and messages, first failure only, as Odoo raises. |
| `_l10n_tw_edi_generate_issue_allowance_json` | `account_move.py:645-675` | `generateIssueAllowanceJson` | **Ported** the document, return URL composition and notification fields; the check and portal token are the caller's. |
| `_l10n_tw_edi_send_create_buyer` | `account_move.py:677-698` | `generateCreateBuyerJson`, `buyerCreationResult` | **Ported** the document and the 1/6160052 continuation decision; the HTTP call is out of scope. |
| `_l10n_tw_edi_send` | `account.move.py:700-730` | `issueInvoiceResult` | **Ported** the response mapping, written values and message. The lock, the API call and the ORM write are out of scope. |
| `_l10n_tw_edi_update_ecpay_invoice_info` | `account_move.py:732-760` | `queryInvoiceInfoGuard`, `generateQueryInvoiceInfoJson`, `invoiceInfoResult` | **Ported** the related-number guard, the lookup body and the valid/invalid state. The lock, API call and write are out of scope. |
| `_l10n_tw_edi_run_invoice_invalid` | `account_move.py:762-800` | `invalidateGuard`, `generateInvalidInvoiceJson`, `invalidateResult` | **Ported** the guards, body and failure message; the lock, API call, info refresh and chatter log are out of scope. |
| `_l10n_tw_edi_issue_allowance` | `account_move.py:802-839` | `allowanceEndpoint`, `allowanceResult` | **Ported** the endpoint choice, refund values and states; the lock, API call, write and message are out of scope. |
| `_l10n_tw_edi_print_invoice` | `account_move.py:841-856` | `printInvoiceGuard` | **Ported** the guard and the action dict. |
| `account.move.line.l10n_tw_edi_ecpay_item_sequence` | `account_move_line.py:4-7` | `EcpayItemLine.itemSequence` | **Out of scope** storage; the sequence is an input/output of the item list. |
| `_is_tw_edi_applicable` | `account_move_send.py:12-18` | `isTwEdiApplicable` | **Ported**. |
| `_is_tw_edi_issue_allowance_applicable` | `account_move_send.py:21-28` | `isTwEdiIssueAllowanceApplicable` | **Ported**. |
| `_get_all_extra_edis` | `account_move_send.py:31-38` | `extraEdiDefinitions` | **Ported** the two definitions and labels; the `super()` merge is out of scope. |
| `_l10n_tw_edi_generate_ecpay_json` | `account_move_send.py:46-71` | `needEcpayFile`, `ecpayAttachmentName`, `ecpayAttachment` | **Ported** the need decision, file names and attachment values; the `ir.attachment` creation and `invoice_data` mutation are out of scope. |
| `_hook_invoice_document_before_pdf_report_render` | `account_move_send.py:74-78` | - | **Out of scope**: the send-and-print hook. |
| `_call_web_service_before_invoice_pdf_render` | `account_move_send.py:80-112` | `ecpayJsonSource`, `ecpayWebServiceErrorTitle` | **Ported** the JSON source preference and error titles; the API calls, commits and error dict are out of scope. |
| `_call_web_service_after_invoice_pdf_render` | `account_move_send.py:114-129` | `shouldRefreshEcpayInfo`, `ECPAY_INFO_ERROR_TITLE` | **Ported** the refresh decision and title; the API call, write and commit are out of scope. |
| `_link_invoice_documents` | `account_move_send.py:131-144` | - | **Out of scope**: attachment creation and record invalidation. |
| `account.tax` ECPay selections | `account_tax.py:8-38` | `EcpayTaxType`, `EcpayTaxLike` | **Out of scope** storage; the codes are kept as types. |
| `_compute_l10n_tw_edi_tax_type` | `account_tax.py:40-46` | `computeEcpayTaxType` | **Ported**. |
| `_onchange_l10n_tw_edi_tax_type` | `account_tax.py:48-52` | `specialTaxTypeOnchange` | **Ported**. |
| `_check_special_tax_type_constrains` | `account_tax.py:54-60` | `checkTaxTypeConstraint` | **Ported** the first message; the `UserError` is the caller's. |
| `res.company` ECPay fields | `res_company.py:9-12` | - | **Out of scope**: storage. |
| `_is_ecpay_enabled` | `res_company.py:14-17` | `isEcpayEnabled` | **Ported**; `sudo()` and the recordset are the caller's. |
| `res.config.settings` ECPay fields | `res_config_settings.py:8-12` | - | **Out of scope**: settings storage. |
| `res.partner.invoice_edi_format` | `res_partner.py:9` | - | **Out of scope**: selection registration. |
| `_compute_is_company` | `res_partner.py:11-18` | `partnerIsCompanyForTw` | **Ported** the TW branch; `undefined` means the caller runs the base compute. |
| Reversal wizard ECPay fields | `wizard/account_move_reversal.py:9-18` | - | **Out of scope**: storage. |
| `_compute_from_moves` | `wizard/account_move_reversal.py:20-25` | `computeFromMoves` | **Ported**; the `super()` compute is the caller's. |
| `_prepare_default_reversal` | `wizard/account_move_reversal.py:27-36` | `prepareDefaultReversalValues` | **Ported**. |
| `reverse_moves` | `wizard/account_move_reversal.py:38-44` | `planModifyInvalidation` | **Ported** the modify filter and reason assignment; the invalidation call and `super()` are out of scope. |
| Cancel wizard `button_request_cancel` | `wizard/l10n_tw_edi_invoice_cancel.py:22-29` | `checkCancelReason` | **Ported** the blank-reason guard; the invalidate call and `button_cancel` are out of scope. |
| Print wizard `button_print` | `wizard/l10n_tw_edi_invoice_print.py:37-56` | `generatePrintInvoiceJson` | **Ported** the request body; the API call, `UserError` and URL action are out of scope. |
| `agreed_invoice_allowance` | `controllers/main.py:12-19` | `agreementState` | **Ported** the state decision; the access check, 404, ORM write and HTTP response are out of scope. |
| `transfer_time` | `utils.py:21-24` | `transferTime` | **Ported**. |
| `convert_utc_time_to_tw_time` | `utils.py:27-34` | `convertUtcTimeToTwTime` | **Ported**; Odoo's `localized` is folded in by taking a `Date` instant. |
| `encrypt` / `decrypt` | `utils.py:37-48` | - | **Out of scope**: the AES-CBC envelope of the HTTP client. |
| `call_ecpay_api` | `utils.py:51-106` | `ecpayApiUrl` | **Out of scope**: HTTP client, AES payload, response decoding and error mapping. `ecpayApiUrl` ports the URL selection at `:60-65`. |
| `uninstall_hook` | `__init__.py:7-8` | - | **Out of scope**: ORM cleanup of removed EDI formats. |
| Views, security, i18n, data | `views/`, `security/`, `i18n/`, `data/` | - | **Out of scope**. |

## Known gaps and differences

- `prepareItemList` takes the tax details as input (`raw_total_excluded`,
  `raw_total_included`, the rounded first tax amount). Odoo computes them with
  `_prepare_product_base_line_for_taxes_computation` and
  `_add_tax_details_in_base_line`, which belong to addon-account and pkg-tax.
  The per-tax-record rounding Odoo does for B2B inside the loop
  (`_round_base_lines_tax_details`, :532-535) is the caller's too.
- The B2B allowance needs the original invoice number and date; Odoo would
  crash on a missing value (`convert_utc_time_to_tw_time(False)`), the
  rewrite throws a named Error.
- String slicing: Odoo's `[:100]` and `[:6]` count code points, JavaScript's
  `slice` counts UTF-16 code units. Chinese text is unaffected; an astral
  character (emoji) can be cut differently.
- Digit tests: Odoo uses Python's `str.isdigit()` and Unicode `\d`; the
  rewrite uses ASCII `\d`. A non-ASCII digit would differ.
- `checkTaxTypeOnInvoiceLines` reads `next(iter(set))` for the special
  type-3 value. A Python set has no insertion order; the rewrite's Set keeps
  the first tax's value. The two only differ when an error was already added.
- The attachment `raw` is compact `JSON.stringify`; Odoo uses Python
  `json.dumps` with its default separators. The parsed document is the same.
- API responses with a missing `RtnMsg`/status raise in Odoo; the rewrite
  returns no error lines and treats a missing invalid status as invalid rather
  than raising.
- `issueInvoiceResult` keeps the written datetime as a `Date`; Odoo writes the
  "YYYY-MM-DD HH:MM:SS" string into a Datetime field. `transferTime` still
  returns Odoo's exact string.
- `computeIsPrint` keeps Odoo's comparison of the selection string with the
  integers `[1, 2]`, which never matches a stored `"1"`.
- Intl provides the Asia/Taipei offset; Odoo uses `zoneinfo`. Both read the
  IANA database, so historical DST dates agree.

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-tw-edi-ecpay/tests/`:

- `test_01`: the phone `+886 123 456 789` becomes `0123456789`, the customer
  fields and `SalesAmount` 1050, and the `InvoiceRemark` of a move reference.
- `test_08`: the exact `Items` list of a product line and a negative
  down payment.
- `test_08b`: the B2B `TaxAmount` equals the sum of the per-line taxes and
  the `ItemTax` values.
- `test_14`: 2026-01-05 18:00 UTC is the Taipei date 2026-01-06; also
  `transferTime("2025-01-06 23:00:00") = "2025-01-06 15:00:00"`, the frozen
  time of `test_02`.

Unknown or not claimed:

- Anything requiring a live ECPay endpoint: real response shapes beyond the
  mocked ones, the AES envelope, and ECPay's validation of the documents.
- The tax-details computation and the item-sequence write, which the caller
  owns.
- Multi-record iteration: every function decides one move, one tax or one
  line at a time and the caller loops.
- The sale/allowance/print flows end to end (posting, locks, attachments,
  commits), which the Odoo tests exercise through the ORM.

## Registration

The package is a Bun workspace member (`packages/*`) and has no
`.dependency-cruiser.cjs` tier: it imports no other addon package. It
declares no runtime dependency.

## Evidence

- `packages/addon-l10n-tw-edi-ecpay/tests/`: 10 files, 126 tests, 304
  expects.
- `bun check` in the package: no type errors in 27 files.
- `bun fmt --check .` and `bun lint .` in the package: clean.
- `depcruise packages/addon-l10n-tw-edi-ecpay`: no dependency violations.

Odoo source: `odoo-old/addons/l10n_tw_edi_ecpay/` at commit `67611077d3ee`.
