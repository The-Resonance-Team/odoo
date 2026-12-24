# Payment Iyzico

## Scope

Odoo 20 `payment_iyzico` is a payment provider addon: `const.py` (27 lines),
`models/payment_provider.py` (120 lines), `models/payment_transaction.py`
(146 lines) and `controllers/main.py` (96 lines), plus data XML, one view and
tests.

The rewrite lives in `packages/addon-payment-iyzico`: one root entry point,
`index.ts`, with `lib/` private (`const`, `locale`, `json`, `url`, `signature`,
`provider`, `transaction`, `notification`). Tests import only the root file.
The addon imports no other addon package, so `.dependency-cruiser.cjs` puts it
in tier 1; when `addon-payment` (its Odoo dependency) lands, it must move above
it.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/payment_iyzico/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure decision is in `addon-payment-iyzico` and unit-tested;
it does not mean the ORM fields, HTTP routes, API client or views around it are
ported.

## Method mapping

### Constants and data

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| payment and webhook routes | `const.py:3-4` | `PAYMENT_RETURN_ROUTE`, `WEBHOOK_ROUTE` | **Ported, verified** (`tests/const.test.ts`). |
| `SUPPORTED_CURRENCIES` | `const.py:7` | `SUPPORTED_CURRENCIES` | **Ported, verified**: all eight ISO 4217 names. |
| `DEFAULT_PAYMENT_METHOD_CODES` | `const.py:10` | `DEFAULT_PAYMENT_METHOD_CODES` | **Ported, verified**: the Python set becomes a `ReadonlySet` holding `card`. |
| `PAYMENT_METHODS_MAPPING` | `const.py:13` | `PAYMENT_METHODS_MAPPING` | **Ported, verified**. |
| `PAYMENT_STATUS_MAPPING` | `const.py:17-27` | `PAYMENT_STATUS_MAPPING` | **Ported, verified**: every pending status, `SUCCESS` and `FAILURE`. |
| `payment.method` records | `data/payment_method_data.xml` | `PAYMENT_METHOD_DEFINITIONS` | **Ported, verified** for code, name, sequence (the model default 1000, `payment_method.py:20`) and primary method. The records and images are storage. |
| provider record | `data/payment_provider_data.xml` | `REDIRECT_FORM_VIEW`, `PROVIDER_CODE` | **Ported, verified** for the code and the generic redirect form. Creating the record is storage. |
| provider form view | `views/payment_provider_views.xml` | `CREDENTIAL_FIELDS` | **Ported, verified** for the field names, labels, `required_if_provider`, live-mode requirement, widget, groups and `copy`. The view itself is a gap. |

### `payment.provider` (`models/payment_provider.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `code` selection | `20-22` | `PROVIDER_CODE`, `PROVIDER_NAME` | **Ported, verified**. |
| `iyzico_key_id`, `iyzico_key_secret` | `23-29` | `CREDENTIAL_FIELDS` | **Ported** for the field list; the ORM fields are out of scope. |
| `_get_supported_currencies` | `33-40` | `filterSupportedCurrencies` | **Ported, verified**: filters for iyzico, keeps another provider's list, preserves order and duplicates, custom list as input. |
| `_get_default_payment_method_codes` | `44-49` | `defaultPaymentMethodCodes` | **Ported, verified**: `card` for iyzico, the fallback otherwise. |
| `_build_request_url` | `53-62` | `buildRequestUrl` | **Ported, verified**: sandbox/live host, leading slash, absolute same-host endpoint, foreign host rejection, dot-segment rejection, query kept. |
| `_build_request_headers` | `64-82` | `buildRequestHeaders`, `generateRandomKey` | **Ported, verified** for the `IYZWSv2` authorization and `x-iyzi-rnd`; the 8-character alphabet is tested with an injected random source. `SystemRandom` is the caller's. |
| `_iyzico_calculate_signature` | `84-99` | `calculateSignature` | **Ported, verified** against Odoo's own `test_signature_calculation_for_outgoing_data` vector and two Python-computed vectors (non-ASCII/control characters, nested values and insertion order). |
| `_parse_response_error` | `101-105` | `parseResponseError` | **Ported, verified**: message, missing/null and non-string. `response.json()` is the caller's. |
| `_parse_response_content` | `107-120` | `parseResponseContent` | **Ported, verified** for the success/rejection decision and its error message. Odoo raises `ValidationError` with a translated template; the caller builds it. |

### `payment.transaction` (`models/payment_transaction.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_specific_rendering_values` | `21-48` | `buildRenderingValues` | **Ported, verified** for the success branch: `api_url`, `http_method`, `url_params`. The API call, the `ValidationError` catch and `_set_error` are gaps. |
| `_iyzico_prepare_cf_initialize_payload` | `50-95` | `prepareCfInitializePayload` | **Ported, verified** against `test_no_item_missing_from_cf_initialize_payload`: every request key, the dummy basket item, buyer identity number, locale, callback URL, and additionally a base URL with a path and a reserved-character reference. |
| `_apply_updates` | `99-139` | `planApplyUpdates`, `resolvePaymentMethodCode`, `paymentStatusOutcome` | **Ported, verified** for the provider reference, card brand (`mastercard`, `amex`), bank transfer, unmapped brand, pending, done, failure and unknown status. The ORM writes and `_set_*` calls are the caller's. |
| `_extract_amount_data` | `141-146` | `extractAmountData` | **Ported, verified**: price and currency, missing values as null. |

