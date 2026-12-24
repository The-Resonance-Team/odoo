# PayPal

## Scope

Odoo 20 `payment_paypal` is a `payment` provider addon: PayPal models, routes,
webhook handlers, OAuth onboarding, a payment-form JavaScript patch and the
payment-method data records. The Python is four model files, two controllers
and `utils.py`; the JavaScript is the PayPal SDK form/buttons integration.

The rewrite lives in `packages/addon-payment-paypal`: one root entry point,
`index.ts`, with the implementation split privately in `lib/` (`const`,
`fields`, `urls`, `text`, `float`, `address`, `data`, `provider`, `api`,
`transaction`, `line-items`, `payment-source`, `order`, `controller`,
`onboarding`, `token`, `frontend`). Tests import only the root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/payment_paypal/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-payment-paypal`; it does not mean
the ORM wiring, the HTTP transport or the browser integration around it is
ported. Recordsets and ORM fields are plain input values, Odoo `False` is
`null`, and record ids are numbers. PayPal payloads, Odoo field-value
dictionaries and Odoo RPC contracts keep Odoo's own key spelling; helper
objects designed for this package use camelCase.

## Method mapping

### `const.py`

| Odoo 20 member | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `SENSITIVE_KEYS` | `4-5` | `SENSITIVE_KEYS` | **Ported, verified**: the set contains `client_secret` (`tests/const.test.ts`). The update of the global payment set is caller-side. |
| Route constants | `7-12` | `PAYMENT_COMPLETE_ORDER_ROUTE`, `PAYMENT_RETURN_ROUTE`, `PAYMENT_CANCEL_ROUTE`, `WEBHOOK_ROUTE`, `OAUTH_INIT_ROUTE`, `OAUTH_FINALIZE_ROUTE` | **Ported, verified** for `WEBHOOK_ROUTE` (`tests/const.test.ts`); the other five are the same data, exported but not individually asserted. |
| `SUPPORTED_CURRENCIES` | `18-43` | `SUPPORTED_CURRENCIES` | **Ported, verified**: 24 unique codes, USD/EUR present, CNY absent (`tests/const.test.ts`). |
| `DEFAULT_PAYMENT_METHOD_CODES` | `46` | `DEFAULT_PAYMENT_METHOD_CODES` | **Ported, verified** (`tests/const.test.ts`). |
| `PAYMENT_STATUS_MAPPING` | `51-62` | `PAYMENT_STATUS_MAPPING` | **Ported, verified** (`tests/const.test.ts`, `tests/transaction.test.ts`). |
| `CHECKOUT_WEBHOOK_EVENTS`, `CAPTURE_WEBHOOK_EVENTS`, `VAULT_WEBHOOK_EVENTS`, `MERCHANT_WEBHOOK_EVENTS` | `65-73` | same names | **Ported, verified** (`tests/const.test.ts`, `tests/controller.test.ts`). |
| `VAULTING_CAPABILITY` | `76` | `VAULTING_CAPABILITY` | **Ported, verified** (`tests/provider-api.test.ts`). |
| OAuth partner/client identifiers | `79-86` | `OAUTH_ODOO_PARTNER_ID`, `OAUTH_ODOO_CLIENT_ID`, `OAUTH_ODOO_TEST_PARTNER_ID`, `OAUTH_ODOO_TEST_CLIENT_ID` | **Ported, verified**: partner ids exact, both client ids distinct and prefixed (`tests/const.test.ts`). |

### `utils.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `format_partner_address` | `9-32` | `formatPartnerAddress` | **Ported, verified**: email-only without a country, non-empty members only, empty recordset `{}` (`tests/utils.test.ts`). |
| `format_shipping_address` | `34-63` | `formatShippingAddress` | **Ported, verified**: no order/invoice, complete address, sale-order precedence, zip/state required by country (`tests/utils.test.ts`). |
| `format_vault_payment_source` | `65-81` | `formatVaultPaymentSource` | **Ported, verified** (`tests/utils.test.ts`, `tests/controller.test.ts`). |
| `normalize_payment_data` | `83-119` | `normalizePaymentData` | **Ported, verified**: order creation, capture data, missing captures, vault event, empty purchase units (`tests/utils.test.ts`). The warning log is caller-side. |

