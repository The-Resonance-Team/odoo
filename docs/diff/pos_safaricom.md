# POS Safaricom

## Scope

Odoo 20 `pos_safaricom` integrates Point of Sale with Safaricom M-Pesa
(`depends: ['point_of_sale']`). It adds M-Pesa Express (STK Push) and Lipa na
M-PESA (C2B QR/transaction list) payment flows, stores M-Pesa credentials on the
POS payment method, registers C2B callback URLs, handles Safaricom callbacks,
records Lipa na M-PESA transactions, and extends the POS receipt and frontend
with transaction ids.

The rewrite adds `packages/addon-pos-safaricom`: one root entry point,
`packages/addon-pos-safaricom/index.ts`, with `lib/` private. Tests import
only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-pos-safaricom` sits in tier 4. It depends on
`point_of_sale` in Odoo; `addon-point-of-sale` is not listed in
`ADDON_TIERS` in this branch, so that dependency is recorded here rather than
enforced by an addon-tier pair.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_safaricom/` unless stated otherwise).

"Ported" means the pure body is in `addon-pos-safaricom` and unit-tested; it
does not mean ORM wiring, HTTP calls, signing, views, assets or DML are ported.

## Method mapping

### `pos.payment.method` (`models/pos_payment_method.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| credential/config fields (`consumer_key`, `consumer_secret`, `business_short_code`, `safaricom_till_number`, `safaricom_paybill_number`, `passkey`, `safaricom_test_mode`, `safaricom_payment_type`, `safaricom_identifier_type`) | `18-35` | none | **Out of scope**: storage and view/security metadata. |
| `_get_terminal_provider_selection` | `37-38` | none | **Gap**: POS terminal-provider registration is ORM/frontend integration. |
| `_get_business_shortcode` | `40-42` | `getBusinessShortcode` | **Ported**: returns the first segment before `-`. Evidence: `tests/payment-method.test.ts`. |
| `_get_till_number` | `44-46` | `getTillNumberFromShortCode` | **Ported**: returns the second segment after `-` (empty when absent). Evidence: `tests/payment-method.test.ts`. |
| `create` (auto register C2B URLs) | `48-57` | none | **Out of scope**: ORM create lifecycle and external registration call. |
| `_load_pos_data_fields` | `59-63` | none | **Out of scope**: POS data-loading wiring. |
| `_get_express_stkpush_endpoint` / `_get_oauth_endpoint` / `_get_lipa_na_mpesa_register_endpoint` / `_get_qr_code_endpoint` | `65-87` | `getSafaricomEndpoints` | **Ported**: sandbox/prod URL selection. Evidence: `tests/payment-method.test.ts`. |
| `_get_bearer_token` | `89-118` | none | **Gap**: HTTP OAuth request, credentials, and UserError handling are runtime/integration. |
| `_get_password` | `120-122` | `buildSafaricomPassword` | **Ported**: base64 of `shortcode + passkey + timestamp`. Evidence: `tests/payment-method.test.ts`. |
| `_format_phone_number` | `124-131` | `formatSafaricomPhone` | **Ported**: digits only, strip leading zeros, prefix `254`. Evidence: `tests/payment-method.test.ts`. |
| `mpesa_express_send_payment_request` | `133-194` | `buildStkPushPayload`, `selectPartyB`, `isStkPushAccepted` | **Partially ported**: payload shape, party/transaction-type selection, amount truncation, phone formatting and accepted-response check. Gaps: bearer token, timestamp/signing, HTTP call, and error translation are the caller's. Evidence: `tests/payment-method.test.ts`. |
| `_notify_stk_callback` | `196-225` | `parseStkCallback` | **Partially ported**: notification payload mapping and success/metadata rules. Gaps: session lookup and `_notify` bus dispatch are the caller's. Evidence: `tests/payment-method.test.ts`. |
| `lipa_na_mpesa_register_urls` | `227-275` | `buildC2bRegisterPayload`, `selectC2bShortCode` | **Partially ported**: URL normalization to https, shortcode selection and payload/URL shape. Gaps: base URL lookup, hash signing, bearer token, HTTP call and UserError handling are the caller's. Evidence: `tests/payment-method.test.ts`. |
| `_create_payment_transaction` | `277-298` | `extractC2bTransaction`, `shouldCreateC2bTransaction` | **Partially ported**: confirmation extraction/normalization and trans_id dedupe decision. Gaps: ORM search/create, `datetime.now()` source and POS config notification are the caller's. Evidence: `tests/payment-method.test.ts`. |
| `mark_transaction_used` | `300-305` | none | **Out of scope**: ORM browse/unlink. |
| `generate_qr_code` | `307-351` | `buildQrCodePayload` | **Partially ported**: QR request body (merchant/ref/amount/trxCode/CPI/size defaults). Gaps: bearer token, HTTP call and error handling are the caller's. Evidence: `tests/payment-method.test.ts`. |

