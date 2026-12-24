# payment_mollie

Pure `payment_mollie` behavior lives in `packages/addon-payment-mollie` and is
exported from `@odoo/addon-payment-mollie`. One root entry point, `index.ts`,
exposes the constants, the provider request helpers, the payment payload and
payment data decisions and the controller's pure decisions; `lib/` holds the
implementation and is private. Tests import only the entry point.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/payment_mollie/` unless another path is given), and
line numbers are that checkout's.

**Ported, verified** below means the unit tests in
`packages/addon-payment-mollie/tests` assert the behavior derived from the
cited source; it is not a differential claim against a running Odoo.
**Ported in part** means the pure part is ported and tested while the named
surrounding behavior stays with the caller. **Out of scope** means no pure
behavior was ported.

## Scope

The addon is a `payment` provider integration: `const.py` (76 lines),
`models/payment_provider.py` (80), `models/payment_token.py` (10),
`models/payment_transaction.py` (229), `controllers/main.py` (81),
`__init__.py` hooks, the payment method/provider data XML, one view,
`neutralize.sql`, translations and icons. There is no JavaScript behavior
in the addon: `static/` holds only the description icons.

The package imports nothing but `@odoo/pkg-tax` (`floatRepr`, the Python
`%.*f` formatting), so it is in **Tier 1** of `.dependency-cruiser.cjs`: it
imports no other addon.

Helpers the addon calls from the `payment` addon are ported here because that
addon has no package in this monorepo yet: `format_partner_address`,
`split_partner_name`, `extract_url_params` and `odoo.tools.urls.urljoin`.
`CURRENCY_MINOR_UNITS` is not ported (see Gaps).

## Method mapping

### `const.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `SUPPORTED_LOCALES` | `const.py:5-27` | `SUPPORTED_LOCALES` in `lib/constants.ts` | **Ported, verified**: all 21 locales in Odoo's order. Evidence: `tests/constants.test.ts`. |
| `SUPPORTED_CURRENCIES` | `const.py:32-63` | `SUPPORTED_CURRENCIES` in `lib/constants.ts` | **Ported, verified**: all 30 ISO 4217 codes in Odoo's order. Evidence: `tests/constants.test.ts`. |
| `DEFAULT_PAYMENT_METHOD_CODES` | `const.py:66` | `DEFAULT_PAYMENT_METHOD_CODES` in `lib/constants.ts` | **Ported, verified**: Odoo's one-element set becomes a one-element array. Evidence: `tests/constants.test.ts`. |
| `PAYMENT_METHODS_MAPPING` | `const.py:69-76` | `PAYMENT_METHODS_MAPPING` in `lib/constants.ts` | **Ported, verified**: all seven generic-to-Mollie pairs. Evidence: `tests/constants.test.ts`. |

### `models/payment_provider.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `code` selection addition and `ondelete` | `:15-17` | `PROVIDER_CODE` in `lib/constants.ts` | **Out of scope** for storage: the ORM field, its label and the ondelete mapping. The added value `mollie` is ported as a constant. Evidence: `tests/constants.test.ts`. |
| `mollie_api_key` | `:18-24` | `RequestHeaderInput.apiKey` in `lib/provider.ts` | **Out of scope** for storage (`required_if_provider`, `copy`, `groups`). The key is a plain input of `buildRequestHeaders`. Evidence: `tests/provider.test.ts`. |
| `_compute_feature_support_fields` | `:28-31` | `supportsTokenization` in `lib/provider.ts` | **Ported, verified**: true for `mollie`; other providers keep the base compute. Evidence: `tests/provider.test.ts`. |
| `_get_supported_currencies` | `:33-40` | `filterSupportedCurrencies` in `lib/provider.ts` | **Ported, verified**: for `mollie`, keep the names in `SUPPORTED_CURRENCIES` preserving order; another provider gets the list unchanged. Evidence: `tests/provider.test.ts`. |
| `_get_default_payment_method_codes` | `:44-50` | `getDefaultPaymentMethodCodes` in `lib/provider.ts` | **Ported, verified**: `card` for `mollie`, the base codes otherwise. Evidence: `tests/provider.test.ts`. |
| `_build_request_url` | `:54-58` | `buildRequestUrl` in `lib/urls.ts` | **Ported, verified**: the API root joined with the stripped endpoint, plus the base `urljoin` behavior. Evidence: `tests/provider.test.ts`, `tests/urls.test.ts`. |
| `_build_request_headers` | `:60-72` | `buildRequestHeaders` in `lib/provider.ts` | **Ported, verified**: the four headers and the user-agent string; the module and Odoo versions are inputs. Evidence: `tests/provider.test.ts`. |
| `_parse_response_error` | `:74-79` | `parseResponseError` in `lib/provider.ts` | **Ported, verified**: the JSON `detail`, an empty message when absent, and `null` for an explicit null like `dict.get`. Evidence: `tests/provider.test.ts`. |

