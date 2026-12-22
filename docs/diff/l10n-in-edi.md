# Indian e-invoice behavior

## Scope

Odoo 20 `l10n_in_edi` is the Indian e-invoice (IRN) bridge on top of
`l10n_in`. Its Python is `models/account_move.py` (848 lines),
`models/account_move_line.py` (49), `models/res_company.py` (100),
`models/res_partner.py` (58), `models/account_move_send.py` (60),
`models/account_journal.py` (34), `models/ir_attachment.py` (23),
`models/res_config_settings.py` (51) and the cancel wizard (26). The rest is
presentation and integration: views, the PDF report, security, translations,
demo data and a neutralize SQL file.

The rewrite lives in `packages/addon-l10n-in-edi`: one root entry point,
`index.ts`, with the implementation private under `lib/` (payload, lines,
partners, validation, negative lines, errors, auth and actions). Tests import
only the root file. The package imports `@odoo/pkg-currency`
(`floatRound`, `floatCompare`, `floatIsZero`, the port of Odoo's
`float_utils`) and no other addon, so it has no addon tier in
`.dependency-cruiser.cjs`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_in_edi/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in the package and unit-tested; it does not
mean the ORM wiring, the government HTTP call or the translation around it is
ported. Inputs are plain data interfaces that mirror the Odoo fields
(`lib/types.ts`), and Odoo `False` becomes null.

## Method mapping