### `payment.provider` (`models/payment_provider.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `code` selection and the eleven provider fields | `19-55` | `PAYPAL_PROVIDER_CODE`, `PAYPAL_PROVIDER_SELECTION_LABEL`, `PAYPAL_PROVIDER_FIELDS`, `PAYPAL_ACCESS_TOKEN_EXPIRY_DEFAULT` | **Ported, verified** as data (`tests/const.test.ts`); field storage and defaults stay with the caller's ORM. |
| `_get_supported_currencies` | `57-64` | `filterSupportedCurrencies` | **Ported, verified** (`tests/provider-api.test.ts`). |
| `_compute_feature_support_fields` | `66-72` | `getFeatureSupportFields` | **Ported, verified** (`tests/provider-api.test.ts`). |
| `_check_paypal_credentials_are_set_if_published` | `74-93` | `getCredentialsError` | **Ported, verified**: only a published PayPal provider with a missing credential errors (`tests/provider-api.test.ts`). Raising `ValidationError` is caller-side. |
| `_get_default_payment_method_codes` | `95-102` | `getDefaultPaymentMethodCodes` | **Ported, verified** (`tests/provider-api.test.ts`). |
| `action_start_onboarding` | `104-115` | `getOnboardingAction` | **Ported, verified**: the client action dict; `null` means super() (`tests/provider-api.test.ts`). |
| `action_reset_credentials` | `117-128` | `getResetCredentialsAction` | **Ported, verified** (`tests/provider-api.test.ts`). |
| `_get_reset_values` | `130-147` | `getResetValues` | **Ported, verified**: all eleven keys and values (`tests/provider-api.test.ts`). |
| `action_paypal_update_onboarding_status` | `149-158` | none (loop over providers) | **Gap**: ORM loop and write. Its value builder is `getOnboardingStatusValues`, below. |
| `action_paypal_create_webhook` | `160-182` | `getWebhookEvents`, `buildWebhookPayload` | **Ported, verified** for the payload (`tests/provider-api.test.ts`); the POST and the webhook-id write are caller-side. |
| `_paypal_update_onboarding_status` | `184-217` | `getOnboardingStatusError`, `getMerchantIntegrationEndpoint`, `hasVaultingCapability`, `getOnboardingStatusValues` | **Ported, verified** for the guard, endpoint and written values (`tests/provider-api.test.ts`); the API call and write are caller-side. |
| `_paypal_get_inline_form_values` | `219-242` | `getInlineFormValues` | **Ported, verified**: exact JSON string and key order (`tests/provider-api.test.ts`). |
| `_build_request_url` | `244-248` | `getApiUrl` | **Ported** for the URL choice (the concatenation is trivial); `getApiUrl` is verified, the super() delegation is caller-side. |
| `_paypal_get_api_url` | `250-262` | `getApiUrl` | **Ported, verified**: both hosts (`tests/provider-api.test.ts`). |
| `_paypal_get_oauth_partner_id` | `264-267` | `getOauthPartnerId` | **Ported, verified** (`tests/provider-api.test.ts`). |
| `_paypal_get_oauth_client_id` | `269-272` | `getOauthClientId` | **Ported, verified** (`tests/provider-api.test.ts`). |
| `_build_request_headers` | `274-310` | `buildRequestHeaders` | **Ported, verified**: content type, bearer precedence, refresh exemption, idempotency header (`tests/provider-api.test.ts`). Fetching the access token is caller-side; a missing needed token throws instead. |
| `_paypal_fetch_access_token` | `312-337` | `isAccessTokenExpired`, `getAccessTokenValues` | **Ported, verified**: the five-minute early expiry and the stored values (`tests/provider-api.test.ts`); the request and write are caller-side. |
| `_parse_response_error` | `339-349` | `parseResponseError` | **Ported, verified** (`tests/provider-api.test.ts`). |
| `_build_request_auth` | `351-365` | `buildRequestAuth` | **Ported, verified**: null for super(), refresh credentials, onboarding shared id (`tests/provider-api.test.ts`). |