### `models/payment_token.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `mollie_customer_id` | `payment_token.py:9` | `TokenValues.mollie_customer_id` in `lib/payment-data.ts` | **Out of scope** for storage (the Char field). The value read from payment data is ported in `extractTokenValues`. Evidence: `tests/payment-data.test.ts`. |

### `models/payment_transaction.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_specific_rendering_values` | `:19-47` | `getRenderingValues` in `lib/payment-data.ts` | **Ported in part, verified**: `api_url`, `http_method` `get` and `url_params` from the checkout URL. The `POST /payments` call, the `ValidationError` branch and the `provider_reference` write are out of scope. Evidence: `tests/payment-data.test.ts`. |
| `_mollie_prepare_payment_request_payload` | `:49-105` | `preparePaymentRequestPayload` in `lib/payload.ts` | **Ported, verified**: description, amount, locale fallback, method mapping, redirect/webhook URLs with `ref`, billing address, line amounts and the one-off/first/recurring branches (including dropping `method` for a token). Customer creation is caller-supplied. Evidence: `tests/payload.test.ts`. |
| `_mollie_create_customer` | `:107-118` | `prepareCustomerPayload` in `lib/payload.ts` | **Ported in part, verified**: the `{name, email}` request payload. The API call and the response id are out of scope. Evidence: `tests/payload.test.ts`. |
| `_mollie_prepare_billing_address_payload` | `:120-144` | `prepareBillingAddressPayload` in `lib/payload.ts` | **Ported, verified**: the split name and email always; street, postal code, city and country only when all four are set. Evidence: `tests/payload.test.ts`. |
| `_send_payment_request` | `:146-153` | `preparePaymentRequestPayload` | **Out of scope**: the API call and `_record`; the payload it builds is the ported function. |
| `_extract_reference` | `:155-160` | `extractReference` in `lib/payment-data.ts` | **Ported, verified**: `payment_data['ref']`. Evidence: `tests/payment-data.test.ts`. |
| `_apply_updates` provider reference | `:169` | none | **Out of scope**: writing `provider_reference` on the record. |
| `_apply_updates` payment method | `:172-178` | `resolvePaymentMethodCode` in `lib/payment-data.ts` | **Ported, verified**: a credit card uses the lowercased `cardLabel`, then the reverse of `PAYMENT_METHODS_MAPPING`, and an unknown code stays as-is. The ORM lookup and the `or existing method` fallback are out of scope. Evidence: `tests/payment-data.test.ts`. |
| `_apply_updates` payment state | `:181-198` | `getTransactionStatusUpdate` in `lib/payment-data.ts` | **Ported, verified**: pending/open, authorized, paid, expired/canceled/failed and the invalid-status error, with both messages. The `_set_*` writes and the info log stay with the caller. Evidence: `tests/payment-data.test.ts`. |
| `_extract_amount_data` | `:200-208` | `extractAmountData` in `lib/payment-data.ts` | **Ported, verified**: the amount as a float and the currency code; a missing value raises like `float(None)`. Evidence: `tests/payment-data.test.ts`. |
| `_extract_token_values` | `:210-228` | `extractTokenValues` in `lib/payment-data.ts` | **Ported, verified**: an empty dict without a mandate or customer, the mandate and customer values, and the last four card digits. The warning log stays with the caller. Evidence: `tests/payment-data.test.ts`. |

### `controllers/main.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_return_url`, `_webhook_url` | `:17-18` | `RETURN_URL`, `WEBHOOK_URL` in `lib/constants.ts` | **Ported, verified**: both route strings. Evidence: `tests/constants.test.ts`. |
| `mollie_return_from_checkout` | `:20-47` | none | **Out of scope**: the HTTP route, session flags, error logging and the redirect to the fixed `/payment/status`. |
| `mollie_webhook` | `:49-65` | `getWebhookResult` in `lib/controller.ts` | **Ported in part, verified**: the 503-on-failure versus empty-acknowledgement decision. The HTTP request/response objects are out of scope. Evidence: `tests/controller.test.ts`. |
| `_verify_and_process` | `:67-80` | `planPaymentVerification` in `lib/controller.ts` | **Ported in part, verified**: an unmatched transaction is ignored, otherwise the provider reference is fetched. The reference search, the API call and `_record` are out of scope. Evidence: `tests/controller.test.ts`. |

