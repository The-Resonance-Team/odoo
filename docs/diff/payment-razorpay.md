# Payment Razorpay

## Scope

Odoo 20 `payment_razorpay` is a Razorpay payment provider: it registers the
provider code, its credentials and OAuth flow, builds order/customer/refund
payloads, signs redirect and webhook notifications, applies the payment status
to transactions and renders the checkout form.

The rewrite lives in `packages/addon-payment-razorpay`: one root entry
point, `index.ts`, with everything else private under `lib/` (`const`,
`url`, `signature`, `currency`, `datetime`, `provider`, `request`,
`mandate`, `transaction`, `updates`, `controller`, `payment-form`).
Tests import only the root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/payment_razorpay/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure decision or payload builder is in
`addon-payment-razorpay` and unit-tested; it does not mean the ORM wiring, the
API request, the controller or the browser interaction around it is ported.
"Ported, verified" is used only where a test asserts the behavior.

## Method mapping

### `const.py`

| Odoo 20 entry | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `OAUTH_URL` | `3` | `OAUTH_URL` | **Ported, verified**: `tests/const.test.ts`, `tests/request.test.ts`. |
| `SUPPORTED_CURRENCIES` | `8-102` | `SUPPORTED_CURRENCIES` | **Ported, verified**: all 92 codes; INR/USD/EUR present, AFN absent (the provider test uses `base.AFN`), `tests/const.test.ts`. |
| `OAUTH_SUPPORTED_COUNTRY_CODES` | `104` | `OAUTH_SUPPORTED_COUNTRY_CODES` | **Ported, verified**: `tests/const.test.ts`, `tests/provider.test.ts`. |
| `DEFAULT_PAYMENT_METHOD_CODES` | `107` | `DEFAULT_PAYMENT_METHOD_CODES` | **Ported, verified**: `tests/const.test.ts`. |
| `FALLBACK_PAYMENT_METHOD_CODES` | `110` | `FALLBACK_PAYMENT_METHOD_CODES` | **Ported, verified**: `tests/const.test.ts`, `tests/transaction.test.ts`. |
| `REDIRECT_PAYMENT_METHOD_CODES` | `113` | `REDIRECT_PAYMENT_METHOD_CODES` | **Ported, verified**: `tests/const.test.ts`, `tests/transaction.test.ts` (fpx callback URL). |
| `PAYMENT_METHODS_MAPPING` | `116-120` | `PAYMENT_METHODS_MAPPING` | **Ported, verified**: `tests/const.test.ts`, and the wallet mapping in `tests/apply-updates.test.ts`. |
| `MANDATE_MAX_AMOUNT` | `123` | `MANDATE_MAX_AMOUNT` | **Ported, verified**: `tests/const.test.ts`, `tests/mandate.test.ts`. |
| `PAYMENT_STATUS_MAPPING` | `127-132` | `PAYMENT_STATUS_MAPPING`, `paymentStatusGroup` | **Ported, verified**: `tests/const.test.ts`, `tests/apply-updates.test.ts`. |
| `HANDLED_WEBHOOK_EVENTS` | `135-141` | `HANDLED_WEBHOOK_EVENTS` | **Ported, verified**: `tests/const.test.ts`, `tests/controller.test.ts`. |

