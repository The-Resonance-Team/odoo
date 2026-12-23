# Egypt E-Receipts Point of Sale localization behavior

`packages/addon-l10n-eg-edi-pos` ports the pure part of Odoo 20's
`l10n_eg_edi_pos` addon (Odoo 20 @ 67611077d3ee). The public entry point is
`packages/addon-l10n-eg-edi-pos/index.ts`; the implementation stays private
under `lib/`. The functions take plain values (ids, amounts, tax descriptors,
partner and branch data, ETA responses) and return the payload value, the
error list or the write plan a patched method would apply. Recordsets, ORM
fields, HTTP requests, attachments, writes, the QWeb receipt, the Point of
Sale frontend and the i18n files are not ported, so no database or UI behavior
is claimed.

`point_of_sale` itself is not ported in this repository, and the parent
`addon-l10n-eg-edi-eta` package is not present on this branch. Its helpers are
therefore inputs or small local ports instead of imports:
`compute_eta_uuid(payload)` is the `receiptUuid` input of
`planEtaSendStart`; `account.tax.compute_all` tax amounts are the
`taxAmount` input of each `EtaLineTax`; `account.move._l10n_eg_edi_round`
is `ediRound`, which delegates to `@odoo/pkg-currency` `roundCurrency`
(Odoo `float_round` HALF-UP); `company._get_invoicing_threshold()`,
`partner._check_l10n_eg_missing_address_data()`,
`partner._get_additional_identifier('EG_NIN')` and
`currency._convert()` are plain inputs.