### Hooks, data and assets

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `post_init_hook` | `__init__.py:7-8` | none | **Out of scope**: `setup_provider` is ORM/data setup. |
| `uninstall_hook` | `__init__.py:11-12` | none | **Out of scope**: `reset_payment_provider` is ORM/data cleanup. |
| Payment method records | `data/payment_method_data.xml:1-461` | none | **Out of scope**: `payment.method` records, images, country/currency links and brand-to-primary links are configuration data, not pure behavior. The provider-level currency filter is ported. |
| Provider record | `data/payment_provider_data.xml:1-11` | `PROVIDER_CODE` | **Out of scope** for storage; the code value is ported as a constant. |
| Provider form view | `views/payment_provider_views.xml:1-22` | none | **Out of scope**: view arch and field widget. |
| `neutralize.sql` | `data/neutralize.sql:1-4` | none | **Out of scope**: database statement. |
| Translations and icons | `i18n/*.po`, `static/description/*` | none | **Out of scope**: messages are returned as English msgids and translated by the caller. |
| Manifest | `__manifest__.py:1-24` | none | **Out of scope**: module metadata and dependencies. |

Odoo test mapping: `test_payment_request_payload_values` (`tests/test_mollie.py:16-35`),
`test_payload_preparation_in_payment_with_tokenize` (`:37-51`),
`test_payload_preparation_in_payment_with_token` (`:53-68`),
`test_payload_preparation_in_oneoff_payment` (`:70-74`),
`test_extract_token_values_maps_fields_correctly` (`:76-92`),
`test_incomplete_billing_address_not_sent` (`:94-105`) and
`test_webhook_notification_confirms_transaction` (`:111-126`, the paid-to-done
mapping) are ported. The return/webhook HTTP tests (`:129-148`) assert
controller responses and are out of scope.

## Gaps

- **No `payment` addon package.** `payment_utils.split_partner_name`,
  `format_partner_address`, `extract_url_params` and `urljoin` are ported
  here; the amount formatting is shared from `@odoo/pkg-tax`. The rest of the
  `payment` framework (`_send_api_request`, `_record`, `_set_*`,
  `_search_by_reference`, `get_base_url`) stays with the caller.
- **`CURRENCY_MINOR_UNITS`** (`payment/const.py:262-539`) is not ported. The
  caller resolves the ISO 4217 minor units and passes them as
  `PaymentCurrency.minorUnits`; without them the currency's `decimalPlaces`
  is used, as Odoo's `dict.get` fallback does.
- **`_get_pm_from_code`** resolves a code to a `payment.method` record; the
  port returns the generic code only. The "or keep the current method"
  fallback is a write decision left to the caller.
- **Payment method data.** The method list, countries, currencies, images and
  brand hierarchy in `data/payment_method_data.xml` are not represented.
- **HTTP controller flow.** The routes, session handling, redirects, 503
  response and logging are not ported.
- **Token creation and `_record`.** The API calls that create customers and
  payments, and the writes that store their results, are not ported.

## Unknown

- No differential run against Odoo. Expected values come from the source and
  the addon's own tests.
- `split_partner_name` uses Python `str.split()`, which splits on Unicode
  whitespace; the port uses `\s+`. Exotic separators (for example U+001C) are
  not verified.
- `float()` accepts `nan`, `inf` and similar spellings; the port rejects a
  numeric string that `Number` parses as NaN. Non-finite amount values are
  not verified.
- `extract_url_params` decodes with `errors='replace'` in Odoo; the port
  leaves a percent-escape run that is not valid UTF-8 encoded instead of
  emitting U+FFFD.
- `urlsplit` strips some C0 control characters and removes tabs/newlines;
  the port's splitter does not. Normal URLs are unaffected.
- Amount formatting shares `pkg-tax` `floatRepr`; negative zero is not
  verified (`-0.0` formats as `0.00`, while Python's `%.2f` keeps `-0.00`).

## Intentional differences

- Recordsets and ORM fields are plain values: a many2one is `null` when unset
  (or a small object such as `{ code }`), and an unset Char is `''`.
- `PaymentSequence` is a discriminated union (`oneoff`, `first` with a
  customer id, `recurring` with customer and mandate ids) instead of the
  `token_id`/`tokenize` fields; the customer creation is supplied by the
  caller.
- `DEFAULT_PAYMENT_METHOD_CODES` is an array, not a set (one element, so
  order is moot).
- Internal result keys keep Odoo's names (`currency_code`, `provider_ref`,
  `mollie_customer_id`, `payment_details`) so they map one-to-one; the Mollie
  API payload keys are exactly Odoo's.
- `splitPartnerName` raises `RangeError` where Odoo raises `IndexError`.
- Messages are the English msgids; translation happens in the caller.