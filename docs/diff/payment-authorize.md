# Authorize.Net payment provider (payment_authorize)

## Scope

Odoo 20 `payment_authorize` adds the Authorize.Net payment provider (`code
authorize`), extends `payment.token` and `payment.transaction`, and serves a
direct-payment controller plus a webhook. The frontend is an Accept.js
payment form. This slice adds the pure behavior in
`packages/addon-payment-authorize`: one root entry point,
`packages/addon-payment-authorize/index.ts`, with `lib/` private. Tests import
only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-payment-authorize` sits in tier 1 and
imports no addon or `pkg-*` package. Odoo's manifest depends on `payment`, but
this package only ports decisions over plain values, so no `addon-payment`
package is needed.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/payment_authorize/`). Line numbers are that
checkout's.

"Ported" means the pure decision is in `addon-payment-authorize` and
unit-tested; it does not mean the ORM wiring, SQL, indexes, access rules,
views, assets, controllers, HTTP calls or DML around it are ported.

## Method mapping

### `const.py`

| Odoo 20 constant | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `PAYMENT_REQUEST_ROUTE` | `3` | `PAYMENT_REQUEST_ROUTE` | **Ported, verified** by the constants test and the payment form plan route. |
| `WEBHOOK_ROUTE` | `4` | `WEBHOOK_ROUTE` | **Ported, verified** by the constants test and `joinWebhookUrl`. |
| `DEFAULT_PAYMENT_METHOD_CODES` | `7` | `DEFAULT_PAYMENT_METHOD_CODES` | **Ported, verified**: the set is `ach_direct_debit` and `card`. |
| `PAYMENT_METHODS_MAPPING` | `10-15` | `PAYMENT_METHODS_MAPPING`, `resolvePaymentMethodCode` | **Ported, verified**: the four mappings and the inverted lookup. |
| `TRANSACTION_STATUS_MAPPING` | `19-24` | `TRANSACTION_STATUS_MAPPING`, `transactionStatusGroup` | **Ported, verified** for every grouped status. |
| `WEBHOOK_EVENT_TYPE_MAPPING` | `27-34` | `WEBHOOK_EVENT_TYPE_MAPPING` | **Ported, verified**: the event types map to the Odoo transaction types. |
| `HANDLED_WEBHOOK_EVENTS` | `37` | `HANDLED_WEBHOOK_EVENTS` | **Ported, verified**: the six mapping keys. |