### `models/payment_provider.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `code`, `razorpay_key_id`, `razorpay_key_secret`, `razorpay_webhook_secret`, OAuth credential fields, `razorpay_is_oauth_supported` | `22-56` | none | **Out of scope**: field storage and ORM compute wiring. The values are plain inputs of the ported functions. |
| `_compute_feature_support_fields` | `58-66` | `razorpayFeatureSupport` | **Ported, verified**: `full_only` manual capture, `partial` refund, tokenization, `tests/provider.test.ts`. The `filtered(...).update(...)` is out of scope. |
| `_get_supported_currencies` | `67-76` | `isSupportedCurrency` | **Ported, verified**: `tests/provider.test.ts`; the recordset filter is out of scope. |
| `_compute_razorpay_is_oauth_supported` | `77-87` | `isOauthSupported` | **Ported, verified**: `tests/provider.test.ts`; the company/country compute is out of scope. |
| `_check_razorpay_credentials_are_set_if_live` | `88-112` | `checkCredentials`, `credentialsErrorMessage` | **Ported, verified**: both Odoo provider tests (allow with credentials, prevent without), OAuth message branch, `tests/provider.test.ts`. The constraint wiring and `ValidationError` are out of scope. |
| `_get_default_payment_method_codes` | `113-121` | `getDefaultPaymentMethodCodes` | **Ported, verified**: `tests/provider.test.ts`. |
| `action_start_onboarding` | `122-156` | `onboardingPlan`, `authorizationUrl`, `OAUTH_RETURN_URL` | **Ported, verified**: supported currency URL (with Python quote_plus ordering), unsupported currency RedirectWarning and delegation, `tests/provider.test.ts`. `request.csrf_token()`, `get_base_url()` and the `ir.actions.act_url` return stay with the caller. |
| `_get_reset_values` | `157-170` | `getResetValues` | **Ported, verified**: `tests/provider.test.ts`. |
| `action_razorpay_create_webhook` | `171-204` | `webhookPayload`, `webhookSecretFromUuid` | **Ported**: the payload (url, alert e-mail, secret, events) and uuid4().hex are tested in `tests/provider.test.ts`; the API request, the provider write and the notification action are Gaps. |
| `_get_validation_amount` | `205-216` | `getValidationAmount` | **Ported, verified**: 1.0, `tests/provider.test.ts`. |
| `_razorpay_calculate_signature` | `217-242` | `calculateRedirectSignature`, `calculateWebhookSignature`, `hmacSha256Hex` | **Ported, verified**: both signatures match the Odoo test vectors (`common.py`, `test_processing_flows.py`), plus the missing-webhook-secret null, `tests/signature.test.ts`. |
| `_razorpay_refresh_access_token` | `243-266` | `refreshAccessTokenValues` | **Ported, verified**: write values and expiry, null without an access token, `tests/provider.test.ts`. The API request and the provider write are Gaps. |
| `_build_request_url` | `267-275` | `requestUrl` | **Ported, verified**: API v1/v2, OAuth proxy and delegation, `tests/request.test.ts`. |
| `_build_request_headers` | `276-288` | `accessTokenNeedsRefresh`, `authorizationHeader` | **Ported, verified**: the refresh condition and the bearer header, `tests/request.test.ts`. Performing the refresh and building the request are Gaps. |
| `_build_request_auth` | `289-298` | `requestAuth` | **Ported, verified**: basic auth, no auth on proxy or without key id, delegation, `tests/request.test.ts`. |
| `_parse_response_error` | `299-302` | `parseResponseError` | **Ported, verified**: `tests/request.test.ts`. |

### `models/payment_token.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_razorpay_get_limit_exceed_warning` | `12-50` | `limitExceedWarning`, `warningMandateMaxAmountInr` | **Ported, verified**: no amount, other provider, within cap, and the rounded message (card default cap), `tests/mandate.test.ts`. The transaction search for the primary tx and the token form are Gaps; the message is returned in English. |