The only dependency is `@odoo/pkg-currency`, used for that rounding in
`ediRound`. No addon package is imported, so the package declares no addon
tier.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's behavior; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `pos.config` ETA fields | `models/pos_config.py:12-19` | none | **Out of scope**: ORM fields, storage and groups. |
| `pos.config._load_pos_data_read` | `models/pos_config.py:21-25` | `posConfigReadExtras` | **Ported, verified** for an EG company with a loaded record, a non-EG company and no record. The POS data transport is out of scope. |
| `pos.config._l10n_eg_edi_pos_get_token` | `models/pos_config.py:27-39` | `isEtaTokenUsable` | **Ported, verified** for a token 61 s from expiry (reused), exactly 60 s, 59 s, expired, and a missing token or expiry (all re-authenticate). Odoo uses naive local `datetime.now()`; the caller passes a `Date`. |
| `pos.config._l10n_eg_edi_pos_build_auth_request` | `models/pos_config.py:41-63` | `buildEtaAuthRequest` | **Ported, verified** for the exact body/header values and for unset credentials staying unset. |
| `pos.config._l10n_eg_edi_pos_authenticate` | `models/pos_config.py:65-94` | `planEtaAuthResponse` | **Ported, verified** for a valid response, a numeric-string and a boolean `expires_in`, a float `expires_in`, an ETA `error` entry, a missing `access_token`, a missing or invalid `expires_in` and an empty error string. The HTTP call and the write of the token/expiry are out of scope. |
| `pos.config._l10n_eg_edi_pos_check_credentials` | `models/pos_config.py:96-109` | `checkEtaCredentials` | **Ported, verified** for all missing, one missing and a complete set, in field order. |
| `pos.order` ETA fields | `models/pos_order.py:15-38` | none | **Out of scope**: ORM fields, attachment storage and tracking. |
| `pos.order.action_pos_order_paid` | `models/pos_order.py:40-56` | `planPosOrderPaid` | **Ported, verified** for an EG sale to a company buyer (blocked, no send), a refund to a company buyer (not blocked), an already sent/sent-test order (no resend), a rejected order (resend), a non-EG order and a disabled config. Payment and `super()` are out of scope. |
| `pos.order._l10n_eg_edi_pos_state_for` | `models/pos_order.py:58-61` | `stateForPreprod` | **Ported, verified** for sent/error/rejected with and without pre-production, `to_send` and an already suffixed state. |
| `pos.order._l10n_eg_edi_pos_send` | `models/pos_order.py:63-109` | `planEtaSendStart`, `planEtaResponse`, `buildEtaEnvelope` | **Ported in parts, verified**: validation errors and an auth error short-circuit to the error state; the uuid goes into the header only on submit; the response branches are `planEtaResponse`; the request/response pair is `buildEtaEnvelope`. Writes, the attachment, the chatter post and the HTTP client are out of scope, and `compute_eta_uuid` is the parent addon's function (input). |
| `pos.order._l10n_eg_edi_pos_build_receipt_request` | `models/pos_order.py:111-122` | `buildEtaReceiptSubmission` | **Ported, verified** for the receipts array, the placeholder signatures and the bearer header. Odoo's `json.dumps` byte serialization is left to the transport. |
| `pos.order._l10n_eg_edi_pos_post_submission` | `models/pos_order.py:124-134` | none | **Out of scope**: ETA HTTP client. |
| `pos.order.action_l10n_eg_edi_pos_resend` | `models/pos_order.py:136-149` | `etaResendNotification` | **Ported, verified** for an error (exact sticky danger notification) and no error (nothing). |
| `pos.order.download_l10n_eg_edi_pos_json_doc_file` | `models/pos_order.py:151-163` | `etaJsonDownloadAction` | **Ported, verified** for the exact `urlencode` URL and for the user error when no document was recorded. |
| `pos.order._l10n_eg_edi_pos_get_json_attachment_name` | `models/pos_order.py:165-166` | `etaJsonAttachmentName` | **Ported, verified** for a name without slashes and one with several. |
| `pos.order._l10n_eg_edi_pos_build_receipt` | `models/pos_order.py:168-201` | `buildEtaReceipt` | **Ported, verified** for the assembled sale receipt (totals, tax totals, payment code) and a refund (receipt type `r`, `referenceUUID`, original buyer). Key order is pinned. |
| `pos.order._l10n_eg_edi_pos_build_header` | `models/pos_order.py:203-229` | `buildEtaReceiptHeader`, `formatEtaDateTime` | **Ported, verified** for the same-currency zero rate, a foreign currency at 0.5 and 2.5, a zero total, the chain `previousUUID`, `referenceOldUUID`, a refund `referenceUUID` (set and unset) and the key order. The currency conversion itself is an input. |
| `pos.order._l10n_eg_edi_pos_get_buyer_type` | `models/pos_order.py:231-234` | `etaBuyerType` | **Ported, verified** for EG, an unset country and foreign countries. |
| `pos.order._l10n_eg_edi_pos_build_buyer` | `models/pos_order.py:236-249` | `buildEtaBuyer` | **Ported, verified** for no partner, a domestic person below/at/above the threshold, a foreign buyer, unset id/name and a refund carrying the original block. The refund recursion is an input. |
| `pos.order._l10n_eg_edi_pos_build_item_data` | `models/pos_order.py:251-320` | `buildEtaItemData` | **Ported, verified** for a 10% discount, discount 0 and 100, several taxes with a fixed rate 0, unrounded tax-total accumulation, a negative line on a sale (global discount with rate), a zero-net global discount, a negative line on a refund (stays an item), `full_product_name` fallback and unset codes. Tax amounts are an input from the tax engine. |
| `pos.order._l10n_eg_edi_pos_get_payment_method` | `models/pos_order.py:322-326` | `etaPaymentMethodCode` | **Ported, verified** for the first code, no payment, an unset first code and several codes. |
| `pos.order._l10n_eg_edi_pos_get_signatures` | `models/pos_order.py:328-329` | `etaReceiptSignatures` | **Ported, verified** for the exact value and a fresh list per call. |
| `pos.order._l10n_eg_edi_pos_get_qr_url` | `models/pos_order.py:331-343` | `etaReceiptQrUrl` | **Ported, verified** for the production and preprod domains, the exact URL, an empty seller RIN, Python float repr of the amount (`100.0`, `1e-05`, `1e+16`) and no uuid (empty string). |
| `pos.order._l10n_eg_edi_pos_postprocess_response` | `models/pos_order.py:345-388` | `planEtaResponse` | **Ported, verified** for a warning blocking level (`to_send`, uuid cleared), an error level (`error[_test]`, uuid cleared), a matching rejection (uuid kept, no chain advance), a rejection for another uuid (falls through), an acceptance (`sent[_test]`, submission id, QR, chain advance) and an unknown shape. Writes are a plan, not ORM writes. |
| `pos.order._l10n_eg_edi_pos_flatten_error` | `models/pos_order.py:390-399` | `flattenEtaError` | **Ported, verified** for strings, nested dict/list, empty values, numbers, booleans and NaN. Integral JSON numbers are spelled as integers because JavaScript loses the int/float distinction. |
| `pos.order._l10n_eg_edi_pos_check_data` | `models/pos_order.py:401-432` | `checkEtaReceiptData` | **Ported, verified** for every branch and the message order: journal config, unsent original, refund partner mismatch, negative line, threshold (domestic person without National ID, missing partner, foreign buyer, refund skip), branch/customer VAT collision, branch address, UoM code and tax code per line. |
| `pos.payment.method.l10n_eg_edi_pos_payment_code` | `models/pos_payment_method.py:8-22` | `ETA_PAYMENT_CODES`, `ETA_DEFAULT_PAYMENT_CODE` | **Ported, verified** for the nine codes in order and the Cash default. |
| `res.config.settings` ETA fields | `models/res_config_settings.py:7-13` | none | **Out of scope**: related ORM fields with `readonly=False`, no decision of their own. |
| `pos.order.receipt.order_receipt_generate_data` | `receipt/pos_order_receipt.py:7-11` | `receiptQrValue` | **Ported, verified** for an EG company with a QR, a non-EG company and no QR. The QR image generation and QWeb receipt are out of scope. |
| `InvoiceButton.click` | `static/src/overrides/models/invoice_button.js:7-21` | `invoiceButtonBlocked` | **Ported, verified** for unsent states, an unset state, sent/sent-test and a disabled config. The dialog is out of scope. |
| `FeedbackScreen.setup` | `static/src/overrides/screens/feedback_screen.js:8-34` | none | **Out of scope**: shows the error dialog; the error text itself is `flattenEtaError`. |
| `TicketScreen.showEtaStatus`, `etaStatus` | `static/src/overrides/screens/ticket_screen.js:6-28` | `showEtaStatus`, `etaStatusLabel` | **Ported, verified** for the flag and all seven labels plus unknown/unset states. |
| `PosStore.setPartnerToCurrentOrder` | `static/src/overrides/services/pos_store.js:7-16` | `partnerSelectionBlocked` | **Ported, verified** for a company partner with ETA on, a non-company, an unset partner and ETA off. The dialog is out of scope. |
| `OrderPaymentValidation.isOrderValid` | `static/src/overrides/utils/order_payment_validation.js:7-37` | `thresholdPartnerBlocked` | **Ported, verified** for a complete partner, a missing partner/name/VAT, below the threshold, exactly the threshold, an unset threshold (0), a non-EG company, ETA off and an invalid base result. The `toLocaleString()` dialog text is a UI concern. |
| `GeneratePrinterData.generateReceiptData` | `static/src/overrides/app/utils/generate_printer_data.js:6-17` | `receiptQrValue` | **Ported, verified** like the Python receipt extension. `generateQRCodeDataUrl` is out of scope. |