### `AuthorizeAPI` (`models/authorize_request.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `AUTH_ERROR_STATUS` | `29` | `AUTH_ERROR_STATUS` | **Ported, verified** through the error response formatting. |
| `__init__` (endpoint selection) | `31-44` | `authorizeApiUrl`, `AUTHORIZE_API_URLS` | **Ported, verified** for the live and test endpoint. |
| `_make_request` | `45-76` | `buildApiRequest`, `redactApiCall`, `extractApiError` | **Ported, verified**: credentials wrap the operation data, the logged request omits them, and an Error result yields the code, the first text and the joined transaction error texts. The HTTP post, the JSON dump and the logging are the caller's. |
| `_format_response` | `77-91` | `formatApiResponse` | **Ported, verified** for an API error and for a mapped transaction response. |
| `create_customer_profile` | `92-151` | `buildMerchantCustomerId`, `createCustomerProfileCall`, `customerProfileIds`, `getCustomerPaymentProfileCall`, `paymentProfileDetails`, `customerProfileValues` | **Ported, verified**: the `ODOO-<id>-<8 hex>` id truncated to 20, the request payloads, the first payment profile id, and the last four card/bank digits. `uuid4`, the two HTTP calls and the token write are the caller's. |
| `delete_customer_profile` | `152-165` | `deleteCustomerProfileCall` | **Ported, verified** for the request; the response goes through `formatApiResponse`. |
| `_prepare_authorization_transaction_request` | `166-202` | `buildTransactionRequestData`, `splitPartnerName` | **Ported, verified**: the XSD key order, the amount string, the order reference truncation (20/255), the email, the billTo block only without a token profile (companies keep the whole name), the field truncation (50/50/50/60/40/40/20/60) and the customer IP input. |
| `authorize` | `203-219` | `planAuthorizeTransaction` | **Ported, verified**: `authOnlyTransaction` with the `auth_only` response operation. |
| `auth_and_capture` | `220-244` | `planAuthorizeTransaction`, `applyAuthorizeResponse` | **Ported, verified**: `authCaptureTransaction`, the `auth_capture` response operation and the transaction-error reason text. |
| `_prepare_tx_data` | `245-263` | `buildTransactionData` | **Ported, verified**: a token becomes the profile block, opaque data the payment block, and anything but exactly one raises a typed error instead of the Odoo assertion. |
| `get_transaction_details` | `264-277` | `transactionDetailsCall`, `requestTransactionDetails` | **Ported, verified**: the request payload and the transport failure turned into a typed error with Odoo's message. The HTTP client is a callback. |
| `capture` | `278-302` | `planCapture` | **Ported, verified**: `priorAuthCaptureTransaction` with the amount and the reference. |
| `void` | `303-321` | `planVoid` | **Ported, verified**: `voidTransaction` with the reference. |
| `refund` | `322-362` | `planRefund`, `refundPaymentData` | **Ported, verified**: a bank account keeps routing/account/name, a card keeps the number with `XXXX` expiration, and the refund request carries the amount and reference. |
| `merchant_details` | `363-370` | `MERCHANT_DETAILS_CALL` | **Ported, verified** for the operation; the HTTP call and the response handling are `planMerchantDetailsUpdate`. |
| `test_authenticate` | `371-377` | `AUTHENTICATE_TEST_CALL` | **Ported, verified** for the operation. |

### `payment.provider` (`models/payment_provider.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `code` selection | `23-25` | `AUTHORIZE_PROVIDER_CODE` | **Ported** as the provider code constant; the selection field is storage. |
| provider fields | `26-55` | none | **Out of scope**: schema, groups and copy flags. Their values are plain inputs elsewhere (`restRequestAuth`, `inlineFormValuesJson`, `planMerchantDetailsUpdate`). |
| `_limit_available_currency_ids` | `61-69` | `checkSingleCurrency` | **Ported, verified**: more than one currency raises the Odoo message. The constraint decorator and the recordset are the caller's. |
| `_compute_feature_support_fields` | `70-80` | `featureSupportFields` | **Ported, verified**: full-only manual capture and refund, tokenization on; null for another provider. |
| `_get_default_payment_method_codes` | `81-89` | `defaultPaymentMethodCodes` | **Ported, verified** for the Authorize set and the super fallback. |
| `action_update_merchant_details` | `90-113` | `planMerchantDetailsUpdate`, `merchantDetailsValues`, `authenticationErrorMessage`, `merchantDetailsErrorMessage` | **Ported, verified**: the authentication error wins, then the merchant details error, then the matched currency names and the public client key. The API calls and the record writes are the caller's. |
| `action_authorize_create_webhook` | `114-156` | `webhookName`, `joinWebhookUrl`, `buildWebhookPayload`, `webhookIdFromResponse` | **Ported, verified**: NFKD/ASCII/word-only name padded to 3, the trusted-route URL join, the payload with the handled events and `active`, and the returned webhook id. The REST POST and the notification action are the caller's. |
| `_get_validation_amount` | `157-168` | `validationAmount` | **Ported, verified**: 0.01 for Authorize, the super amount otherwise. |
| `_authorize_get_inline_form_values` | `169-185` | `inlineFormValuesJson` | **Ported, verified** for the three values; JavaScript's JSON has no separator spaces (a semantic, not byte, match). |
| `_build_request_url` | `186-194` | `restApiBaseUrl` | **Ported, verified** for the live and test REST host. |
| `_build_request_auth` | `195-200` | `restRequestAuth` | **Ported, verified** for the login/transaction-key pair. |