### `models/payment_transaction.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_specific_processing_values` | `26-57` | `getSpecificProcessingValues` | **Ported, verified**: delegation, {} for token/offline, the Razorpay values and the fpx callback URL, `tests/transaction.test.ts`. Customer/order API creation is a Gap. |
| `_razorpay_create_customer` | `58-82` | `customerPayload` | **Ported, verified**: comma replacement, 50-code-point cut, email fallback and `fail_existing`, `tests/transaction.test.ts`. The API request and error handling are Gaps. |
| `_validate_phone_number` | `83-102` | `validatePhoneNumber`, `phoneValidationErrorMessage` | **Ported, verified**: missing phone when tokenizing, formatter failure and success, `tests/transaction.test.ts`. `_phone_format` belongs to `phone_validation` and is passed in as a function (Gap for the addon). |
| `_razorpay_create_order` | `103-120` | none | **Gap**: API request wrapper and `_set_error` side effect. `prepareOrderPayload` covers the payload. |
| `_razorpay_prepare_order_payload` | `121-163` | `prepareOrderPayload`, `toMinorCurrencyUnits`, `tokenExpireAt` | **Ported, verified**: the Odoo payload test for direct/tokenized payments, subsequent payments, manual capture, fallback methods and the tokenize preconditions, `tests/transaction.test.ts`, `tests/currency.test.ts`, `tests/datetime.test.ts`. |
| `_razorpay_get_mandate_max_amount` | `164-182` | `getMandateMaxAmount`, `mandateMaxAmountInr` | **Ported, verified**: caps, defaults and the 1.5*amount / 5*MRR minimum, `tests/mandate.test.ts`. `_get_mandate_values()` is an input (Gap). |
| `_razorpay_convert_inr_to_currency` | `183-198` | none (conversion callback) | **Gap**: searches `res.currency` for INR and calls `_convert`. The pure INR amount is an input of `getMandateMaxAmount`. |
| `_send_payment_request` | `199-254` | `referencePrefix`, `retryGuardCutoff`, `retryGuardDomain`, `retryGuardErrorMessage`, `recurringPaymentPayload` | **Ported**: the prefix, 36-hour cutoff, search domain, error message and recurring payload (including the two-part provider reference), `tests/transaction.test.ts`. The transaction search, `_set_error`, order creation, phone formatting, API request and `_record` are Gaps. |
| `_send_refund_request` | `255-275` | `refundPayload` | **Ported, verified**: the negated amount and notes reference, `tests/transaction.test.ts`. The API request and `_record` are Gaps. |
| `_send_capture_request` | `276-289` | `capturePayload` | **Ported, verified**: `tests/transaction.test.ts`. The API request and `_record` are Gaps. |
| `_send_void_request` | `290-299` | `voidErrorMessage` | **Ported, verified**: `tests/transaction.test.ts`; raising `UserError` is the caller's. |
| `_search_by_reference` | `300-340` | `searchByReferencePlan` | **Ported, verified**: payment by description (and the missing-reference warning case), refund by notes reference, refund source by payment id, Odoo's silent unknown source, `tests/updates.test.ts`. The searches are Gaps. |
| `_razorpay_create_refund_tx_from_payment_data` | `341-362` | `refundTransactionValues` | **Ported, verified**: values and the incomplete-data ValidationError, `tests/updates.test.ts`. `_create_child_transaction` is a Gap. |
| `_apply_updates` | `363-446` | `applyUpdatesPlan` | **Ported, verified**: the Odoo confirm test, confirmed reference/payment-method retention, pending/authorized/failed/unknown/missing status, tokenization, card-network and wallet mapping, wrong reference Forbidden, refunds, missing entity id and the fetch branch, `tests/apply-updates.test.ts`. The plan records `_set_*`, `_record`, searches and the API fetch as commands (Gaps). |
| `_extract_amount_data` | `447-458` | `extractAmountData` | **Ported, verified**: the Odoo redirect-data None test and the amount/currency case, `tests/apply-updates.test.ts`. |
| `_extract_token_values` | `459-487` | `extractTokenValues`, `hasTokenValues` | **Ported, verified**: the Odoo token-values test, existing token, tokenization off, no token id, card last4, UPI vpa suffix and other codes, `tests/apply-updates.test.ts`. |

### `controllers/main.py` and `controllers/onboarding.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_return_url`, `_webhook_url` | `main.py:18-19` | `RAZORPAY_RETURN_URL`; webhook path inside `webhookPayload` | **Ported, verified**: `tests/transaction.test.ts`, `tests/provider.test.ts`. |
| `razorpay_return_from_checkout` | `main.py:19-58` | `returnRedirectPlan` | **Ported, verified**: complete data verifies and records, incomplete data does nothing, `tests/controller.test.ts`. HTTP handling, the transaction search, signature verification and redirect are Gaps. |
| `razorpay_webhook` | `main.py:58-84` | `webhookPlan` | **Ported, verified**: handled payment/refund events, ignored events, entity type and `entity_type` injection, signature passthrough, `tests/controller.test.ts`. JSON/HTTP parsing, search, verification and `_record` are Gaps. |
| `OAUTH_RETURN_URL` | `onboarding.py:17` | `OAUTH_RETURN_URL` | **Ported, verified**: `tests/provider.test.ts`. |
| `razorpay_return_from_authorization` | `onboarding.py:19-83` | `oauthProviderValues`, `providerFormPath` | **Ported, verified**: the provider write values (key reset, OAuth tokens, expiry, live/published) and the form path, `tests/controller.test.ts`. Provider lookup, CSRF validation, the API request, the webhook call and redirects are Gaps. |

