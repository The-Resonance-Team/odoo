# Payment ECPay

## Scope

Odoo 20 `payment_ecpay` is the ECPay (Taiwan) payment provider: a redirect
(AIO checkout) flow with CheckMacValue-signed form payloads, a return route and
a webhook that both verify the signature before recording the notification.

The rewrite adds `packages/addon-payment-ecpay`: one root entry point,
`packages/addon-payment-ecpay/index.ts`, with `lib/` private. Tests import
only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-payment-ecpay` sits in tier 7, a leaf
provider addon that may import any addon below it and that no other addon
imports. It depends on `@odoo/addon-payment` for the reference and language
primitives (`singularizeReferencePrefix`, `computeReference`,
`getLanguageCode`, `verifySignature`) that the Odoo addon uses via
`payment.utils`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/payment_ecpay/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-payment-ecpay` and unit-tested; it
does not mean the ORM wiring, views, data, controllers or DML around it are
ported. Network/HTTP handling, ORM writes, controllers and views are out of
scope or caller-supplied.

## Method mapping

### `const.py`

| Odoo 20 constant | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PAYMENT_METHODS_MAPPING` | `5-14` | `PAYMENT_METHODS_MAPPING` in `lib/const.ts` | **Ported**: the full Odoo code -> ECPay code mapping, covered by `tests/const.test.ts`. |
| `PAYMENT_METHODS_RESPONSE_MAPPING` | `17-48` | `PAYMENT_METHODS_RESPONSE_MAPPING` | **Ported**: all 25 response codes transcribed and covered by `tests/const.test.ts`. |
| `SUCCESS_CODE_MAPPING` | `53-55` | `SUCCESS_CODE_MAPPING` | **Ported**. |
| `PAYMENT_RETURN_ROUTE`, `WEBHOOK_ROUTE` | `58-59` | `PAYMENT_RETURN_ROUTE`, `WEBHOOK_ROUTE` | **Ported**. |
| `LANGUAGE_CODES_MAPPING` | `62-65` | `LANGUAGE_CODES_MAPPING` | **Ported**. |

### `payment.provider` (`models/payment_provider.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `code`, `ecpay_merchant_id`, `ecpay_hash_key`, `ecpay_hash_iv` fields | `13-16` | `ECPAY_PROVIDER_CODE` (code only) | **Gap / out of scope**: the provider code is ported as a constant; credential/storage fields are ORM persistence. |
| `_get_default_payment_method_codes` | `24-28` | `getEcpayDefaultPaymentMethodCodes` | **Ported**: returns `['card']`. Evidence: `tests/provider.test.ts`. |
| `_ecpay_get_api_url` | `30-38` | `getEcpayApiUrl` | **Ported**: production vs stage AIO checkout URL by `is_live`. Evidence: `tests/provider.test.ts`. |
| `_ecpay_calculate_signature` | `40-75` | `computeEcpayCheckMacValue`, `quotePlus` | **Ported**: case-insensitive key sort, `HashKey/HashIV` sandwich, `quote_plus(safe="-_.!*()")` then lowercase, SHA-256 hex uppercased. Evidence: `tests/signature.test.ts` asserts the exact Odoo golden signature (`FDA651...`, the `test_compute_signature_returns_correct_signature` vector). |