### `payment.token` (`models/payment_token.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `authorize_profile` field | `10-16` | `AuthorizeTokenLike` | **Out of scope**: schema. The token fields are read as plain values (`authorizeProfile`, `providerRef`). |

### `payment.transaction` (`models/payment_transaction.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_specific_processing_values` | `19-36` | `specificProcessingValues` | **Ported, verified**: the access token is generated from the reference and the partner id; another provider returns null for the super values. The token generator is a callback. |
| `_authorize_create_transaction_request` | `37-52` | `authorizeTransactionOperation`, `planAuthorizeTransaction` | **Ported, verified** for the operation choice: manual capture or a validation authorizes only, else authorizes and captures. |
| `_send_payment_request` | `53-74` | `authorizeTransactionOperation`, `planAuthorizeTransaction`, `applyAuthorizeResponse` | **Ported, verified** for the request plan and the response; the `_record` write and the logging are the caller's. |
| `_send_refund_request` | `75-148` | `planRefundOutcome`, `planRefund`, `roundAmount` | **Ported, verified** for the status branches (voided cancels, refunded is done, authorized voids, captured refunds, anything else errors) and for the rounded refund amount. The details fetch, the record writes and the post-processing are the caller's. |
| `_send_capture_request` | `149-165` | `planCapture`, `roundAmount` | **Ported, verified** for the request and the currency rounding; the write is the caller's. |
| `_send_void_request` | `166-180` | `planVoid` | **Ported, verified** for the request; the write is the caller's. |
| `_extract_reference` | `181-190` | `extractReference` | **Ported, verified**: the webhook payload `invoiceNumber`. The non-Authorize branch calls super in Odoo and returns null here. |
| `_apply_updates` | `191-251` | `planApplyUpdates` | **Ported, verified**: provider reference, inverted payment method code, and the ordered actions for approved auth_capture/prior_auth_capture (done), auth_only (authorized, tokenize before void, void for a validation), void (done for validation/refund, canceled with done allowed otherwise), refund (done), declined (canceled with reason), held (pending) and error/unknown (error message). Numeric codes fall into the error branch exactly like Python's string comparison. The state writes are the caller's. |
| `_extract_amount_data` | `252-270` | `extractAmountData` | **Ported, verified**: an errored or missing details response skips the validation, else the authorized amount and the provider currency are returned. The API call and the exception handling are the caller's. |
| `_extract_token_values` | `271-295` | `extractTokenValues`, `customerProfileValues` | **Ported, verified**: an existing token or a failed profile yields no values, else `payment_details`, `provider_ref` and `authorize_profile`. The API call is the caller's. |

### Controllers (`controllers/main.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `authorize_payment` | `20-49` | `planPaymentRequest` | **Ported, verified** for the decision: a tampered token or an unknown transaction errors, else the API response is recorded. The access-token check, the search and the record are the caller's. |
| `authorize_webhook` | `50-90` | `shouldHandleWebhook`, `parseWebhookSignatureHeader`, `checkWebhookSignature`, `assertWebhookSignature`, `webhookPaymentData` | **Ported, verified** for the handled-event/transaction/webhook-id gate, the signature header parsing, the constant-time compare and the payload restructured as an API response. The HMAC-SHA512 primitive is the injected `WebhookSigner`; the HTTP request and the record update are the caller's. |

