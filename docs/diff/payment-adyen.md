# Payment Adyen

## Scope

Odoo 20 `payment_adyen` is the Adyen payment provider: a `payment.provider`
extension (credentials and request building), a `payment.token` shopper
reference, a `payment.transaction` extension (payment/capture/void/refund
payloads, notification search and state updates, token extraction), an HTTP
controller (payment methods, payments, details, 3DS return, webhook and HMAC
signature), a capture wizard flag, a JavaScript payment-form interaction and
the `const`/`utils` modules.

This slice adds the pure, database-free behavior in
`packages/addon-payment-adyen`: one root entry point,
`packages/addon-payment-adyen/index.ts`, with `lib/` private. Tests import only
that root file. The package is in tier 2 of `.dependency-cruiser.cjs` because
it imports `addon-base-address-extended` (tier 1, street split) and
`pkg-currency` (float rounding); there is no `addon-payment` in the rewrite, so
the generic payment models, state machine and controllers stay unported.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/payment_adyen/`). Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-payment-adyen` and unit-tested;
it does not mean the ORM wiring, SQL, access rules, views, assets, controllers
or DML around it are ported. API payload objects keep Adyen's wire keys;
internal results use camelCase.

## Method mapping

### Constants (`const.py`)

| Odoo 20 constant | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `API_ENDPOINT_VERSIONS` | `6-17` | `API_ENDPOINT_VERSIONS` | **Ported, verified**: all seven endpoints and versions. |
| `CURRENCY_DECIMALS` | `19` | `CURRENCY_DECIMALS`, `adyenDecimalOverride` | **Ported, verified**: CLP 2, CVE 0, IDR 0, ISK 2; other codes are undefined. |
| `DEFAULT_PAYMENT_METHOD_CODES` | `22` | `DEFAULT_PAYMENT_METHOD_CODES` | **Ported, verified**: `{'card'}`. |
| `PAYMENT_METHODS_MAPPING` | `25-54` | `PAYMENT_METHODS_MAPPING`, `mapPaymentMethodCode` | **Ported, verified**: all 26 entries and the unknown-code fallback. |
| `RESULT_CODES_MAPPING` | `56-66` | `RESULT_CODES_MAPPING`, `getResultState` | **Ported, verified**: every code classified exactly once. |

### `payment_adyen.utils` (`utils.py`)

| Odoo 20 function | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `format_partner_name` | `6-14` | `formatPartnerName` | **Ported, verified** for one word, two words, middle words and repeated whitespace. An empty name returns empty parts; Odoo raises `IndexError` (see differences). |
| `include_partner_addresses` | `17-38` | `includePartnerAddresses` | **Ported, verified** for no `sale` module, no order and an order. The recordset fields and `[:1]` selection are the caller's plain input. |
| `format_partner_address` | `41-63` | `formatPartnerAddress` | **Ported, verified** for the full address, the `Unknown`/`ZZ` fallbacks of the Odoo test and explicit street data. The street split is `addon-base-address-extended`'s `splitStreet` (Odoo `street_split`); `country_id.code` and `state_id.code` are resolved by the caller. |

### `payment.provider` (`models/payment_provider.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `create` / `write` via `_adyen_extract_prefix_from_api_url` | `53-61`, `70-81` | `extractApiUrlPrefix`, `normalizeProviderValues` | **Ported, verified** for a URL prefix, a value without a `word-word` part and a non-mutating update. The ORM create/write is out of scope. |
| `_get_default_payment_method_codes` | `63-68` | `getDefaultPaymentMethodCodes` | **Ported, verified**: Adyen returns card, any other code returns `null` (the caller keeps `super()`). |
| `_compute_feature_support_fields` | `84-93` | `ADYEN_FEATURE_SUPPORT` | **Ported, verified**: partial manual capture and refund, tokenization. The compute/store wiring is out of scope. |
| `_adyen_get_inline_form_values` | `95-113` | `getInlineFormValues` | **Ported, verified**: client key, mapped Adyen PM code and formatted amount. `json.dumps` is the caller's. |
| `_adyen_get_formatted_amount` | `115-133` | `getAdyenFormattedAmount` | **Ported, verified** for EUR, CLP (override), JPY, a missing currency, a null amount and zero. |
| `_adyen_compute_shopper_reference` | `135-147` | `computeShopperReference` | **Ported, verified** for a number and a bigint partner id. |
| `_build_request_url` | `149-163` | `buildRequestUrl` | **Ported, verified** for test mode, live mode with the prefix, the version table and an endpoint parameter. Uses the private `joinUrl` port of `odoo.tools.urls.urljoin`. |
| `_build_request_headers` | `165-175` | `buildRequestHeaders` | **Ported, verified**: API key always, idempotency key only on POST. |
| `_parse_response_error` | `177-181` | `parseResponseError` | **Ported, verified** for a message, a missing message and a null message. The decoded response body is the caller's. |