### `payment.transaction` (`models/payment_transaction.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_reference` | `15-40` | `computeEcpayReference` | **Ported**: always builds a singularized prefix with `separator=""`, `max_length=20` and ignores any caller-supplied prefix, then delegates to `computeReference` with `separator=""` (reusing `@odoo/addon-payment`). Evidence: `tests/transaction.test.ts` (alphanumeric, <= 20 chars, deterministic fixed-clock value, uniqueness disambiguation). |
| `_get_specific_rendering_values` | `42-97` | `buildEcpayRenderingValues`, `formatEcpayTradeDate`, `computeIgnoredPaymentMethods`, `allMappedEcpayPaymentMethodCodes` | **Ported** for the payload decision: MerchantTradeDate formatted in `Asia/Taipei` from a UTC date, `TotalAmount` truncated to int, fixed fields (`PaymentType=aio`, `ChoosePayment=ALL`, `EncryptType=1`, `TradeDesc`, `ItemName`), return/webhook URLs, `IgnorePayment` set difference, language from `LANGUAGE_CODES_MAPPING` (omitted when unmapped; ECPay defaults to zh_TW), and `CheckMacValue` over the final params. Evidence: `tests/transaction.test.ts`. |
| `_extract_reference` | `99-107` | `extractEcpayReference` | **Ported**: reads `MerchantTradeNo`. |
| `_apply_updates` | `109-140` | `planEcpayTransactionUpdate` | **Ported** as a pure state plan: sets `provider_reference` (`TradeNo`), resolves `paymentMethodCode` from `PaymentType` via the response mapping, then maps `RtnCode` to `done` or an error (missing code -> "Received data with missing return code.", non-success -> the Odoo error message with code and message). The ORM writes (`_set_done` / `_set_error`) are caller-supplied. Evidence: `tests/transaction.test.ts`. |
| `_extract_amount_data` | `142-149` | `extractEcpayAmountData` | **Ported**: amount from `TradeAmt`, currency code supplied by the caller (Odoo reads `self.currency_id.name`). |

### Controllers (`controllers/main.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `ecpay_return_from_checkout` | `16-50` | `shouldProcessReturnNotification`, `verifyEcpayNotificationSignature`, `PAYMENT_STATUS_REDIRECT` | **Ported** for the decisions: process only POST requests carrying data; verify CheckMacValue over the payload (without mutating the input); redirect target `/payment/status`. The transaction lookup, `_record` and HTTP redirect are caller-supplied. Evidence: `tests/webhook.test.ts`. |
| `ecpay_webhook` | `52-89` | `shouldProcessWebhookNotification`, `verifyEcpayNotificationSignature`, `WEBHOOK_ACK` | **Ported** for the decisions: process only when data is present and `SimulatePaid == "0"` (simulation/other values skipped), verify CheckMacValue, acknowledge with `1|OK`. The transaction lookup, `_record` and HTTP response are caller-supplied. Evidence: `tests/webhook.test.ts`. |

## Intentional differences / gaps

- **IgnorePayment order is deterministic.** Odoo builds `IgnorePayment` by joining a Python `set` difference with `#`; set iteration order is arbitrary. The port sorts the difference so the value is stable and testable while representing the same set. The semantic contract (which methods are ignored) matches Odoo.
- **Signature verification returns a boolean.** Odoo's `payment_utils.verify_signature` raises `Forbidden` on mismatch/missing values; the port follows the `@odoo/addon-payment` convention (`verifySignature` returns a boolean) and the caller raises. Same decision, different error surface.
- **URL joining is simplified.** `buildEcpayRenderingValues` joins `baseUrl` and the route with a simple slash-normalizing join, which is equivalent to `urljoin` for the absolute routes ECPay uses. Non-absolute/edge `urljoin` cases are not modeled.
- **Currency for amount extraction is caller-supplied.** Odoo reads `self.currency_id.name` from the transaction; the pure function takes `currencyCode` as input.
- **No ORM / HTTP / UI / data loading.** Transaction lookup, `_record`, `_set_done` / `_set_error`, the HTTP controllers' request/response plumbing, the redirect form view, provider data XML, payment method data XML, post_init/uninstall hooks, i18n and static assets are out of scope for this pure port.
- **No `utils.py` in the Odoo addon.** The Odoo addon has no `utils.py`; shared helpers come from `payment.utils` and are reused via `@odoo/addon-payment`.

## Evidence

- `bun check` passes in `packages/addon-payment-ecpay`.
- `bun test` passes in `packages/addon-payment-ecpay` (all tests in `tests/`).
- Odoo source inspected: `odoo-old/addons/payment_ecpay` at pinned ref `67611077d3ee`.