### Accept.js form (`static/src/interactions/payment_form.js`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `setup` | `12-15` | none | **Out of scope**: browser state. |
| `_prepareInlineForm` | `30-78` | `planInlineForm`, `acceptJsUrl` | **Ported, verified**: token flows show no form, cached values only reload the SDK, fresh values are extracted; the SDK URL depends on the provider mode. The DOM and `loadJS` are the caller's. |
| `_initiatePaymentFlow` | `79-107` | `requiresInlineValidation` | **Ported, verified** for the decision that a non-token Authorize payment validates its inputs first. `reportValidity` is DOM. |
| `_processDirectFlow` | `108-136` | `acceptDispatchData` | **Ported, verified**: the auth data plus card or bank data. `Accept.dispatchData` is the caller's. |
| `_authorizeHandleResponse` | `137-163` | `planAcceptResponse`, `formatAcceptJsErrors` | **Ported, verified**: Accept.js errors become one line per message, else the RPC payload with the opaque data and processing values. The RPC, the dialog, the redirect and the button state are the caller's. |
| `_authorizeGetInlineFormInputs` | `175-200` | `inlineFormInputNames`, `CARD_INLINE_INPUTS`, `BANK_INLINE_INPUTS` | **Ported, verified** for the card and bank input lists. The DOM lookups are the caller's. |
| `_authorizeGetPaymentDetails` | `202-225` | `acceptPaymentDetails` | **Ported, verified**: card number spaces removed; bank name capped at 22 characters. |

### Data, views and assets

| Odoo 20 file | Rewrite entry point | Status |
| --- | --- | --- |
| `data/payment_method_data.xml`, `data/payment_provider_data.xml` | `DEFAULT_PAYMENT_METHOD_CODES` for the default set | **Out of scope**: data records. The default primary method codes are exported. |
| `views/*.xml` | none | **Out of scope**: QWeb/ORM views. |
| `static/src/scss/payment_authorize.scss` | none | **Out of scope**: styling. |
| `i18n/` | none | **Out of scope**: translations. Messages are the English source text. |
| `__manifest__.py`, assets | none | **Out of scope**: module registration and asset bundles. |

## Odoo tests

| Odoo 20 test | Ported expectation |
| --- | --- |
| `test_authorize.py` `test_available_providers` | Not ported: the provider availability search belongs to `payment` and the ORM. The one-currency rule it exercises is `checkSingleCurrency`. |
| `test_authorize.py` `test_processing_values` | Ported as `specificProcessingValues`: the access token is generated from the reference and partner id. |
| `test_authorize.py` `test_validation` | Ported for the validation amount (0.01); the currency link is provider storage. |
| `test_authorize.py` `test_amount_validation_is_skipped_when_transaction_details_are_missing` | Ported: an errored details response yields null. |
| `test_authorize.py` `test_get_transaction_details_raises_on_timeout` | Ported: a rejecting HTTP callback raises the typed error. |
| `test_authorize.py` `test_amount_validation_is_skipped_when_transaction_details_request_fails` | Ported: a missing details response yields null. |
| `test_authorize.py` `test_voiding_confirmed_tx_cancels_it` | Ported: a void on a done transaction cancels with done allowed. |
| `test_authorize.py` `test_extract_token_values_maps_fields_correctly` | Ported: the profile ids and payment details map to the token fields. |
| `test_authorize.py` `test_validation_tx_is_tokenized_before_being_voided` | Ported: the action order is authorized, tokenize, void. |
| `test_payment_transaction.py` `test_search_by_reference_finds_transaction_from_webhook_data` | Ported as `extractReference`. |
| `test_processing_flows.py` `test_webhook_notification_triggers_processing` | Ported for the decision (`shouldHandleWebhook`); the HTTP request and the record call are out of scope. |
| `test_processing_flows.py` `test_webhook_notification_triggers_signature_check` | Ported for the header parsing; the HMAC is the signer seam. |
| `test_refund_flows.py` `test_refunding_voided_tx_cancels_it` | Ported as `planRefundOutcome('voided')`. |
| `test_refund_flows.py` `test_refunding_refunded_tx_creates_refund_tx` | Ported as `planRefundOutcome('refundSettledSuccessfully')`. |
| `test_refund_flows.py` `test_refunding_authorized_tx_voids_it` | Ported as `planRefundOutcome('authorizedPendingCapture')`. |
| `test_refund_flows.py` `test_refunding_captured_tx_refunds_it_and_creates_refund_tx` | Ported as `planRefundOutcome('settledSuccessfully')`. |
| `test_refund_flows.py` `test_voided_refund_tx_is_done` | Ported: a void response on a refund operation is done. |