### `account.move` (`models/account_move.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields (`l10n_in_edi_status`, attachments, cancel reason/remarks, content, error) | `28-69` | none | **Out of scope**: ORM fields, computes and storage. Their values are inputs of the ported functions. |
| `_compute_l10n_in_edi_content` | `71-79` | `isContentComputed` | **Ported** for the predicate (country IN, company feature, sale document including receipts, sale journal); the Binary field and `json.dumps` encoding are out of scope. Evidence `tests/checks.test.ts`. |
| `_compute_l10n_in_warning` | `81-110` | `gspDeprecationWarning` | **Ported** as the warning values: only the 'tera' provider, the exact message, the admin suffix and the documentation action. Assigning it to the move is out of scope. Evidence `tests/actions.test.ts`. |
| `action_export_l10n_in_edi_content_json` | `112-117` | `exportContentAction` | **Ported** as the URL action dict. Evidence `tests/actions.test.ts`. |
| `button_request_cancel` | `119-139` | `cancelRequestPlan` | **Ported** as the four-way branch (cancel, wizard, force cancel, delegate). The ORM cancel, message post and writes are out of scope. Evidence `tests/checks.test.ts`. |
| `action_l10n_in_edi_force_cancel` | `141-142` | input `forceCancel` of `needCancelRequest` | **Ported** as the context decision. |
| `button_draft` | `144-152` | `statusAfterDraft` | **Ported**: only 'to_send' resets, the error always clears. Evidence `tests/checks.test.ts`. |
| `_post` | `154-158` | `statusAfterPost` | **Ported**: eligible moves become 'to_send'. Evidence `tests/checks.test.ts`. |
| `_l10n_in_edi_need_cancel_request` | `160-167` | `needCancelRequest` | **Ported**. Evidence `tests/checks.test.ts`. |
| `_need_cancel_request` | `169-172` | `needCancelRequest` input to `super()` | **Gap**: the `account` super decision is not modelled; the l10n_in_edi term is ported. |
| `_l10n_in_check_einvoice_eligible` | `174-189` | `isEinvoiceEligible` | **Ported**: the 14 eligible GSTR sections on product lines. Evidence `tests/checks.test.ts`. |
| `_get_l10n_in_edi_response_json` | `191-195` | none | **Out of scope**: reads an attachment. |
| `_l10n_in_lock_invoice` | `197-201` | none | **Out of scope**: database row lock and UserError. |
| `_l10n_in_edi_optional_field_validation` | `203-222` | `optionalFieldValidation` | **Ported**: email, phone and street2 warnings. Evidence `tests/partners.test.ts`. |
| `_l10n_in_edi_send_invoice` | `224-357` | `generateInvoiceJson`, `strictPartnerValidation`, `shouldRefetchIrn`, `checkDuplicateIrnMismatch`, `planSendError`, `ediAttachmentName` | **Gap**: the HTTP transaction, attachment creation, status writes and chatter. Its pure decisions are ported: the strict partner pre-check, the generated payload, the 2150 duplicate-IRN refetch and mismatch check, the error formatting/retry/no-credit flags and the four attachment names. The JWT decode of `SignedInvoice` is out of scope: `checkDuplicateIrnMismatch` takes the decoded payload. Evidence `tests/errors.test.ts`, `tests/actions.test.ts`, `tests/payload*.test.ts`. |
| `_l10n_in_edi_cancel_invoice` | `359-437` | `cancelPayload`, `cancelResponsePlan`, `ediAttachmentName` | **Gap**: the HTTP call, commits, attachments and writes. The request payload, the 9999/no-credit/error response decisions and the attachment names are ported. Evidence `tests/errors.test.ts`, `tests/actions.test.ts`. |
| `_get_l10n_in_edi_partner_details` | `439-494` | `getEdiPartnerDetails` | **Ported**: address, optional email/phone, POS, legal name/GSTIN or name, and the overseas URP/999999/96 override. Evidence `tests/partners.test.ts`, `tests/payload*.test.ts`. |
| `_get_l10n_in_edi_line_details` | `496-562` | `getLineDetails` | **Ported**: unit price from the signed balance, the full-discount/zero-quantity converted-price branch, negative price/quantity flipping, UOM split, HSN digits, GST and cess rates/amounts and the 300-code-point description. The currency conversion is an input field (`priceUnitInCompanyCurrency`). Evidence `tests/lines.test.ts`, `tests/payload*.test.ts`. |
| `_l10n_in_edi_generate_invoice_json_managing_negative_lines` | `564-627` | `manageNegativeLines` | **Ported**: grouping by HSN and rate, descending taxable amount, discount redistribution and the remaining-discount carry. The chatter message is a callback. Evidence `tests/payload-negative.test.ts`. |
| `_l10n_in_edi_generate_invoice_json` | `629-759` | `generateInvoiceJson` | **Ported** given `_l10n_in_prepare_tax_details()` output (a Gap below): document type, supply type, RegRev, IgstOnIntra, partner details, item list, ValDtls, TotInvValFc, DispDtls/ShipDtls and the export ExpDtls with its EXPWP tax-inclusive adjustment. Evidence `tests/payload.test.ts`, `tests/payload-rounding.test.ts`, `tests/payload-export*.test.ts`. |
| `_l10n_in_get_supply_type` | `761-772` | `getSupplyType` | **Ported**: EXPWP/SEZWP with IGST, EXPWOP/SEZWOP without, DEXP and B2B. Evidence `tests/payload-export*.test.ts`. |
| `_l10n_in_check_einvoice_validation` | `774-787` | `collectEinvoiceAlerts` | **Ported** for the merged company/partner/line alerts and the 16-character invoice-number alert, with Odoo messages, levels and action texts. The action recordset and views are out of scope. Evidence `tests/checks.test.ts`. |
| `_l10n_in_edi_connect_to_server` | `789-848` | `connectParams`, `shouldRetryWithNewToken`, `missingTokenErrors`, `connectionErrors` | **Gap**: the IAP HTTP client and authentication. The request parameter shapes, the 1005 retry decision and the two error responses are ported. Evidence `tests/actions.test.ts`, `tests/errors.test.ts`. |

### `account.move.line` (`models/account_move_line.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_l10n_in_is_global_discount` | `8-10` | `isGlobalDiscount` | **Ported**: no taxes and a negative subtotal. Evidence `tests/lines.test.ts`. |
| `_l10n_in_check_einvoice_validation` | `12-58` | `checkLineValidation` | **Ported**: invalid HSN, negative discount and missing GST tax per product line, global-discount lines skipped, grouped indexes per code and Odoo's messages/levels. The action recordset is out of scope. Evidence `tests/lines.test.ts`, `tests/checks.test.ts`. |
| `l10n_in` `_l10n_in_check_invalid_hsn_code` | `l10n_in/models/account_move_line.py:60-71` | `checkInvalidHsnCode` | **Ported**: missing and 4/6/8-digit HSN messages. Evidence `tests/lines.test.ts`. |