### `payment.token` (`models/payment_token.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_build_display_name` padding decision | `11-20` | `getDisplayNamePadding` | **Ported, verified**: PayPal wallet tokens are never padded, card and other providers keep the caller value (`tests/token.test.ts`). |

### `payment.transaction` (`models/payment_transaction.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `paypal_setup_token_ref`, `paypal_type` fields | `20-25` | `PAYPAL_TRANSACTION_FIELDS` | **Ported, verified** as data (`tests/const.test.ts`); storage is out of scope. |
| `_get_specific_processing_values` | `27-57` | `getSpecificProcessingValuesMode` | **Ported, verified** for the branch (default/order/card validation, `tests/transaction.test.ts`); API calls, `provider_reference` and `_set_error` are caller-side. |
| `_get_specific_rendering_values` | `59-100` | `getSpecificRenderingValuesMode`, `selectPayerActionUrl`, `getRenderingValues` | **Ported, verified**: branch, approve/payer-action link and URL parameters (`tests/transaction.test.ts`). |
| `_paypal_create_setup_token` | `102-149` | `prepareSetupTokenPayload` | **Ported, verified**: card and wallet bodies (`tests/order.test.ts`); the request is caller-side. |
| `_get_paypal_3ds_policy` | `151-155` | `getPaypal3dsPolicy` | **Ported, verified** (`tests/transaction.test.ts`). |
| `_send_payment_request` | `157-163` | `normalizePaymentData` (`hasCaptureData`) | **Gap**: the method is ORM orchestration. Its pure normalization is ported and verified in `tests/utils.test.ts`. |
| `_paypal_create_order` | `165-181` | none | **Gap**: an API request plus an idempotency key; no pure decision beyond the payload (ported below). |
| `_paypal_prepare_order_payload` | `183-203` | `prepareOrderPayload` | **Ported, verified**: public-user and shipping cases (`tests/order.test.ts`). |
| `_paypal_prepare_purchase_units_payload` | `205-224` | `preparePurchaseUnitsPayload` | **Ported, verified** (`tests/order.test.ts`). |
| `_paypal_prepare_line_items_payload` | `226-282` | `prepareLineItemsPayload` | **Ported, verified**: the five Odoo cases and the optional member limits (`tests/line-items.test.ts`). |
| `_paypal_prepare_payment_source_payload` | `284-336` | `preparePaymentSourcePayload` | **Ported, verified**: wallet, token online/offline, tokenization, card variants (`tests/payment-source.test.ts`). |
| `_paypal_prepare_card_payment_source_payload` | `338-372` | `prepareCardPaymentSourcePayload` | **Ported, verified** (`tests/payment-source.test.ts`). |
| `_paypal_prepare_apm_order_payload` | `374-405` | `prepareApmOrderPayload` | **Ported, verified**: locale and country fallbacks (`tests/payment-source.test.ts`). |
| `_paypal_build_return_urls` | `407-416` | `buildReturnUrls` | **Ported, verified** (`tests/payment-source.test.ts`). |
| `_extract_reference` | `418-422` | `extractReference` | **Ported, verified** (`tests/transaction.test.ts`). |
| `_apply_updates` | `424-474` | `getPaymentUpdatePlan` | **Ported, verified** for the decision tree, provider reference, type, method and messages (`tests/transaction.test.ts`); the field writes are caller-side. |
| `_extract_amount_data` | `476-487` | `extractAmountData` | **Ported, verified** (`tests/transaction.test.ts`). |
| `_extract_token_values` | `489-520` | `extractTokenValues` | **Ported, verified**: deferred vault, missing id, digits/name/email (`tests/transaction.test.ts`). |

