# Mercado Pago payment provider

## Scope

Odoo 20 `payment_mercado_pago` integrates Mercado Pago (Checkout Pro for the
redirect flow, the Checkout API for payments, and the Card Payment Brick for
the direct card flow). It extends `payment.provider`, `payment.token` and
`payment.transaction`, adds two controllers (payments/return/webhook and the
OAuth return), and ships a payment form interaction plus data, views, QWeb
templates and translations.

The Python side is `const.py` (115 lines), `models/payment_provider.py`
(339), `models/payment_transaction.py` (332) and `models/payment_token.py`
(10); the controllers are `controllers/payment.py` (123) and
`controllers/onboarding.py` (85); the interaction is
`static/src/interactions/payment_form.js` (165).

The rewrite lives in `packages/addon-payment-mercado-pago`: one root entry
point, `index.ts`, with `lib/` private (constants, field metadata, provider
and request decisions, transaction payloads and processing, controller
decisions, payment form branches). Tests import only the root file. The
addon tier is declared in `.dependency-cruiser.cjs`: `addon-payment-mercado-pago`
sits in tier 1, the lowest, because it imports no addon (only
`@odoo/pkg-currency/float-round`); Odoo's `payment` dependency is not ported
in this repository. The tier order therefore represents no remaining addon
dependency here.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/payment_mercado_pago/` unless stated otherwise). Line
numbers are that checkout's. Odoo helpers from other addons (`payment`'s
`extract_url_params`, `split_partner_name`, `generate_idempotency_key`,
`CURRENCY_MINOR_UNITS`, `REPORT_REASONS_MAPPING`, and `odoo.tools.urls.urljoin`)
are not part of this addon: the ones a ported decision needs are reproduced
privately and named below, the others are caller inputs.

"Ported" means the pure body is in `addon-payment-mercado-pago` and
unit-tested; it does not mean the ORM wiring, the HTTP layer or the UI around
it is ported. "Ported, verified" adds that a test asserts the behavior,
including the ported Odoo tests named in each row.

## Method mapping

### `const.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| URLs and routes | `7-11` | `PROXY_URL`, `API_URL`, `PAYMENT_RETURN_ROUTE`, `OAUTH_RETURN_ROUTE`, `WEBHOOK_ROUTE` | **Ported, verified**: every constant. Evidence: `tests/const.test.ts`. |
| `SUPPORTED_COUNTRIES` | `15` | `SUPPORTED_COUNTRIES`, `isSupportedCountry` | **Ported, verified**: the seven countries as a sorted array (the Python set has no order) and membership including null. Evidence: `tests/const.test.ts`, `tests/provider.test.ts`. |
| `COUNTRY_LOCALES` | `21-29` | `COUNTRY_LOCALES` | **Ported, verified**: all seven entries, and every supported country has one. Evidence: `tests/const.test.ts`. |
| `CURRENCY_MAPPING` | `32-40` | `CURRENCY_MAPPING` | **Ported, verified**: all seven entries. Evidence: `tests/const.test.ts`. |
| `CURRENCY_DECIMALS` | `45` | `CURRENCY_DECIMALS`, `convertAmount` | **Ported, verified**: COP, HNL and NIO at 0 decimals, overriding the ISO minor units. Evidence: `tests/const.test.ts`, `tests/transaction-payloads.test.ts`. |
| `DEFAULT_PAYMENT_METHOD_CODES` | `48` | `DEFAULT_PAYMENT_METHOD_CODES` | **Ported, verified**: `['card']`. Evidence: `tests/const.test.ts`, `tests/provider.test.ts`. |
| `PAYMENT_METHODS_MAPPING` | `51-56` | `PAYMENT_METHODS_MAPPING`, `mapPaymentMethodType` | **Ported, verified**: the four entries and the first-match loop. Evidence: `tests/const.test.ts`, `tests/transaction-processing.test.ts`. |
| `TRANSACTION_STATUS_MAPPING` | `60-65` | `TRANSACTION_STATUS_MAPPING`, `planApplyUpdates` | **Ported, verified**: the four state tuples and their state decisions. Evidence: `tests/const.test.ts`, `tests/transaction-processing.test.ts`. |
| `ERROR_MESSAGE_MAPPING` | `69-115` | `ERROR_MESSAGE_MAPPING`, `errorMessage` | **Ported, verified**: all 17 English messages (the `LazyTranslate` wrapper is dropped; translation is the caller's) and the `cc_rejected_other_reason` fallback. Evidence: `tests/const.test.ts`, `tests/transaction-processing.test.ts`. |

### `payment.provider` (`models/payment_provider.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `code` selection | `24-26` | `PROVIDER_CODE_SELECTION` | **Ported, verified**: value, label and `ondelete` set default. Evidence: `tests/provider-misc.test.ts`. |
| `mercado_pago_account_country_id` | `27-36` | `PAYMENT_PROVIDER_FIELDS`, `accountCountryCurrency` | **Ported, verified** for the field metadata (many2one `res.country`, inverse, domain on the supported countries, required-if-provider, no copy) and the country-to-currency map. Evidence: `tests/provider-misc.test.ts`, `tests/provider.test.ts`. The currency search and the `Command.set` write are a Gap. |
| OAuth fields | `39-50` | `PAYMENT_PROVIDER_FIELDS` | **Ported, verified** as metadata only: char/datetime types, no copy, system group. Storage is a Gap. Evidence: `tests/provider-misc.test.ts`. |
| `_compute_feature_support_fields` | `54-57` | `supportsTokenization` | **Ported, verified**: Mercado Pago supports tokenization, other providers keep the super value. Evidence: `tests/provider-misc.test.ts`. |
| `_inverse_mercado_pago_account_country_id` | `59-70` | `accountCountryCurrency` | **Ported** for the mapping (MX to MXN, unknown to no currency, like Odoo's empty search). Evidence: `tests/provider.test.ts`. Gap: the `res.currency` search with inactive records and the `Command.set` assignment. |
| `_check_currency_is_supported` | `74-89` | `checkCurrencyIsSupported` | **Ported, verified**: exactly one currency and it must be the account country's; no country skips; an unknown country interpolates None like Odoo. Evidence: `tests/provider.test.ts`. |
| `_check_mercado_pago_credentials_are_set_if_live` | `91-94` | none | **Gap**: the Odoo constraint is an empty `pass` marked "TODO: remove in master"; there is no behavior to port. |
| `_check_mercado_pago_credentials_are_set_before_allowing_tokenization` | `96-106` | `checkCredentialsBeforeTokenization` | **Ported, verified**: the message when tokenization is enabled without a public key; the recordset `any()` loop is the caller's. Evidence: `tests/provider.test.ts`. |
| `write` (is_live guard) | `110-128` | `isLiveChangeBlocked` | **Ported, verified**: blocked only when the write changes is_live on a connected Mercado Pago provider and does not provide a new access token. Evidence: the Odoo test `test_switching_is_live_while_connected_is_blocked`, ported in `tests/provider.test.ts`. |
| `_get_default_payment_method_codes` | `130-135` | `defaultPaymentMethodCodes` | **Ported, verified**: the card set for Mercado Pago, null (delegate to super) otherwise. Evidence: `tests/provider.test.ts`. |
| `action_start_onboarding` | `139-183` | `checkOnboardingAllowed`, `buildOnboardingUrl`, `onboardingAction` | **Ported, verified**: the supported-country and account-country errors, the OAuth URL with the encoded return URL, lowercased country and Python-style boolean, and the URL action. Evidence: the Odoo test `test_onboarding_sends_is_live_to_the_proxy` (is_live=False), ported in `tests/provider.test.ts`. `request.csrf_token()` is an input; the redirect warning is returned as a message. |
| `_get_reset_values` | `185-197` | `resetValues` | **Ported, verified**: every reset value, including is_live false and tokenization off. Evidence: the Odoo test `test_disconnecting_resets_is_live`, ported in `tests/provider.test.ts`. |
| `_find_available_providers` | `201-218` | `partitionProvidersForValidation`, `VALIDATION_NOT_SUPPORTED_REASON` | **Ported, verified**: validation keeps every other provider and removes Mercado Pago, reporting the `validation_not_supported` reason key (its translated message belongs to `payment`). Evidence: `tests/provider-misc.test.ts`. The search and report dict are the caller's. |
| `_mercado_pago_get_inline_form_values` | `220-237` | `inlineFormValues` | **Ported, verified**: email, public key and locale as JSON. Evidence: `tests/provider-misc.test.ts`. The partner browse/exists is the caller's. |
| `_mercado_pago_get_locale` | `239-253` | `mercadoPagoLocale` | **Ported, verified**: language country part, es_419 through the company country, en-US fallback. Evidence: the four Odoo tests `test_locale_*`, ported in `tests/provider.test.ts`. |
| `_build_request_url` | `257-265` | `buildRequestUrl` | **Ported, verified**: proxy requests to `PROXY_URL`, others to the Mercado Pago API. Evidence: `tests/provider-requests.test.ts`. |
| `_build_request_headers` | `267-292` | `buildRequestHeaders` | **Ported, verified**: platform id always, idempotency key on POST with a key, bearer token except on proxy and refresh requests. Evidence: `tests/provider-requests.test.ts`. The token fetch is an input; a missing token throws instead of fetching. |
| `_mercado_pago_fetch_access_token` | `294-333` | `isAccessTokenValid`, `refreshTokenPayload`, `ACCESS_TOKEN_BACKDATE_MS`, `accessTokenExpiry`, `accessTokenWriteValues` | **Ported, verified**: legacy no-expiry tokens, inclusive expiry comparison, the refresh payload with lowercased country and is_live, and the 31-day backdated expiry. Evidence: the Odoo test `test_token_refresh_sends_is_live_to_the_proxy`, ported in `tests/provider-requests.test.ts`. Gap: the HTTP refresh call and the write. |
| `_parse_response_error` | `335-339` | `parseResponseError` | **Ported, verified**: the decoded body's message or an empty string. Evidence: `tests/provider-requests.test.ts`. `response.json()` is the caller's. |

### `payment.token` (`models/payment_token.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `mercado_pago_customer_id` | `6-10` | `PAYMENT_TOKEN_FIELDS` | **Ported, verified** as metadata: a readonly char field. Evidence: `tests/provider-misc.test.ts`. Storage is a Gap. |

### `payment.transaction` (`models/payment_transaction.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_specific_rendering_values` | `21-46` | `renderingValues` | **Ported, verified** for the rendering values: api_url, get method and the URL query parameters. Evidence: `tests/transaction-payloads.test.ts`. Gap: the preference API request and the error branch that calls `_set_error`. |
| `_mercado_pago_prepare_preference_request_payload` | `48-76` | `preferenceRequestPayload` | **Ported, verified**: base payload, return URLs, item with currency and converted amount, payer name/email/phone/address. Evidence: the Odoo test `test_no_item_missing_from_preference_request_payload`, ported in `tests/transaction-payloads.test.ts`, and the COP test. |
| `_mercado_pago_prepare_payment_request_payload` | `78-104` | `paymentRequestPayload` | **Ported, verified**: base payload, item, split payer name and email, and the Credential on File block when tokenizing. Evidence: the Odoo test `test_no_item_missing_from_tokenizing_request_payload`, ported in `tests/transaction-payloads.test.ts`. `split_partner_name` is a `payment` helper reproduced privately (see Unknown). |
| `_mercado_pago_prepare_cof_payload` | `106-127` | `cofPayload` | **Ported, verified**: first payment stores, stored payments are merchant- or customer-initiated, and a reference is required for a stored token. Evidence: the Odoo tests above and `test_token_payment_references_first_payment`, ported in `tests/transaction-payloads.test.ts`. Gap: selecting the token's first referenced transaction from the recordset is the caller's. |
| `_mercado_pago_prepare_base_request_payload` | `129-143` | `baseRequestPayload` | **Ported, verified**: external reference, webhook URL with the quoted reference and company statement descriptor. Evidence: `tests/transaction-payloads.test.ts`. |
| `_send_payment_request` | `145-185` | `tokenPaymentRequestPayload` | **Ported, verified** for the payment body: item, converted amount, card token, one installment, customer payer and optional Credential on File. Evidence: `tests/transaction-payloads.test.ts`. Gaps: the card-token request, the idempotency key generation, the API call and `_record`. |
| `_mercado_pago_convert_amount` | `187-203` | `convertAmount` | **Ported, verified**: the addon override first, then the ISO minor units, DOWN rounding, unchanged when neither is known. Evidence: the Odoo test `test_cop_currency_rounding`, ported in `tests/transaction-payloads.test.ts`. `CURRENCY_MINOR_UNITS` is a `payment` input. |
| `_extract_reference` | `205-210` | `extractReference` | **Ported, verified**: external_reference, undefined when absent (Odoo None). Evidence: `tests/transaction-processing.test.ts`. |
| `_apply_updates` | `212-268` | `planApplyUpdates`, `paymentMethodCode`, `mapPaymentMethodType`, `errorMessage` | **Ported, verified**: missing id first, then reference and method, then the state mapping, error message mapping and the invalid-status error. Evidence: the Odoo tests `test_apply_updates_confirms_transaction` and `test_apply_updates_rejects_transaction` (status 404), ported in `tests/transaction-processing.test.ts`. Gaps: the writes, the payment method record resolution and the logger. |
| `_extract_amount_data` | `270-284` | `extractAmountData` | **Ported, verified**: items for online redirect/direct, transaction_amount otherwise, currency and the addon's precision override. Evidence: `tests/transaction-processing.test.ts`. The base `payment` amount validation is the caller's. |
| `_extract_token_values` | `286-320` | `needsTokenCreation`, `customerEmail`, `customerIdFromSearch`, `cardCreationPayload`, `tokenValues` | **Ported** for the pure transformations: no token gives no values, the payer email, first search result or customer creation, the card payload with int issuer id, and the returned token values. Evidence: `tests/transaction-processing.test.ts`. Gap: the customer search/create and card API calls and the token write. |
| `_mercado_pago_get_error_msg` | `322-332` | `errorMessage` | **Ported, verified**: the mapped message or the other-reason fallback. Evidence: `tests/transaction-processing.test.ts`. |

### Controllers

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `mercado_pago_payment` | `controllers/payment.py:19-53` | `directPaymentPayload` | **Ported** for the payload merge: the payment request body plus transaction amount, token, installments, brand and issuer. Evidence: `tests/controllers.test.ts`. Gap: the transaction search, the API call and `_record`. |
| `mercado_pago_return_from_checkout` | `controllers/payment.py:55-68` | `shouldProcessRedirect` | **Ported, verified** for the decision: a payment id of "null" (customer cancelled) is not processed. Evidence: `tests/controllers.test.ts`. Gap: the redirect to the status page. |
| `mercado_pago_webhook` | `controllers/payment.py:70-98` | `shouldProcessWebhook`, `webhookProcessingData` | **Ported, verified**: only payment.created/payment.updated actions are processed (IPNs carry none), and the forwarded data uses the URL reference and notification id. Evidence: `tests/controllers.test.ts`. Gap: JSON decoding and the empty acknowledgement. |
| `_verify_and_process` | `controllers/payment.py:100-123` | `verifiedReferenceMatches` | **Ported, verified** for the reference check: a verified payment with another external reference is forbidden, not recorded. Evidence: `tests/controllers.test.ts`. Gaps: the transaction search, the verification request, logging and `_record`. |
| `mercado_pago_return_from_authorization` | `controllers/onboarding.py:18-85` | `planAuthorizationReturn`, `authorizationWriteValues` | **Ported, verified**: invalid provider, CSRF before the code, cancelled authorization redirect, proxy payload with lowercased country and is_live, and the written credentials with the backdated expiry. Evidence: `tests/controllers.test.ts` and the Odoo test `test_proxy_rejection_is_shown_on_the_authorization_error_page` for the is_live payload. Gaps: the HTTP request, the error template rendering and the currency inverse. |

### `payment.payment_form` interaction (`static/src/interactions/payment_form.js`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `setup` | `12-17` | none | **Gap**: the brick builder, last payment method and last brick are instance state of the caller's widget. |
| `_prepareInlineForm` | `33-98` | `planInlineForm`, `cardBrickSettings`, `brickContainerId` | **Ported, verified**: delegate for other provider/method, skip tokens, reuse an already mounted option, keep redirect without a public key, otherwise switch to direct and mount the card brick with the ported settings and container id. Evidence: `tests/payment-form.test.ts`. Odoo has no JavaScript test for this addon, so the cases are derived from the source. Gaps: the DOM, the SDK loading and the brick lifecycle. |
| `_initiatePaymentFlow` | `111-126` | `planInitiatePaymentFlow` | **Ported, verified**: delegate for tokens/redirect, error dialog without brick data, continue otherwise. Evidence: `tests/payment-form.test.ts`. Gaps: the dialog and button enabling. |
| `_processDirectFlow` | `139-163` | `directFlowRpcPayload`, `planDirectFlowError` | **Ported, verified**: the RPC payload and the RPC-error-versus-reject branch. Evidence: `tests/payment-form.test.ts`. Gaps: the RPC call, the redirect and the dialog. |

### Data, views and assets

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Provider form view | `views/payment_provider_views.xml` | none | **Out of scope**: view architecture, invisible/readonly attributes and the renew-connection warning. |
| Payment form template | `views/payment_form_templates.xml` | `inlineFormValues` | **Out of scope** for the template; the data attribute it renders is ported in `inlineFormValues`. |
| Inline form and authorization error templates | `views/payment_mercado_pago_templates.xml` | none | **Out of scope**: QWeb templates. |
| Payment method records | `data/payment_method_data.xml` | none | **Out of scope**: the primary methods (bank transfer, card, wallet) and the card brands are records; the mapping table the code uses is ported in `const.ts`. |
| Provider record | `data/payment_provider_data.xml` | none | **Out of scope**: the provider record and its form view references. |
| Neutralization | `data/neutralize.sql` | none | **Out of scope**: SQL clearing the access token. |
| Manifest, README, icon, assets, translations | `__manifest__.py`, `README.md`, `static/description/*`, `i18n/*` | none | **Out of scope**: packaging and presentation. |

## Gaps

- Storage-backed fields of `payment.provider`, `payment.token` and
  `payment.transaction` (OAuth credentials and expiry, account country,
  customer id): the field metadata is ported, the tables and ORM wiring stay
  with the database and model layers.
- The OAuth flows: the HTTP calls to the Mercado Pago proxy, the currency
  search and assignment, the CSRF token generation/validation, the redirects
  and the authorization error page rendering. Their decisions are ported.
- The Mercado Pago API calls: preference creation, payment creation,
  card-token creation, customer search/create, card creation, payment
  verification, token refresh. The payloads and responses' pure
  transformations are ported; the requests, idempotency key generation,
  logging and `_record` writes are not.
- The transaction state writes (`_set_pending`, `_set_done`, `_set_canceled`,
  `_set_error`) and the payment method record resolution: the plan returns
  the state and error message instead.
- The payment form widget: DOM access, the MercadoPago SDK, the bricks
  builder and brick lifecycle, RPC, dialogs and the redirect.
- All QWeb templates, views, data records, assets, icons and translations.

## Unknown

- No differential run against Odoo. The ported Odoo tests assert the
  expectations copied from their source; the JavaScript, the controllers and
  the request helpers have no Odoo test and are derived from the source.
- `CURRENCY_MINOR_UNITS` (the ISO 4217 exponents) belongs to the `payment`
  addon and is an input of `convertAmount`; the Odoo table is not ported
  here. A currency with neither an override nor supplied minor units keeps
  its amount, like Odoo.
- `extract_url_params` (rendering values) and `split_partner_name` (payment
  payload) are reproduced privately from `addons/payment/utils.py`; they are
  not this addon's code. `urljoin` reproduces Odoo core's joining, slash
  normalization and dot-segment refusal for the cases the addon exercises;
  the absolute-extra branch is only approximated.
- Datetimes are epoch milliseconds (Odoo `Datetime` values); the timezone
  handling of the ORM is not represented.
- The payment method record lookup (`_get_pm_from_code`) is the caller's: the
  plan returns the code Odoo would look up.

## Intentional differences

- Recordsets and ORM fields become plain values; record ids are numbers and
  an Odoo empty value is `null` (or `undefined` where the source uses
  `.get`).
- Messages are returned in English, the source of Odoo's translated strings;
  translation happens in the caller.
- Mercado Pago payload dicts keep Odoo's snake_case keys because they are the
  provider's wire format. The new value objects and functions are camelCase.
- `inlineFormValues` uses `JSON.stringify` where Odoo uses `json.dumps`:
  the same keys, `null` values and order, but no spaces after separators.
  The consumer parses the JSON, so the difference is not observable.
- `buildRequestHeaders` throws when a bearer token is needed but absent;
  Odoo fetches one as a side effect.
- `convertAmount` rounds with `pkg-currency`'s `floatRound` (its
  `float-round` entry point) using DOWN, the same normalize/round/denormalize
  algorithm as Odoo's `float_round`.
- A missing amount or issuer id raises a JavaScript error where Odoo's
  `float()`/`int()` raises `TypeError`/`ValueError`/`KeyError`.
