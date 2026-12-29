# Payment Buckaroo

## Scope

Odoo 20 `payment_buckaroo` is the Buckaroo payment provider. The Python side
is `const.py` (50 lines), `models/payment_provider.py` (98 lines),
`models/payment_transaction.py` (105 lines), `controllers/main.py` (81 lines)
and the post-install/uninstall hooks. The rest of the addon is data XML, views,
translations and icons.

The rewrite lives in `packages/addon-payment-buckaroo`: one root entry point,
`index.ts`, with `lib/const.ts` (constants and selection maps),
`lib/signing.ts` (the SHA-1 digital signature), `lib/python.ts` (private
Python-semantics helpers), provider decisions in `lib/provider.ts`,
transaction decisions in `lib/transaction.ts` and controller decisions in
`lib/controller.ts`. Tests import only the root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/payment_buckaroo/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-payment-buckaroo` and unit-tested;
it does not mean the ORM models, HTTP routes, data or rendering around it is
ported.

## Method mapping

### `const.py`

| Odoo 20 constant | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `DEFAULT_PAYMENT_METHOD_CODES` | `4` | `DEFAULT_PAYMENT_METHOD_CODES` | **Ported, verified**: `{'card'}` as a sorted-independent list. `tests/provider.test.ts`. |
| `PAYMENT_METHODS_MAPPING` | `10-34` | `PAYMENT_METHODS_MAPPING`, `resolvePaymentMethodCode` | **Ported, verified**: all 23 entries; the reverse lookup is what `_get_pm_from_code` does with the mapping. `tests/provider.test.ts`, `tests/transaction.test.ts`. |
| `STATUS_CODES_MAPPING` | `39-45` | `STATUS_CODES_MAPPING`, `getTransactionState`, `getStatusErrorMessage` | **Ported, verified**: every bucket and code, including the error messages of the three `_set_error` branches. `tests/provider.test.ts`, `tests/transaction.test.ts`. |
| `SUPPORTED_CURRENCIES` | `50` | `SUPPORTED_CURRENCIES`, `getSupportedCurrencies` | **Ported, verified**: all eight ISO codes. `tests/provider.test.ts`. |

### `payment.provider` (`models/payment_provider.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `code` selection (`buckaroo`/`Buckaroo`) | `15-17` | `PROVIDER_CODE`, `PROVIDER_NAME` | **Ported** as values; the selection field and its `ondelete` are storage (**Gap**). No Odoo test; `tests/provider.test.ts` checks the provider decisions keyed by the code. |
| `buckaroo_website_key` | `18-23` | `RenderingValuesInput.websiteKey` | **Gap**: ORM field storage, required-if-provider and copy flags. Its value is an input of the ported redirect values. |
| `buckaroo_secret_key` | `24-29` | `RenderingValuesInput.secretKey` | **Gap**: ORM field storage, required-if-provider, copy and group. Its value is an input of the ported signature. |
| `_get_supported_currencies` | `33-40` | `getSupportedCurrencies` | **Ported, verified**: filters the currency names against the eight supported codes; another provider returns null so the caller keeps `super()`. `tests/provider.test.ts`. |
| `_get_default_payment_method_codes` | `44-49` | `getDefaultPaymentMethodCodes` | **Ported, verified**: `{'card'}` for Buckaroo, null otherwise. `tests/provider.test.ts`. |
| `_buckaroo_get_api_url` | `53-64` | `getApiUrl` | **Ported, verified**: the live and test checkout URLs. `tests/provider.test.ts`. |
| `_buckaroo_generate_digital_sign` | `66-98` | `generateDigitalSign` | **Ported, verified**: incoming values are URL-decoded and `brq_signature` dropped; only `add_`/`brq_`/`cust_` keys are signed; lower-cased sort; `v or ''`; secret appended; SHA-1 hex. Odoo `test_signature_is_computed_based_on_lower_case_data_keys` and `test_compute_signature_returns_correct_signature` vectors reproduced in `tests/provider.test.ts`. |