## Verified versus unknown

**Verified** by `packages/addon-payment-authorize/tests/` (150 tests across
nine files): the constants and mappings, the API request/response helpers, the
customer profile values, the Python amount spelling and half-even rounding,
the transaction request payloads and key order, the authorize/capture/void/
refund plans, the apply-updates action plans, the refund outcome branches, the
amount and token extraction, the provider configuration decisions, the
webhook name and URL, the merchant details plan, the controller payment and
webhook decisions, and the Accept.js field and payment-data helpers. Expected
values are transcribed from the Odoo source and the named Odoo tests; no
differential run against a live Odoo is included.

**Unknown**: the HTTP client behavior (timeouts, redirects, JSON encoding and
the response content type), the HMAC-SHA512 primitive and the exact signed
request body, the `uuid4` generation, ORM compute/store/depends wiring and
record writes, the payment provider availability search, the currency
recordset ordering, access rules and groups, the data files, views, assets,
translations and the browser form interactions.

## Intentional differences

- Odoo's `False` is `null` here; Odoo's snake_case helper dict keys are
  camel-cased (`errCode`, `errMsg`), while Authorize's own wire keys and the
  `x_response_*` keys are unchanged.
- `_prepare_tx_data`'s assertion becomes `PaymentAuthorizeError`
  (`invalid-payment-data`); a webhook signature error becomes a typed error
  with the reason Odoo only logs.
- `split_partner_name` raises `IndexError` on an empty name in Odoo; the port
  returns two empty strings.
- A signature header without `=` raises `IndexError` in Odoo; the port treats
  it as no signature.
- `paymentProfileDetails` returns the empty string when Authorize omits the
  number; Odoo raises `TypeError`.
- `extractReference` returns the invoice number as a string; Odoo returns the
  raw value.
- `resolvePaymentMethodCode` returns the generic code even when no payment
  method record exists; the caller decides whether it has one.
- The webhook event list is built from the mapping's declaration order; Odoo
  sends a set in an arbitrary order.
- `inlineFormValuesJson` uses compact JSON; Odoo's `json.dumps` adds spaces.
  Consumers parse the value, so the meaning is identical.
- `formatAmount` matches Python's float spelling for ordinary amounts; above
  1e16 JavaScript's exponent threshold differs from Python's.
- `roundAmount` reproduces CPython's half-to-even rounding on the exact double
  for amounts below 1e21.

## Gaps

- **HMAC-SHA512**: the webhook signature primitive is the injected
  `WebhookSigner`; no crypto implementation ships in this package.
- **HTTP and JSON transport**: every API call is a request payload; the post,
  timeout and response decoding stay with the caller.
- **UUID generation**: `buildMerchantCustomerId` takes the uuid hex.
- **ORM models and storage**: `payment.provider`, `payment.token`,
  `payment.transaction` fields, tables, constraints, record rules and writes.
- **Controllers, views, assets, data files and translations**.
- **Access tokens**: generation and checking are `payment` behavior; the
  package takes the generated token and the validity boolean.
- **Payment availability search** and the currency recordset.
- **Tokenization, post-processing and the processing cron**.
- **Accept.js SDK and DOM**: the browser form, the SDK loading and the dialogs.

## Evidence

`odoo-old/addons/payment_authorize/const.py`,
`models/authorize_request.py`, `models/payment_provider.py`,
`models/payment_token.py`, `models/payment_transaction.py`,
`controllers/main.py`,
`static/src/interactions/payment_form.js`,
`odoo-old/addons/payment/utils.py` (name split, access token, signature
verification), `odoo-old/odoo/tools/urls.py`, the addon tests under
`odoo-old/addons/payment_authorize/tests/`, and the tests under
`packages/addon-payment-authorize/tests/`.
