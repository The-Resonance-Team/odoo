# Payment Paymob

## Scope

Odoo 20 `payment_paymob` is the Paymob payment provider for the Middle East.
The Python side is `const.py` (59 lines), `models/payment_provider.py` (281
lines), `models/payment_transaction.py` (157 lines) and
`controllers/main.py` (120 lines). The rest of the addon is presentation and
storage: `data/` (payment methods, provider record, neutralize SQL),
`views/payment_provider_views.xml`, translations and icons. The addon ships
no JavaScript.

The rewrite lives in `packages/addon-payment-paymob`: one root entry point,
`index.ts`, with `lib/const.ts` (the constant tables), `lib/provider.ts`
(provider and request decisions), `lib/gateways.ts` (gateway matching and
integration renames), `lib/transaction.ts` (intention payload, extraction and
state decisions) and `lib/controller.ts` (notification normalization and
signature) private. Tests import only the root entry point.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/payment_paymob/` unless stated otherwise). Line
numbers are that checkout's. "Ported" means the pure body is in
`addon-payment-paymob` and unit-tested; it does not mean the ORM wiring, HTTP
routes or API requests around it are ported.

## Method mapping

### Constants (`const.py`)

| Odoo 20 constant | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `CURRENCY_MAPPING` | `5` | `CURRENCY_MAPPING` | **Ported, verified**: all four entries, `tests/const.test.ts`. |
| `VISA_CURRENCY_DECIMALS` | `7-9` | `VISA_CURRENCY_DECIMALS` | **Ported, verified**: `{OMR: 2}`, `tests/const.test.ts`, and the Visa/non-Visa amount extraction in `tests/transaction.test.ts`. |
| `API_MAPPING` | `11-12` | `API_MAPPING`, `PAYMOB_COUNTRY_CODES` | **Ported, verified**: all four prefixes and the country domain list, `tests/const.test.ts` and `tests/provider.test.ts`. |
| `PAYMENT_METHODS_MAPPING` | `14-32` | `PAYMENT_METHODS_MAPPING` | **Ported, verified**: all sixteen gateway types, `tests/const.test.ts`. |
| `DEFAULT_PAYMENT_METHOD_CODES` | `34-35` | `DEFAULT_PAYMENT_METHOD_CODES` | **Ported, verified**: the set is `{card}`, `tests/const.test.ts` and `tests/provider.test.ts`. |
| `SIGNATURE_FIELDS` | `37-59` | `SIGNATURE_FIELDS` | **Ported, verified**: exact order, `tests/const.test.ts`; the order is exercised by the signature vector. |

### `payment.provider` (`models/payment_provider.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `code`, `paymob_account_country_id`, `paymob_public_key`, `paymob_secret_key`, `paymob_hmac_key`, `paymob_api_key` | `19-53` | none | **Gap**: field storage, selection, domain, `required_if_provider` and groups. The country domain values are `PAYMOB_COUNTRY_CODES`. |
| `_check_available_country_currency_ids` | `56-72` | `checkAvailableCountryCurrencyIds` | **Ported, verified**: at most one currency, then the supported-currency check, in Odoo order; the caller raises. `tests/provider.test.ts`. |
| `_inverse_paymob_account_country_id` | `73-86` | `currencyCodeForCountry` | **Ported, verified** for the country-to-currency lookup (`tests/provider.test.ts`). The `res.currency` search and `Command.set` write are a Gap. |
| `_get_default_payment_method_codes` | `87-95` | `getDefaultPaymentMethodCodes` | **Ported, verified**: Paymob returns its set, another provider returns null (delegate to `super()`). `tests/provider.test.ts`. |
| `action_sync_paymob_payment_methods` | `96-141` | `buildIntegrationListParams`, `getSyncNotification` | **Ported, verified** for the request parameters and the warning/success notification decision (`tests/provider.test.ts`). The API call, payment-method writes and action dispatch are a Gap. |
| `_match_paymob_payment_methods` | `142-189` | `matchPaymobPaymentMethods` | **Ported, verified**: newest first, one gateway per available code, Apple/Google Pay skipped, card moto/authorize/capture skipped, unmapped types ignored. `tests/provider.test.ts`. |
| `_update_payment_method_integration_names` | `190-214` | `buildIntegrationUpdatePlan` | **Ported, verified** for the rename plan: code without underscores plus environment, installments card only when the installments method exists. `tests/provider.test.ts`. The PUT requests are a Gap. |
| `_build_request_url` | `215-220` | `buildRequestUrl` | **Ported, verified**: Paymob URL plus endpoint, null for another provider. `tests/provider.test.ts`. |
| `_paymob_get_api_url` | `221-235` | `getPaymobApiUrl` | **Ported, verified**: the four country prefixes, the missing-country message and an unsupported country error. `tests/provider.test.ts`. |
| `_build_request_headers` | `236-248` | `buildRequestHeaders` | **Ported, verified**: refresh request unauthenticated, client request secret key, otherwise access token. `tests/provider.test.ts`. Fetching the token is a Gap. |
| `_paymob_fetch_access_token` | `249-268` | `readAccessToken` | **Ported, verified** for the response decision: token or the "Could not generate a new access token." message. `tests/provider.test.ts`. The POST is a Gap. |
| `_parse_response_error` | `269-281` | `parseResponseError` | **Ported, verified**: blank-field errors name the billing keys, other text is unchanged. `tests/provider.test.ts`. |

