# Payment Worldline

## Scope

Odoo 20 `payment_worldline` integrates the Worldline Direct API v2 as a
`payment.provider`. The Python is `models/payment_provider.py` (129 lines),
`models/payment_transaction.py` (315 lines) and `controllers/main.py`
(81 lines); `static/src/interactions/payment_form.js` (25 lines) patches the
token flow. The rest of the addon is data records, one view, translations,
images and a neutralize SQL script.

The rewrite lives in `packages/addon-payment-worldline`: one root entry point,
`index.ts`, with `lib/` private (`const.ts`, `provider.ts`, `reference.ts`,
`currency.ts`, `checkout.ts`, `payment.ts`, `notification.ts`,
`controller.ts`, `processing.ts`). Tests import only the root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/payment_worldline/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-payment-worldline` and unit-tested;
it does not mean the ORM wiring, the HTTP client, the records or the views
around it are ported.

## Method mapping

### Constants and data (`const.py`, `data/`)

| Odoo 20 name | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `DEFAULT_PAYMENT_METHOD_CODES` | `const.py:4` | `DEFAULT_PAYMENT_METHOD_CODES` | **Ported, verified**: `tests/const.test.ts`. |
| `PAYMENT_METHODS_MAPPING` | `const.py:8-34` | `PAYMENT_METHODS_MAPPING` | **Ported, verified**: ids are unique and every redirect method is mapped (`tests/const.test.ts`); the product id reaches the checkout payload (`tests/checkout.test.ts`). |
| `REDIRECT_PAYMENT_METHODS` | `const.py:37-53` | `REDIRECT_PAYMENT_METHODS` | **Ported, verified**: the redirect and card branches of the checkout payload (`tests/checkout.test.ts`), membership (`tests/const.test.ts`). |
| `PAYMENT_STATUS_MAPPING` | `const.py:57-68` | `PAYMENT_STATUS_MAPPING` | **Ported, verified**: done, cancel, declined and pending decisions (`tests/notification.test.ts`), groups disjoint (`tests/const.test.ts`). |
| `VALID_RESPONSE_CODES` | `const.py:72` | `VALID_RESPONSE_CODES` | **Ported, verified**: `tests/const.test.ts`. |
| provider `code` selection | `models/payment_provider.py:20-22` | `PROVIDER_CODE`, `PROVIDER_SELECTION` | **Ported, verified**: `tests/const.test.ts`. The ORM selection field is a Gap. |
| provider credential fields | `models/payment_provider.py:23-43` | `PROVIDER_FIELDS` | **Ported, verified**: names, order, `required_if_provider`, `copy` and the system-group secrets (`tests/const.test.ts`). The ORM fields are a Gap. |
| provider record values | `data/payment_provider_data.xml` | `PROVIDER_DEFAULTS` | **Ported, verified** for the values (`tests/const.test.ts`); the record itself is a Gap. |
| payment method records | `data/payment_method_data.xml` | none | **Gap**: `payment.method` records, sequences, tokenization flags, country/currency restrictions and images. The Worldline product ids of the primary methods are in `PAYMENT_METHODS_MAPPING`. |
| neutralize SQL | `data/neutralize.sql` | none | **Gap**: a database operation. |
| `post_init_hook` / `uninstall_hook` | `__init__.py:9-13` | none | **Gap**: `setup_provider`/`reset_payment_provider` are storage operations. |

### `payment.provider` (`models/payment_provider.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_feature_support_fields` | `47-50` | `getFeatureSupport` | **Ported, verified**: Worldline gets `support_tokenization: true`, others an empty result (`tests/provider.test.ts`). The `super()` compute is the caller's. |
| `_get_default_payment_method_codes` | `54-59` | `getDefaultPaymentMethodCodes` | **Ported, verified**: `['card']` for Worldline, empty for others (`tests/provider.test.ts`). |
| `_build_request_url` | `63-68` | `buildRequestUrl` | **Ported, verified**: `tests/provider.test.ts`. |
| `_worldline_get_api_url` | `70-78` | `getApiUrl` | **Ported, verified**: live and preprod hosts (`tests/provider.test.ts`). |
| `_build_request_headers` | `80-96` | `buildRequestHeaders` | **Ported, verified**: POST content type and idempotency header, GET empty content type, and the key still signed on a GET (`tests/provider.test.ts`). The clock is caller input (`Date`); `wsgiref` date formatting is `formatDateRfc1123`. |
| `_worldline_calculate_signature` | `98-123` | `calculateSignature` | **Ported, verified**: the signing order with and without the idempotency line, checked against independently computed HMAC values (`tests/provider.test.ts`). |
| `_parse_response_error` | `125-129` | `parseResponseError` | **Ported, verified**: messages joined with a comma, missing message empty (`tests/provider.test.ts`). |

### `payment.transaction` (`models/payment_transaction.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_reference` | `19-42` | `computeReference`, `singularizeReferencePrefix` | **Ported, verified** for the decision: at most 30 code points is kept, a longer Worldline reference is recomputed from `WL-<datetime>` (`tests/reference.test.ts`). The uniqueness search and the sequence suffix are a Gap; the result is the prefix to hand back to the base computation. |
| `_get_specific_processing_values` | `44-66` | `getSpecificProcessingValues` | **Ported, verified**: the token/error/3-D Secure condition returns the draft/redirect write and `force_flow`; every other case returns nulls (`tests/processing.test.ts`). The write itself is the caller's. |
| `_get_specific_rendering_values` | `68-81` | none | **Gap**: the hosted checkout API call and `{"api_url": redirectUrl}` response extraction. The payload it sends is ported below. |
| `_worldline_create_checkout_session` | `83-145` | `buildCheckoutSessionPayload`, `buildReturnUrl` | **Ported, verified**: return URL joining and encoding, card and redirect inputs, product ids, card-page filters, amount in minor units and partner fields (`tests/checkout.test.ts`). The API call is a Gap. |
| `_send_payment_request` | `147-178` | `buildPaymentRequestPayload`, `generateIdempotencyKey` | **Ported, verified** for the payload and the `payment_request_token` idempotency key (`tests/payment.test.ts`). The request and `_record` are Gaps. |
| `_extract_reference` | `180-189` | `extractReference` | **Ported, verified**: plain and `paymentResult`-wrapped data, empty when missing (`tests/notification.test.ts`). |
| `_apply_updates` | `191-269` | `applyPaymentUpdates` | **Ported, verified**: provider reference, product id mapping, token flag, every state branch and the exact messages, against the Odoo test payment data (`tests/notification.test.ts`). The record writes (`_set_error`, `_set_pending`, `_set_done`, `_set_canceled`, `payment_method_id`) are returned as a decision; applying them is a Gap. |
| `_extract_amount_data` | `271-285` | `extractAmountData` | **Ported, verified**: minor to major units, currency code, zero default (`tests/notification.test.ts`). The currency record is caller input (decimal places). |
| `_worldline_extract_payment_method_data` | `287-294` | `extractPaymentMethodData` | **Ported, verified**: card output first, redirect fallback, empty object (`tests/notification.test.ts`). |
| `_extract_token_values` | `296-315` | `extractTokenValues` | **Ported, verified**: token and last four card digits, none without a token (`tests/notification.test.ts`). Creating the token is a Gap. |

### Controllers and client interaction (`controllers/main.py`, `payment_form.js`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_return_url` | `21` | `RETURN_URL` | **Ported, verified**: `tests/const.test.ts` and the return URL builder (`tests/checkout.test.ts`). |
| `_webhook_url` | `22` | `WEBHOOK_URL` | **Ported, verified**: `tests/const.test.ts`. |
| `worldline_return_from_checkout` provider guard | `33-37` | `isValidWorldlineProvider` | **Ported, verified**: an existing Worldline provider passes, a missing or other provider is forbidden (`tests/controller.test.ts`). |
| `createdPaymentOutput` extraction | `47` | `extractCreatedPaymentOutput` | **Ported, verified**: `tests/controller.test.ts`. |
| `worldline_return_from_checkout` flow | `39-56` | none | **Gap**: `_send_api_request`, transaction search, `_record` and the redirect response. |
| `worldline_webhook` signature | `73-79` | `computeWebhookSignature` | **Ported, verified**: base64 HMAC-SHA256 of the raw body, checked against an independently computed value (`tests/controller.test.ts`). |
| `verify_signature` call | `79` | `verifySignature` | **Ported, verified**: match, mismatch, missing, empty and different lengths (`tests/controller.test.ts`). |
| `worldline_webhook` flow | `67-81` | none | **Gap**: JSON body reading, transaction search, `_record` and the JSON response. |
| `_processTokenFlow` | `payment_form.js:17-23` | `shouldForceRedirectFlow` | **Ported, verified**: Worldline with `force_flow: 'redirect'` forces redirect, all other values keep the token flow (`tests/processing.test.ts`). Deleting the key and dispatching stay with the caller. |