### Controllers (`controllers/main.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `iyzico_return_from_payment` | `26-46` | `planRedirectNotification` | **Ported, verified** for the token decision (process with `tx_ref`, default '', or ignore); the route, logging and redirect are gaps. |
| `iyzico_webhook` | `49-65` | `planWebhookNotification` | **Ported, verified** for the token decision and `paymentConversationId`; the JSON request and empty acknowledgement are gaps. |
| `_verify_and_process` | `67-96` | `paymentDetailLocale`, `paymentDetailPayload`, `isBasketReferenceVerified` | **Ported, verified** for the tr_TR/en locale, the detail request body and the basket-reference check behind `Forbidden`. The transaction search, sudo, API request, `_record` and exception handling are gaps. |

### Supporting helpers outside the addon

| Odoo or Python helper | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `odoo.tools.urls.urljoin` | `odoo/tools/urls.py:20-81` | private, behind `buildRequestUrl` and the callback URL | **Ported, verified** indirectly: path merge and slash normalization (callback URL), same-host absolute endpoints, foreign host and dot segments. Malformed percent escapes are a known edge below. |
| `payment.utils.split_partner_name` | `addons/payment/utils.py:231-242` | `splitPartnerName` | **Ported, verified**: multi-word, single-word, Python whitespace and empty names. |
| `payment.utils.extract_url_params` | `addons/payment/utils.py:97-110` | private, behind `buildRenderingValues` | **Ported, verified**: blank values dropped like `parse_qsl`, last duplicate wins. |
| `werkzeug.urls.url_encode` | `payment_transaction.py:58` | private `quotePlus`, behind the callback URL | **Ported, verified**: space as `+`, reserved characters percent-encoded. |
| Python `json.dumps` | `payment_provider.py:95` | private `pythonJsonDumps`, behind `calculateSignature` | **Ported, verified** through the signature vectors: `', '`/`': '` separators, insertion order, ensure_ascii escapes, control characters. |
| `payment.provider._get_pm_from_code` | `addons/payment/models/payment_provider.py:1256-1273` | `resolvePaymentMethodCode` | **Ported, verified**: the generic-to-specific mapping is inverted before the lookup, as Odoo does. |

## Gaps

- The `payment` addon itself is not ported: `payment.provider`,
  `payment.transaction`, `payment.method` and their `_send_api_request`,
  `_record`, `_set_pending`/`_set_done`/`_set_error`, `_search_by_reference`
  and redirect-form infrastructure are all absent.
- No models, tables, ORM fields, records or migrations: the provider fields,
  payment method records and provider record stay with the caller.
- No HTTP controllers, routes, session flags, CSRF handling, redirects or JSON
  responses.
- No API client: building a real request (URL, headers, body) and handling its
  response are wired by the caller; only the pure pieces are ported.
- No views, QWeb redirect form, assets, manifest behavior, `post_init_hook` /
  `uninstall_hook` (`setup_provider` / `reset_payment_provider`) or
  translations (`i18n/`).
- No logging: Odoo's warnings for a missing token or an invalid status are
  represented by plan fields (`reason`, `unknownStatus`).
- `static/description` images are not ported.

## Verified versus unknown

**Verified** by `packages/addon-payment-iyzico/tests/` (67 tests across five
files): the constants and data selection maps, currency filtering, default
payment methods, response parsing, the HMAC signature and authorization header,
request URLs, the checkout-form payload, rendering values, payment method
resolution, status outcomes, the update plan, amount extraction and the
return/webhook notification plans. Expected values are transcribed from the
Odoo source and its named tests; two signature vectors were computed with
Python's `json.dumps` and `hmac`.

**Unknown**: there is no differential run against a live Odoo or Iyzico. Number
formatting inside the signed JSON differs from Python for integral floats and
some exponents (JavaScript formatting), so a payload containing such numbers
signs consistently with the JavaScript body but not necessarily with a
Python-formatted one. Malformed percent-escapes in a URL are not decoded like
Python's strict `unquote`. The `payment` addon's HTML form extraction, the
`_send_api_request` response shape and the transaction amount type are not
established here.

## Intentional differences

- Odoo `False`/`None` become `null`; Python sets become `ReadonlySet`; Odoo
  recordsets and ORM fields become plain values.
- The controller and transaction methods return plans instead of writing to
  records; messages are English, the source of Odoo's translated strings.
- Total functions where Odoo raises: an empty partner name returns two empty
  names (Odoo `IndexError`), a missing webhook `paymentConversationId` returns
  '' (Odoo `KeyError`), and a card type with a null association returns ''
  (Odoo `AttributeError`).
- `extractAmountData` keeps only number/string price and string currency;
  Odoo passes any JSON value through.