### `controllers/main.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `paypal_complete_order` | `23-42` | none | **Gap**: route orchestration (search, validation vs capture). The decisions it calls are ported in `getRedirectionAction`/`getSetupTokenExchangeRecord`. |
| `paypal_return_from_checkout` | `44-55` | `withCanceledStatus` (shared handling) | **Gap**: HTTP route. |
| `paypal_cancel_payment` | `57-68` | `withCanceledStatus` | **Gap**: HTTP route; the canceled status merge is verified in `tests/controller.test.ts`. |
| `_handle_redirection` | `70-109` | `getRedirectionAction`, `withCanceledStatus` | **Ported, verified** for the branch selection (`tests/controller.test.ts`); access-token check, searches and writes are caller-side. |
| `_paypal_exchange_setup_token` | `111-137` | `getSetupTokenExchangePayload`, `getSetupTokenExchangeRecord` | **Ported, verified** (`tests/controller.test.ts`); the request is caller-side. |
| `_paypal_capture_order` | `139-162` | `getCaptureOrderCardFailure` | **Ported, verified** for the 3DS liability decision (`tests/controller.test.ts`); requests and recording are caller-side. |
| `paypal_webhook` | `164-183` | `getWebhookHandler` | **Ported, verified** for dispatch (`tests/controller.test.ts`); HTTP plumbing is caller-side. |
| `_handle_checkout_notification` | `185-206` | `getCheckoutNotificationUpdates` | **Ported, verified**: normalized values and the declined status/message (`tests/controller.test.ts`); search, origin check and record are caller-side. |
| `_handle_capture_notification` | `208-243` | `getCaptureNotificationReference`, `getCaptureNotificationData` | **Ported, verified** (`tests/controller.test.ts`); search and record are caller-side. |
| `_handle_merchant_notification` | `245-268` | `getMerchantNotificationMerchantId` | **Ported, verified** for the merchant id (`tests/controller.test.ts`); provider search, origin check and the field write are caller-side. |
| `_handle_vault_notification` | `270-304` | `getVaultNotificationOrderId`, `normalizePaymentData` | **Ported, verified** for the order id and the vault normalization (`tests/controller.test.ts`, `tests/utils.test.ts`); search, origin check, token creation are caller-side. |
| `_verify_notification_origin` | `306-334` | `buildWebhookSignaturePayload`, `isWebhookSignatureVerified` | **Ported, verified** for the payload and success test (`tests/controller.test.ts`); the API request and `Forbidden` are caller-side. |

### `controllers/onboarding.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `init_onboarding` | `17-58` | `getOnboardingUrls` | **Ported, verified**: every partner parameter, sandbox and live hosts, redirect path (`tests/onboarding.test.ts`); nonce generation and the provider write are caller-side. |
| `finalize_onboarding` | `60-110` | `getOnboardingValidationError`, `getOauthTokenRequestData`, `getCredentialsEndpoint`, `getOnboardingCredentialsValues` | **Ported, verified** for the argument check, token data, endpoint and written values (`tests/onboarding.test.ts`); requests, writes and webhook creation are caller-side. |

### JavaScript