### Supporting helpers (`addons/payment`)

The `payment` addon is not ported yet, so this package carries the pure
helpers `payment_worldline` calls; they can move to `@odoo/addon-payment`
later without changing behavior.

| Odoo 20 function | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `wsgiref.handlers.format_date_time` | Python stdlib, used at `payment_provider.py:88` | `formatDateRfc1123` | **Ported, verified**: `tests/provider.test.ts`. |
| `singularize_reference_prefix` | `payment/utils.py:116-143` | `singularizeReferencePrefix` | **Ported, verified**: default prefix, max length stripping and the too-small assertion (`tests/reference.test.ts`). |
| `to_major_currency_units` | `payment/utils.py:146-166` | `toMajorCurrencyUnits` | **Ported, verified**: `tests/currency.test.ts`. |
| `to_minor_currency_units` | `payment/utils.py:168-187` | `toMinorCurrencyUnits` | **Ported, verified**: scaling and DOWN rounding (`tests/currency.test.ts`). |
| `split_partner_name` | `payment/utils.py:231-246` | `splitPartnerName` | **Ported, verified**: `tests/currency.test.ts`. |
| `verify_signature` | `payment/utils.py:248-267` | `verifySignature` | **Ported, verified**: `tests/controller.test.ts`. |
| `generate_idempotency_key` | `payment/utils.py:288-309` | `generateIdempotencyKey` | **Ported, verified**: sha1 hex, checked against independently computed values (`tests/payment.test.ts`). |
| `CURRENCY_MINOR_UNITS` | `payment/const.py:262-539` | none | **Gap**: the ISO 4217 minor-unit table. Callers pass the currency's decimal places instead. |
| `format_partner_address` | `payment/utils.py:218-228` | none | **Out of scope**: the caller passes `partner_address` (street and street2 already formatted). |