### `pos.payment` (`models/pos_payment.py`)

| Odoo 20 field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `safaricom_transaction_id` | `7` | receipt/payment mapping inputs | **Out of scope**: storage. The receipt mapping consumes the value. |

### `transaction.lipa.na.mpesa` (`models/transaction_lipa_na_mpesa.py`)

| Odoo 20 model/field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| model and fields (`trans_id`, `name`, `amount`, `number`, `received_at`) | `4-12` | `LipaNaMpesaTransactionValues`, `extractC2bTransaction` | **Partially ported**: pure value shape/extraction. Gaps: ORM model/storage and access rules are out of scope. Evidence: `tests/payment-method.test.ts`. |

### Controller (`controllers/main.py`)

| Odoo 20 route | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `/pos_safaricom/callback` | `10-35` | `parseStkCallback` (decision only) | **Gap**: HTTP route, JSON parsing, signature verification, payment-method lookup and response are runtime glue; callback parsing is ported separately. |
| `/c2b/validation/callback` | `37-52` | none | **Gap**: HTTP route/signature verification; Odoo accepts when data and decoded payload are present. |
| `/c2b/confirmation/callback` | `54-83` | `extractC2bTransaction`, `shouldCreateC2bTransaction` | **Gap**: HTTP route/signature verification and ORM side effects are runtime glue; extraction/dedupe decision is ported. |

### Receipt (`receipt/pos_order_receipt.py`, `receipt/pos_order_receipt.xml`)

| Odoo 20 method/template | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_order_receipt_generate_payment_data` | `pos_order_receipt.py:7-13` | `addSafaricomTransactionIds` | **Ported**: adds `safaricom_transaction_id` (or empty string) per payment line. Evidence: `tests/receipt.test.ts`. |
| receipt XML extension | `pos_order_receipt.xml` | none | **Out of scope**: QWeb template. |

### Frontend assets (`static/src/`)

| Odoo 20 asset | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PaymentSafaricom._validatePaymentLine` | `payment_safaricom.js` | `validateSafaricomPaymentLine` | **Ported**: missing/negative/non-integer amount decisions. Evidence: `tests/frontend.test.ts`. |
| `PaymentSafaricom` account ref / desc / QR ref selection | `payment_safaricom.js` | `resolveMpesaAccountReference`, `resolveMpesaTransactionDesc`, `buildLipaNaMpesaQrRef` | **Ported**: pure string/identifier decisions. Evidence: `tests/frontend.test.ts`. |
| `PaymentSafaricom` RPC/dialog/payment flow, `PosStore` websocket patches, `PosPayment.transId`, `MpesaTransactionPopup` | JS/XML assets | none | **Out of scope**: OWL UI, RPC, websocket, and POS runtime state. |

### Security/views/data

| Odoo 20 artifact | Source | Status |
| --- | --- | --- |
| `views/pos_payment_method_views.xml` | view | **Out of scope**: UI/view metadata. |
| `security/ir.access.csv` | access rule | **Out of scope**: ORM access control. |
| `__manifest__.py` assets/data | manifest | **Out of scope**: module wiring/assets. |

## Evidence

- Odoo source inspected: `odoo-old/addons/pos_safaricom/__manifest__.py`, models, controller, receipt, views, security, JS/XML assets, and tests (pinned ref `67611077d3ee`).
- Odoo tests inspected: `tests/test_pos_safaricom.py` covers bearer token retrieval, missing credentials, STK push request payload/response handling, QR code generation, and C2B URL registration payload signature longevity. Those cases are HTTP/ORM/signing-integrated; the rewrite covers the pure payload/decision equivalents where possible.
- Rewrite checks: `bun test` and `bun check` in `packages/addon-pos-safaricom` (recorded in the task report).

## Intentional differences

- The rewrite exposes pure functions and plain values; Odoo uses ORM records, HTTP requests, cryptographic signing, bus notifications and UI components.
- HTTP errors are not translated into `UserError`/`_t` strings; callers own transport and user-facing errors.
- Password encoding uses `btoa` when available and falls back to `Buffer` for Bun/Node runtimes; Odoo uses Python `base64.b64encode`.
- C2B `received_at` is supplied by the caller (Odoo uses `datetime.now()` inside the ORM method).

## Gaps / unknowns

- No runtime parity proof for Safaricom HTTP APIs, OAuth token handling, signed hash verification, POS bus notifications, or real POS session wiring.
- `_get_terminal_provider_selection`, ORM create hook, controller routes, and transaction unlink are intentionally unported runtime glue.
- `addon-point-of-sale` is not present in `.dependency-cruiser.cjs` addon tiers in this branch; dependency intent is documented but not tier-enforced by a pair rule.