## Out of scope

- ORM field definitions, storage, compute/related wiring, groups, access
  rights and the Prisma schema/sidecars of the two Python models and the
  payment method (the `l10n_eg_edi_pos` tables already exist in
  `pkg-db`).
- Views (`views/pos_order_views.xml`, `views/pos_payment_method_views.xml`,
  `views/res_config_settings_views.xml`), the receipt template
  (`receipt/pos_order_receipt.xml`), assets and i18n.
- The Point of Sale frontend, its dialogs and the QR image/data-URL
  generation.
- The ETA HTTP client (`ETAClient`), token requests, receipt submission and
  the preproduction/production switch beyond the URL values.
- Every ORM write, `message_post`, attachment creation/search and recordset
  invalidation; the plans describe them instead.
- The parent addon behavior this addon calls: `compute_eta_uuid`,
  `account.tax.compute_all`, `_l10n_eg_edi_round` (delegated to
  `@odoo/pkg-currency`), `_get_invoicing_threshold`,
  `_check_l10n_eg_missing_address_data`, `_get_additional_identifier` and
  `currency._convert`.

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-eg-edi-pos/tests/`: all rows
marked "verified" above.

Unknown:

- Exact ETA response shapes beyond the tested branches; the port follows the
  Odoo code, not a live ETA server.
- Rounding of amounts outside the tested Odoo `float_round` cases; the port
  deliberately delegates to `@odoo/pkg-currency`.
- Int/float spelling in flattened errors and ETA payload numbers: JavaScript
  has one number type, so an integral JSON number prints as an integer in
  `flattenEtaError` while the parent serializer prints it as a float.
- Multi-record iteration: Odoo loops over recordsets, while each function
  decides one order.
- Whether a future Point of Sale port preserves the patch order between this
  addon and other localizations.

Evidence: `odoo-old/addons/l10n_eg_edi_pos/__manifest__.py`,
`models/pos_config.py`, `models/pos_order.py`,
`models/pos_payment_method.py`, `models/res_config_settings.py`,
`receipt/pos_order_receipt.py`, `receipt/pos_order_receipt.xml`,
`static/src/overrides/**`, `tests/common.py`,
`tests/test_action_pos_order_paid.py`, `tests/test_check_data.py`,
`tests/test_envelope.py`, `tests/test_payload_builders.py`,
`tests/test_send_flow.py`, `tests/test_token_cache.py`, and
`odoo-old/addons/l10n_eg_edi_eta/{lib/eta_client.py,models/account_move.py,models/res_company.py,models/res_partner.py,tools/eta_serialize.py}`.