### `payment.transaction` (`models/payment_transaction.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_reference` | `18-41` | `prepareReferencePrefix` | **Ported, verified** for the Paymob branch: empty prefix falls back to the computed prefix, then the prefix is singularized with the UTC datetime; another provider keeps its prefix. `tests/transaction.test.ts`. The ORM prefix computation and the existing-reference search are a Gap (base `_compute_reference`). |
| `_get_specific_rendering_values` | `42-74` | `buildRenderingValues` | **Ported, verified** for the success path: provider reference from `intention_order_id`, `/unifiedcheckout/` URL, GET, public key and client secret. `tests/transaction.test.ts`; Odoo `test_no_item_missing_from_rendering_values`. The ValidationError branch (`_set_error`, empty dict) and the API request are a Gap. |
| `_paymob_prepare_payment_request_payload` | `75-117` | `preparePaymentRequestPayload` | **Ported, verified**: special reference, minor-unit amount, currency, method codes with the environment suffix (Oman Net adds card), webhook/redirect URLs, billing name split, phone spaces removed and empty fallbacks. `tests/transaction.test.ts`. |
| `_extract_reference` | `118-124` | `extractReference` | **Ported, verified**: `merchant_order_id` for Paymob, null for another provider. `tests/transaction.test.ts`. |
| `_apply_updates` | `125-141` | `decideTransactionState` | **Ported, verified**: pending wins over success, otherwise an error carrying Paymob's message. `tests/transaction.test.ts`. The `_set_pending`/`_set_done`/`_set_error` writes are a Gap. |
| `_extract_amount_data` | `142-157` | `extractAmountData` | **Ported, verified**: major-unit amount, currency code, and Visa's `VISA_CURRENCY_DECIMALS` precision. `tests/transaction.test.ts`; the Odoo tests `test_visa_payment_rounded_to_supported_decimals_is_accepted` and `test_non_visa_payment_is_validated_with_currency_decimals` assert the payment-core validation that consumes these values, which is out of scope. |

### `PaymobController` (`controllers/main.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_return_url`, `_webhook_url` | `21-22` | `RETURN_URL`, `WEBHOOK_URL` | **Ported, verified**: the two route strings, `tests/controller.test.ts`. |
| `paymob_return_from_checkout` | `24-42` | none (uses `computeSignature`) | **Gap**: HTTP route, transaction search, order check, Forbidden, signature verification and `_record` are storage/HTTP behavior. The signature itself is ported. |
| `paymob_webhook` | `43-69` | `normalizeResponse` | **Ported, verified** for the normalization the webhook performs (`tests/controller.test.ts`). The route, JSON parsing, search, order check, Forbidden, signature verification and `_record` are a Gap. |
| `_normalize_response` | `70-101` | `normalizeResponse` | **Ported, verified**: booleans become lowercase JSON, other values `str()`, nested order/source/data values flattened. `tests/controller.test.ts`; Odoo `test_normalize_response_returns_correct_response` asserts the webhook object normalizes to the redirect dict. |
| `_compute_signature` | `102-120` | `computeSignature` | **Ported, verified**: fields joined in `SIGNATURE_FIELDS` order with `false` fallbacks, HMAC-SHA512, hex. `tests/controller.test.ts`; Odoo `test_compute_signature` and `test_compute_signature_returns_correct_signature` use the same `dummy_hmac` vector. |

## Gaps

- **Storage and presentation**: the provider fields (:19-53), `data/payment_method_data.xml`, `data/payment_provider_data.xml`, `data/neutralize.sql`, `views/payment_provider_views.xml`, translations and icons. None are ported; field values are plain inputs of the ported functions.
- **HTTP controller flow**: the two routes, transaction lookup (`_search_by_reference`), order comparison against `provider_reference`, `Forbidden`, `verify_signature` and `_record`. Only normalization and signature computation are ported.
- **Paymob API requests**: fetching an access token, the integrations list, the integration PUTs and the intention POST. Their request/response decisions are ported; the requests are not.
- **ORM writes and computes**: the country inverse (currency search and `Command.set`), `_set_pending`/`_set_done`/`_set_error`, and the base `_compute_reference` search. The provider/method records and their XML data are not ported.
- **Payment framework helpers**: `to_minor_currency_units`, `to_major_currency_units`, `split_partner_name` and `singularize_reference_prefix` have no ported `addon-payment` home. They are reimplemented privately in `lib/transaction.ts` with Odoo's semantics; when `addon-payment` lands, they should move there.
- **Error branch of `_get_specific_rendering_values`** (`_set_error(str(error)); return {}`, :60-62): caller flow.

## Unknown

- No differential run against Odoo. Expected values come from the source and the addon's own test fixtures.
- `normalizeResponse` tolerates a missing `data` or `order` object where Python would raise `AttributeError`/`KeyError`; malformed payloads are not covered by an Odoo test.
- Gateway payloads missing `integration_type` or `is_auth` are treated as absent instead of raising `KeyError`; the Paymob API always sends them.
- Python's `str()` of a JSON float keeps a decimal part (`1.0`), JavaScript's `String()` drops it (`1`). Paymob sends integers for the fields the addon normalizes, so the vectors agree; other numeric shapes are not verified.
- `urls.urljoin` is reduced to the common case (trusted base, rooted path); dot segments and absolute extra URLs are framework concerns and not ported.
- The DOWN rounding in `toMinorCurrencyUnits` is verified against Odoo's formula on the test amounts, not against a running Odoo.

## Intentional differences

- Recordsets and ORM fields are plain input objects; booleans from Odoo (`False`) are `null`, and record ids are numbers or strings.
- Messages are returned in English, the source of Odoo's translated strings; translation happens in the caller.
- `buildRequestHeaders` renders absent credentials as an empty string; Odoo's f-string would render `False` as `Bearer False`.
- `getPaymobApiUrl` raises a descriptive error for an unsupported country instead of Python's `KeyError`.