## Gaps

1. **ORM models and records.** The `payment.provider` and
   `payment.transaction` extensions, the `payment.method` data records, the
   provider data record and the `post_init_hook`/`uninstall_hook` are
   storage-backed and not ported. `PROVIDER_FIELDS`, `PROVIDER_DEFAULTS` and
   `PROVIDER_SELECTION` describe the data as plain values.
2. **HTTP.** `_send_api_request` (request building, response and error
   handling), the controller routes, the JSON request/response objects and the
   redirect are not ported. `buildRequestUrl`, `buildRequestHeaders` and
   `parseResponseError` cover the pure request pieces.
3. **Transaction record side effects.** `_record`, `_set_error`,
   `_set_pending`, `_set_done`, `_set_canceled`,
   `_search_by_reference`, the base `_compute_reference` uniqueness search
   and sequence suffix, and creating or linking the token are returned as
   decisions or left to the caller.
4. **Currency table.** `CURRENCY_MINOR_UNITS` is not shipped; the caller
   passes decimal places.
5. **Views, assets and translations.** `views/payment_provider_views.xml`,
   the `payment_form.js` patch registration, `i18n/` and the icons are not
   ported.

## Unknown

- No differential run against Odoo. Expected values come from the source, the
  Odoo test data and independently computed HMAC/sha1 values.
- Python's exact %-formatting of a missing error code is emulated as
  `None`; no Odoo test exercises it.
- `float_round` DOWN is reimplemented with the ULP epsilon correction; it is
  verified on representative values only.

## Intentional differences

- Recordsets and ORM fields are plain input objects; Odoo `False` is `null`
  or the empty string as the API needs, record ids are numbers.
- Messages are returned in English, the source of Odoo's translated strings.
- `buildReturnUrl` joins a trusted base URL and the constant route; the
  dot-segment and absolute-URL validation of `odoo.tools.urls.urljoin` is not
  ported because neither input is user data.
- The payment helpers live in this package until `@odoo/addon-payment` exists.