### `account.journal` (`models/account_journal.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_journal_dashboard_data_batched` | `8-12` | `journalDashboardApplies` | **Ported** as the filter decision; the count query is out of scope. Evidence `tests/actions.test.ts`. |
| `action_l10n_in_einvoice_open_pending` | `14-34` | `pendingInvoicesAction` | **Ported** as the window action with its domain and context. Evidence `tests/actions.test.ts`. |

### `account.move.send` (`models/account_move_send.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_is_in_edi_applicable` | `8-13` | `isInEdiApplicable` | **Ported**: eligible, posted and not sent. Evidence `tests/checks.test.ts`. |
| `_get_all_extra_edis` | `15-31` | none | **Out of scope**: UI labels/help of the send wizard. |
| `_get_alerts` | `33-43` | `collectEinvoiceAlerts` | **Ported** for the alerts; the moves-data filtering is caller logic. Evidence `tests/checks.test.ts`. |
| `_get_invoice_extra_attachments` | `45-47` | none | **Out of scope**: attachment recordset. |
| `_call_web_service_before_invoice_pdf_render` | `49-60` | `planSendError` | **Gap**: the web service call. The error payload fields are ported. |

### `ir.attachment` (`models/ir_attachment.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_unlink_except_l10n_in_government_document` | `9-23` | `unlinkAttachmentBlocked` | **Ported** as the guard decision and its UserError message. The `ondelete` hook is out of scope. Evidence `tests/actions.test.ts`. |

### `res.company` (`models/res_company.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields (feature, username, password, token, validity) | `9-32` | none | **Out of scope**: ORM fields and groups. |
| `_l10n_in_edi_token_is_valid` | `34-36` | `tokenIsValid` | **Ported**. Evidence `tests/auth.test.ts`. |
| `_l10n_in_edi_get_token` | `38-45` | `tokenDecision` | **Ported** as reuse/authenticate/missing. Evidence `tests/auth.test.ts`. |
| `_l10n_in_edi_authenticate` | `47-80` | `authenticateParams`, `tokenExpiryToUtc` | **Gap**: the HTTP call and token writes. The request params and the IST-to-UTC expiry conversion are ported. Evidence `tests/auth.test.ts`. |
| `_l10n_in_check_einvoice_validation` | `82-100` | `collectEinvoiceAlerts` | **Ported** for the company address alert and action text. Evidence `tests/checks.test.ts`. |

### `res.partner` (`models/res_partner.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_l10n_in_edi_strict_error_validation` | `10-34` | `strictPartnerValidation` | **Ported**: street, city, and for India state name, zip and TIN checks, display name first. Evidence `tests/partners.test.ts`. |
| `_l10n_in_check_einvoice_validation` | `36-58` | `collectEinvoiceAlerts` | **Ported** for the partner address alert and action text. Evidence `tests/checks.test.ts`. |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields | `8-22` | none | **Out of scope**: related ORM fields. |
| `l10n_in_edi_test` | `25-41` | `tokenDecision` | **Gap**: the authentication call and notification action; the token decision it relies on is ported. |
| `_l10n_in_gsp_provider_changed` | `43-51` | none | **Out of scope**: search and write of tokens. |

### Cancel wizard (`wizard/l10n_in_edi_cancel.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and `cancel_reason` selection | `7-18` | `CANCEL_REASON_LABELS` | **Ported** as the label table; the ORM fields are out of scope. Evidence `tests/actions.test.ts`. |
| `cancel_l10n_in_edi_move` | `20-26` | `cancelPayload`, `cancelWizardContext` | **Gap**: writes the values on the move and calls the government API. The payload is ported. |

### `l10n_in` and base helpers called by this addon