| Odoo 20 member | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PAYPAL_SDK_METHODS` | `payment_form.js:10` | `PAYPAL_SDK_METHODS` | **Ported, verified** (`tests/frontend.test.ts`). |
| `CARD_INPUT_STYLE` | `payment_form.js:11-45` | none | **Out of scope**: CSS presentation.
| `setup`, `willStart`, `_expandInlineForm` | `payment_form.js:47-105` | none | **Gap**: component state, DOM ids and button-container hiding.
| `_prepareInlineForm` | `payment_form.js:107-284` | `buildPaypalSdkUrl`, `getMethodConfig`, `getInlineFormPlan` | **Ported, verified** for the SDK URL, funding configuration and form plan (`tests/frontend.test.ts`); SDK instantiation, card fields and DOM are out of scope. |
| `_paypalLoadSDK` | `payment_form.js:286-300` | `PAYPAL_SDK_PARTNER_ATTRIBUTION_ID` | **Ported, verified** for the attribution id (`tests/frontend.test.ts`); script loading is out of scope. |
| `_paypalOnClick`, `_processDirectFlow`, `_paypalOnApprove`, `_paypalOnCancel`, `_paypalOnError` | `payment_form.js:302-381` | none | **Gap**: RPC, SDK objects, dialogs and window navigation.
| `_setEnabled` | `payment_button.js:13-33` | `getButtonVisibilityActions` | **Ported, verified** (`tests/frontend.test.ts`); DOM class writes are caller-side. |
| `_disable` | `payment_button.js:35-55` | `getButtonVisibilityActions` | **Ported, verified** (`tests/frontend.test.ts`). |
| `_hide`, `_show` | `payment_button.js:57-80` | `shouldApplyGenericButtonVisibility` | **Ported, verified** (`tests/frontend.test.ts`). |
| `paypalOnboardingAction` | `onboarding/paypal_onboarding.js:17-57` | none | **Gap**: browser RPC, SDK loading, five-second wait loop and mini-browser click. |

### Manifest, data, views and hooks

| Odoo 20 member | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Manifest metadata and assets | `__manifest__.py` | none | **Out of scope**: addon registration and asset bundles. |
| `post_init_hook`, `uninstall_hook` | `__init__.py:8-13` | none | **Out of scope**: provider setup/reset over the ORM. |
| Payment method and provider records | `data/payment_method_data.xml`, `data/payment_provider_data.xml` | none | **Out of scope**: stored `payment.method`/`payment.provider` records. The provider default method codes are ported in `const.py` above. |
| Views and translations | `views/`, `i18n/` | none | **Out of scope** (QWeb/XML and translations). |

## Gaps

- The `payment.provider` and `payment.transaction` fields themselves, their
  defaults, computes, constraints and storage are ORM concerns; only their
  names, the selection entry and the reset/default values are ported.
- Every HTTP call: order creation, capture, setup tokens, vault tokens, OAuth
  token and credentials exchange, webhook creation and webhook-signature
  verification. The request bodies, headers, auth and response error parsing
  are ported; sending and retrying are not.
- The transaction state machine writes (`_set_pending`, `_set_done`,
  `_set_canceled`, `_set_error`), token creation, provider-reference writes and
  the access-token cache. `getPaymentUpdatePlan`, `extractTokenValues` and
  `getAccessTokenValues` express their decisions and values.
- The controllers' HTTP routes, searches, origin checks, `Forbidden` responses
  and record writes; only their pure dispatch, normalization and payload
  builders are ported.
- The browser integration: PayPal SDK loading and instantiation, card fields,
  button rendering, dialogs, RPC and DOM manipulation.

## Unknown

- No differential run against Odoo. Expected values come from the Odoo source,
  the Odoo test expectations, and the vectors restated in the test files.
- Float formatting: `str(amount)` and `float_repr` match Python for ordinary
  amounts, but JavaScript's shortest float representation and `toFixed`
  rounding can differ from Python's outside that range or at binary half-way
  values. Not verified against Odoo for Decimal amounts.
- `joinUrl` follows the Odoo 20 source; it is not differentially tested
  against Python's implementation for every malformed URL.
- Odoo returns `False` for empty record fields in some JSON values; the port
  returns `null` by the repository convention. Consumers must not distinguish
  them.
- The inline-form JSON with an empty currency/partner recordset would fail
  `json.dumps` in Odoo (a recordset is not serializable); the port accepts
  `null` for both instead.
- The five-second PayPal SDK onboarding wait is described by the source but
  not ported.

## Intentional differences

- Recordsets and ORM fields are plain input objects; Odoo `False` is `null`;
  record ids are numbers.
- Logging side effects (`_logger.info`/`warning`/`error`) are left to the
  caller; functions return the value Odoo would have used after logging.
- Python exceptions that abort a flow become thrown `Error`/`TypeError`
  (`StopIteration` for a missing payer-action link, `IndexError` for empty
  purchase units, `UserError` messages as returned strings).
- `buildRequestHeaders` throws when it needs an access token that was not
  supplied; Odoo would fetch one as a side effect.
- Helper return objects designed for this package are camelCase; PayPal API
  payloads, Odoo field values and Odoo RPC/JS contracts keep Odoo's keys.
- The PayPal SDK URL is assembled without `URLSearchParams` (not in the
  ES-only lib) with the same percent-encoding for the values used.