### `payment.token` (`models/payment_token.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `adyen_shopper_reference` field | `7-12` | none | **Out of scope**: field schema and storage. The value is produced by `computeShopperReference` and `extractTokenValues`. |

### `payment.transaction` (`models/payment_transaction.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_specific_processing_values` | `19-42` | `getSpecificProcessingValues` | **Ported, verified** for `converted_amount` (the Odoo test's 1111.11 EUR -> 111111). The `access_token` needs an HMAC with a database secret: Gap. |
| `_send_payment_request` | `44-105` | `buildTokenPaymentRequestData` | **Ported, verified** for the full token payload, manual-capture omission and line items. The API call, idempotency key and `_record` are out of scope. |
| `_send_capture_request` | `107-139` | `buildCaptureRequestData` | **Ported, verified** for the amount (with the Adyen override) and reference. The API call and the `status == 'received'` user log are out of scope. |
| `_send_void_request` | `141-167` | `buildVoidRequestData` | **Ported, verified**. The API call and the `status == 'received'` user log are out of scope. |
| `_send_refund_request` | `169-200` | `buildRefundRequestData` | **Ported, verified**: the negated stored amount becomes the refund value. The source-transaction chain walk is recordset navigation and stays with the caller. |
| `_search_by_reference` | `202-284` | `classifyReferenceSearch`, `resolveReferenceSearch` | **Ported** as the decision plan and verified for the Odoo scenario cases: existing/missing refund, existing/missing capture, existing/missing void, amount mismatch, unknown source and missing reference. The ORM searches, `_set_error` write and logging are the caller's. |
| `_adyen_create_child_tx` | `286-310` | `buildChildTransactionValues` | **Ported, verified** for the converted amount, refund flag and missing values. `_create_child_transaction` is out of scope. |
| `_apply_updates` | `312-416` | `planUpdates` | **Ported** as a decision plan and verified for provider-reference rules, payment method extraction, every result-code branch, manual-capture authorization, child/source error split and the unsupported-state error. State writes, translated messages and logger calls are the caller's. |
| `_extract_amount_data` | `418-434` | `extractAmountData` | **Ported, verified** for the amount, currency code and the Adyen precision override. |
| `_extract_token_values` | `436-455` | `extractTokenValues` | **Ported, verified** by the Odoo token-field test, the no-recurring case and the missing keys. |

### `AdyenController` (`controllers/main.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `adyen_payment_methods` | `26-58` | `buildPaymentMethodsRequestData`, `partnerCountryCode`, `computeShopperReference` | **Ported** for the request data and verified. The JSON-RPC route, API call, partner browse and `country_code` response mutation are out of scope. |
| `adyen_payments` | `60-163` | `buildDirectPaymentRequestData`, `getReturnUrl` | **Ported** for the direct payment payload and verified. The access-token check, provider/transaction browse, API call, idempotency key and `_record` are out of scope. |
| `adyen_payment_details` | `165-196` | none | **Out of scope**: the route forwards `payment_details`, computes an HMAC idempotency key and reuses the search/record plan. No additional pure decision. |
| `adyen_return_from_3ds_auth` | `198-240` | `getRedirectDetails` | **Ported** only for the `{'details': {'redirectResult': ...}}` mapping; the route, transaction search, operation override and redirect are out of scope. |
| `adyen_webhook` | `242-285` | `reshapeWebhookPaymentData`, `getWebhookResultCode`, `computeSignature` | **Ported** for the event-code/success reshape and the signature; verified. `verify_signature`, the transaction search, `_record` and the `[accepted]` response are out of scope. |
| `_compute_signature` | `287-336` | `computeSignature`, `escapeSignatureValue` | **Ported, verified**: the Odoo test signature `VcoiMGe4ClMsMhLlgSOgZRZMBNqaVh1NfTTn+vAuXa8=` is reproduced from the test payload and key `12345678`, plus escaping and invalid-key checks. |

### Capture wizard (`wizards/payment_capture_wizard.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_has_adyen_tx` | `11-15` | `hasAdyenTransaction` | **Ported, verified**: any Adyen transaction sets the flag. The transient model and field are out of scope. |

### Payment form interaction (`static/src/interactions/payment_form.js`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_prepareInlineForm` | `31-164` | `prepareInlineForm`, `adyenComponentConfiguration`, `shouldHideInputs` | **Ported** for the pure decisions and verified: token short-circuit, existing component flow overwrite, PayPal input hiding, card and PayPal component configuration. DOM, SDK loading, RPC and error dialogs are out of scope. |
| `_initiatePaymentFlow` | `166-194` | none | **Out of scope**: component `submit()`/`isValid` and dialogs are browser-service calls. |
| `_adyenOnSubmit` | `196-243` | `classifySubmitOutcome` | **Ported** for the response classification and verified: processing error, reject without result code, non-redirect action, redirect. RPC, component state and error display are out of scope. |
| `_adyenOnSubmitAdditionalDetails` | `245-262` | none | **Out of scope**: only RPC and dialog handling. |
| `_adyenOnPaymentResolved` | `264-266` | `PAYMENT_STATUS_URL` | **Ported** as the constant; the browser redirect is out of scope. |
| `_adyenOnError` | `268-274` | none | **Out of scope**: dialog and button state only. |