| Odoo 20 method or constant | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `EDI_CANCEL_REASON` | `l10n_in/models/account_invoice.py:14-19` | `CANCEL_REASON_LABELS` | **Ported**. Evidence `tests/actions.test.ts`. |
| `_l10n_in_prepare_tax_details`, `_prepare_invoice_aggregated_taxes` | `l10n_in/models/account_invoice.py:504-547` | input `EdiTaxDetails` | **Gap**: the tax aggregation engine is not ported. The e-invoice builder takes its output shape as input, so the payload behavior is ported but the engine itself is not claimed. |
| `_get_l10n_in_seller_buyer_party` | `l10n_in/models/account_invoice.py:549-557` | input `EdiSellerBuyer` | **Gap**: chooses the partners, including the warehouse address (a stock bridge override, out of scope). The port takes the resulting four partners. |
| `_l10n_in_extract_digits` | `l10n_in/models/account_invoice.py:559-563` | `extractDigits` | **Ported**. Evidence `tests/helpers.test.ts`. |
| `_l10n_in_is_service_hsn` | `l10n_in/models/account_invoice.py:570-572` | `isServiceHsn` | **Ported**. Evidence `tests/helpers.test.ts`. |
| `_l10n_in_round_value` / `json_float_round` | `l10n_in/models/account_invoice.py:574-580`; `odoo/tools/float_utils.py:369-405` | `roundValue` | **Ported** on `floatRound`; the shortest-representation re-read is `toFixed` + `parseFloat`. Evidence `tests/helpers.test.ts`. |
| `_get_l10n_in_tax_details_by_line_code` | `l10n_in/models/account_invoice.py:582-593` | `getTaxDetailsByLineCode` | **Ported**: first rate kept, amounts summed, reverse-charge flag. Evidence `tests/helpers.test.ts`. |
| `_l10n_in_edi_get_iap_buy_credits_message` | `l10n_in/models/account_invoice.py:595-602` | `iapBuyCreditsMessage` | **Ported** as HTML given the credits URL. Evidence `tests/errors.test.ts`. |
| `res.partner.check_vat_in` | `base res_partner.py:2089-2102`; `l10n_in/models/res_partner.py:14-15,240-248` | `isValidGstin`, `TEST_GST_NUMBER`, `TEST_GST_NUMBER_BVM` | **Ported**: all six GSTIN formats and the always-valid EDI test numbers. Evidence `tests/helpers.test.ts`. |
| `account.move.is_inbound` / `is_sale_document` | `account/models/account_move.py:7397-7422` | `isInboundMoveType`, `isSaleDocument` | **Ported** with the receipt variants. Evidence `tests/checks.test.ts`, `tests/payload*.test.ts`. |
| `date.strftime("%d/%m/%Y")` | `account_move.py:679-683,721-726` | `documentDateString` | **Ported** for Date objects and ISO strings; an unset date is null. Evidence `tests/helpers.test.ts`. |

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-in-edi/tests/`, transcribed
from `l10n_in_edi/tests/test_edi_json.py`: the complete taxable-invoice
payload (seller/buyer details, item lines, GST and cess amounts, ValDtls); the
credit note and price-adjustment variants; the full-discount and zero-quantity
unit-price branches; the six negative-line scenarios (negative price,
quantity, both, with discount and more than the maximum line); cash rounding;
global discount; SEZ with IGST; the overseas export with URP buyer and
ExpDtls; RCM; SEZ LUT; export LUT, export with tax and export with the
tax-inclusive EXPWP adjustment.

Unknown or not implemented:

- The `l10n_in` tax aggregation (`_l10n_in_prepare_tax_details`) that feeds
  the payload, its tag ids and reverse-charge grouping. The overseas
  reverse-charge adjustment of the tax engine has no Odoo vector here.
- The government/IAP HTTP transactions, authentication, token storage, IAP
  credits, retries and commits.
- The JWT decode of the signed invoice; only the decoded buyer/value
  comparison is ported.
- Attachments, chatter messages, mail templates, commits, the database row
  lock and the ORM `ondelete` hook.
- Views, the PDF report, security rules, translations and demo data.
- Currency conversion for the full-discount branch is the caller's
  (`priceUnitInCompanyCurrency`); the repo's own currency package could supply it.
- Odoo `re.match` on an unset invoice name raises TypeError; the port treats
  null as ''. A zip with more than 15 digits loses precision as a JavaScript
  number, where Python keeps it exactly.
- Odoo's expected payload prints JSON `false` for an unset Char; the port
  returns null.

Evidence: `odoo-old/addons/l10n_in_edi/`,
`odoo-old/addons/l10n_in/models/account_invoice.py`,
`odoo-old/addons/l10n_in/models/account_move_line.py`,
`odoo-old/addons/l10n_in/models/res_partner.py`,
`odoo-old/addons/l10n_in/tests/common.py`,
`odoo-old/addons/account/models/account_move.py` and the tests under
`packages/addon-l10n-in-edi/tests/`.