### `payment.transaction` (`models/payment_transaction.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_specific_rendering_values` | `16-45` | `getSpecificRenderingValues`, `cultureFromLang` | **Ported, verified**: the four shared return URLs, culture from the partner language, the signature, and `api_url`; another provider returns null. Odoo `test_redirect_form_values` expected inputs (including `Brq_signature = dacc220c...`) reproduced in `tests/transaction.test.ts`. |
| `_extract_reference` | `48-52` | `extractReference` | **Ported, verified**: returns `brq_invoicenumber` or null; the non-Buckaroo `super()` call stays with the caller. `tests/transaction.test.ts`. |
| `_apply_updates` | `54-96` | `planApplyUpdates`, `getStatusCode`, `getTransactionState`, `getStatusErrorMessage`, `resolvePaymentMethodCode` | **Ported** as a decision plan: missing transaction keys, first comma-separated key, mapped payment method, status code and state, error message. The `_set_*` writes and `_record` are **Gap**. Odoo `test_feedback_processing` code `2` → error reproduced in `tests/transaction.test.ts`. |
| `_extract_amount_data` | `98-104` | `extractAmountData` | **Ported, verified**: `float(brq_amount)` and `brq_currency`; a missing amount throws like `float(None)`. `tests/transaction.test.ts`. |

### `BuckarooController` (`controllers/main.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_return_url`, `_webhook_url` | `15-16` | `RETURN_URL`, `WEBHOOK_URL` | **Ported, verified** as constants; no Odoo test, `tests/controller.test.ts` asserts both URLs and the redirect-values test builds its return URL from `RETURN_URL`. |
| `buckaroo_return_from_checkout` | `18-45` | none | **Gap**: HTTP route, transaction search, `_record` and redirect. Its pure steps are `normalizeDataKeys`, `generateDigitalSign` (incoming) and `checkSignature`. |
| `buckaroo_webhook` | `47-68` | none | **Gap**: HTTP route, transaction search and `_record`. Same pure steps as the return route. |
| `_normalize_data_keys` | `70-81` | `normalizeDataKeys` | **Ported, verified**: lower-cases every key, later duplicates win, the input is not mutated. Odoo tests call it on both payment data dicts; `tests/controller.test.ts`. |

### Hooks and data

| Odoo 20 piece | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `post_init_hook`, `uninstall_hook` | `__init__.py:7-14` | none | **Gap**: `setup_provider`/`reset_payment_provider` are ORM and registry work. |
| Payment method and provider records | `data/payment_method_data.xml`, `data/payment_provider_data.xml` | none | **Gap**: stored records, images, countries and currencies. The provider's default method code is ported. |
| Neutralize script | `data/neutralize.sql` | none | **Gap**: a SQL update of the stored keys. |
| Views, translations, icons | `views/`, `i18n/`, `static/description/` | none | **Out of scope**: presentation and assets. The addon has no JavaScript of its own. |

## Gaps

- The `payment` addon itself (`payment.provider`, `payment.transaction`,
  `payment.method`, its controllers and utils) is not ported in this repo.
  This package holds the Buckaroo-specific pure decisions and no ORM model.
- Provider field storage: `buckaroo_website_key`, `buckaroo_secret_key`, the
  `code` selection entry with `ondelete`, `required_if_provider`, `copy` and
  the group restriction.
- Controller HTTP routes, request handling, transaction search by reference,
  signature rejection (Forbidden), `_record` and the redirect to
  `/payment/status`.
- Transaction writes: `provider_reference`, `payment_method_id` and the
  `_set_pending`/`_set_done`/`_set_canceled`/`_set_error` state machine.
- All data records (payment methods, brands, provider), the neutralize SQL,
  the manifest and the post-install/uninstall hooks.
- Views, translations, icons and the payment method images.

## Unknown

- No differential run against Odoo. Expected signatures come from the Odoo
  tests; the Odoo test vectors reproduce exactly, but no Buckaroo sandbox was
  called.
- `unquote_plus` invalid-percent and invalid-UTF-8 edge cases: the port
  decodes each escape run with `TextDecoder` replacement, Python decodes the
  byte stream with `errors='replace'`. They agree on valid input; exotic
  malformed input is not verified.
- Python float `repr` for extreme magnitudes: integral amounts get the
  trailing `.0`, but the exponent thresholds (>= 1e16, <= 1e-5) and exponent
  padding may differ from Python. Ordinary payment amounts are verified.
- `int()` accepts underscores and surrounding whitespace; the port trims but
  rejects underscores. `float()` likewise differs for some exotic strings.
- `_get_pm_from_code` also filters the provider's payment methods by code;
  only the mapping half is ported, the recordset lookup stays with the caller.

## Intentional differences

- Recordsets and ORM fields are plain input objects; `None`/`False` are
  `null`; record ids are numbers.
- Non-Buckaroo delegation is expressed by returning `null` from the ported
  decision instead of calling `super()`.
- Messages are returned in English, the source of Odoo's translated strings;
  translation happens in the caller.
- `_apply_updates` returns a plan instead of writing the transaction.
- Numbers interpolated in the signature are treated as Python floats, because
  the Odoo amount is a float field.