### Supporting `payment` helpers

| Odoo 20 function | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `split_partner_name` | `payment/utils.py` | `formatPartnerName` | **Ported, verified** as part of the name split. |
| `to_minor_currency_units` | `payment/utils.py` | `toMinorCurrencyUnits` | **Ported, verified** (DOWN rounding; 1111.11 -> 111111). The caller supplies the decimal places; the ISO minor-unit table of `payment/const.py` is a Gap. |
| `to_major_currency_units` | `payment/utils.py` | `toMajorCurrencyUnits` | **Ported, verified**. |
| `generate_access_token` / `check_access_token` | `payment/utils.py` | none | **Gap**: HMAC with the database secret and an environment; not a plain value. |
| `generate_idempotency_key` | `payment/utils.py` | none | **Gap**: needs the database UUID and the transaction reference; belongs to the unported `payment` addon. |
| `get_customer_ip_address` | `payment/utils.py` | none | **Gap**: reads the HTTP request; the caller passes its IP to the payload builders. |
| `odoo.tools.urls.urljoin` | `odoo/tools/urls.py` | `buildRequestUrl`, `getReturnUrl` (private `joinUrl`) | **Ported** for absolute base URLs: relative-only extras, slash collapsing and dot-segment rejection. |

## Verified versus unknown

**Verified** by `packages/addon-payment-adyen/tests/` (129 tests across ten
files): the constants, currency conversions and Adyen overrides, partner name
and address formatting, provider defaults and request URL/header building,
the payment/capture/void/refund payloads, the direct payment and payment
methods payloads, the amount/token extraction, the update plan branches, the
reference-search plan scenarios, the webhook result-code reshape and the HMAC
signature reproduced from Odoo's own test fixture. Expected values are
transcribed from the Odoo source and the named Odoo tests; no differential run
against a live Odoo is included.

**Unknown**: ORM compute/store/depends wiring, field schemas, record rules and
access rights, provider/transaction/method records, `_record` and the
transaction state machine, translated messages, views, QWeb templates,
assets, controllers and routes, data XML, post-init/uninstall hooks, the
tokenization flow, and the browser interaction. The `payment` addon itself is
not ported in this rewrite, so its generic transaction/provider behavior
remains a Gap.

## Intentional differences

- Odoo's JSON payloads contain `false` for an empty recordset; the port uses
  `null` (`getAdyenFormattedAmount`, payment methods shopper reference).
- `format_partner_name` raises `IndexError` on an empty name; the port
  returns empty first/last names.
- `_extract_amount_data` with a null amount value would raise in Odoo; the
  port treats it as 0.
- Python `KeyError`/`binascii.Error` become plain `Error`s; Odoo's
  `ValidationError`/`Forbidden` are the caller's to raise.
- Log messages are returned as plain English source strings with simple
  interpolation, not translated `env._` messages; the caller formats and
  translates them.
- `extractTokenValues` takes the `additionalData` map from the caller and
  keeps Odoo's required keys as throws.
- `parseResponseError` turns a null `message` into an empty string; Odoo's
  `dict.get` would return None.
- `reshapeWebhookPaymentData` treats a missing `success` as false; Odoo raises
  `KeyError`.
- The webhook `success` comparison is Odoo's string comparison
  (`'true' === success`); a boolean input is not accepted.
- `escapeSignatureValue` spells booleans like Python (`True`/`False`), but
  JavaScript number formatting differs from Python for floats.
- `_search_by_reference` and `_adyen_create_child_tx` call
  `CURRENCY_DECIMALS.get(self.currency_id.name)` on an empty model recordset,
  so the Adyen override never applies there; the port takes the currency's
  resolved ISO decimal places. `_extract_amount_data` and the payload builders
  do apply the override.
- `extractApiUrlPrefix` uses JavaScript `\w` (ASCII word characters), while
  Python's `re` matches Unicode word characters.

## Evidence

`odoo-old/addons/payment_adyen/const.py`, `utils.py`,
`models/payment_provider.py`, `models/payment_token.py`,
`models/payment_transaction.py`, `controllers/main.py`,
`wizards/payment_capture_wizard.py`,
`static/src/interactions/payment_form.js`,
`odoo-old/addons/payment/utils.py`, `odoo-old/addons/payment/const.py`,
`odoo-old/odoo/tools/urls.py`,
`odoo-old/addons/payment_adyen/tests/common.py`,
`odoo-old/addons/payment_adyen/tests/test_adyen.py`,
`odoo-old/addons/payment_adyen/tests/test_processing_flows.py`, and the tests
under `packages/addon-payment-adyen/tests/`.