### `static/src/interactions/payment_form.js`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_prepareInlineForm` | `25-40` | `inlineFormFlow` | **Ported, verified**: token flow kept, otherwise direct, delegation for another provider, `tests/payment-form.test.ts`. |
| `_processDirectFlow` | `41-60` | none | **Gap**: loads the Razorpay checkout SDK, opens the modal and shows the failure dialog in the browser. |
| `_prepareRazorpayOptions` | `61-85` | `prepareRazorpayOptions`, `isFinalPaymentResponse` | **Ported, verified**: key fallback, customer/order/description, recurring flag, final-response guard and dismiss handler, `tests/payment-form.test.ts`. Browser navigation is a callback. |

### Shared Odoo helpers used by the addon

| Odoo helper | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `payment.utils.to_minor_currency_units` / `to_major_currency_units` | `addons/payment/utils.py:146-192` | `toMinorCurrencyUnits`, `toMajorCurrencyUnits` | **Ported, verified**: DOWN and HALF-UP rounding with the epsilon correction, `tests/currency.test.ts`. The currency record and `CURRENCY_MINOR_UNITS` lookup stay with the caller. |
| `odoo.tools.urls.urljoin` | `odoo/tools/urls.py:20-89` | `urlJoin` | **Ported, verified** for absolute http(s) bases: path merge, query/fragment, same-origin absolute extras and dot-segment refusal, `tests/url.test.ts`. Userinfo and path-only bases are not supported. |
| `urllib.parse.urlencode` (quote_plus) | Python standard library | `urlEncode` | **Ported, verified**: insertion order and quote_plus quoting, `tests/url.test.ts`. |
| `payment.utils.verify_signature` | `addons/payment/utils.py:248-267` | none | **Gap**: constant-time comparison and the `Forbidden` raise stay with the HTTP caller; the plans carry the received signature. |

## Gaps

- **Razorpay API and OAuth proxy requests** (`_send_api_request`, customer,
  order, recurring payment, refund, capture, webhook creation, token refresh,
  entity fetch, authorization-code exchange): network and credentials, not
  ported. The payloads and write values are ported where pure.
- **ORM wiring**: field storage, computes, constraints, `_set_pending` /
  `_set_authorized` / `_set_done` / `_set_error`, `_record`,
  `_create_child_transaction`, recordset searches and writes.
- **Controllers**: HTTP routes, JSON parsing, redirects, CSRF validation,
  QWeb rendering and response creation.
- **`_razorpay_convert_inr_to_currency`**: the INR currency search and
  `res.currency._convert`; `getMandateMaxAmount` takes the conversion as a
  function.
- **`_get_mandate_values()`**: linked-document values from the ORM; passed in.
- **`_phone_format`**: owned by `phone_validation`; passed in as a formatter.
- **Browser interaction**: loading `checkout.js`, opening the Razorpay modal,
  redirecting to `/payment/status` and reloading on dismiss. They are
  callbacks in `prepareRazorpayOptions`.
- **Randomness**: `uuid.uuid4().hex` for the webhook secret; the caller
  generates the UUID, `webhookSecretFromUuid` strips the dashes.
- **Presentation and data**: `views/`, `data/` XML records (payment method
  records, provider data, neutralize SQL), `i18n/`, assets and the manifest.
  The payment method codes this addon defines appear only through the
  constants above.

## Intentional differences

- Recordsets and ORM fields are plain input objects; Odoo `False` is `null`
  in values and payloads; record ids are numbers.
- Methods with side effects return ordered plans (`TransactionUpdate[]`,
  `SearchByReferencePlan`, `ReturnRedirectPlan`, `WebhookPlan`,
  `OnboardingPlan`) instead of mutating records.
- Messages are returned in English, the source of Odoo's translated strings;
  translation happens in the caller.
- `extractTokenValues` keeps Odoo's `{}` for "nothing", but JS `{}` is
  truthy where Python `{}` is falsy: use `hasTokenValues`.
- `tokenExpireAt` works in the runtime's local timezone, like
  `datetime.today()` plus `time.mktime`.
- The limit warning formats the rounded cap like Python's `str(float)` for
  integral values; exponent notation for very large or small caps is not
  reproduced.
- `urlJoin` requires an absolute base and compares host without userinfo.
- `applyUpdatesPlan` resolves `_get_pm_from_code` against the supplied
  provider payment method codes; several methods with the same code would be a
  recordset error in Odoo but are a single plan command here.
