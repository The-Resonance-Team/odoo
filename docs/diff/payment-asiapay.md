# Payment AsiaPay

## Scope

Odoo 20 `payment_asiapay` is a payment provider addon (about 300 Python lines):
`models/payment_provider.py` (112), `models/payment_transaction.py` (139),
`controllers/main.py` (45) and the data tables in `const.py` (129). The rest
is presentation and configuration: views, data XML, `neutralize.sql` and
translations.

The rewrite lives in `packages/addon-payment-asiapay`: one root entry point,
`index.ts`, with `lib/const.ts` (the `const.py` tables),
`lib/provider.ts` (provider selections, URL, signature, currency constraint),
`lib/transaction.ts` (reference prefix, rendering values, payment data
extraction and state), `lib/payment-utils.ts` (the `payment` base helpers the
addon calls) and `lib/python.ts` private. Tests import only the root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/payment_asiapay/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-payment-asiapay` and unit-tested;
it does not mean the ORM wiring, HTTP routes, form rendering or translation
around it is ported. "Ported, verified" means an Odoo test assertion is
reproduced by a test in `packages/addon-payment-asiapay/tests`.

## Method mapping

### `payment.provider` (`models/payment_provider.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `code` selection with `asiapay` | `14-16` | `ASIAPAY_PROVIDER_CODE` | **Ported**: the selection value. The `ondelete="set default"` behavior is ORM. |
| `asiapay_brand` | `17-29` | `ASIAPAY_BRAND_SELECTION`, `ASIAPAY_PROVIDER_DEFAULTS` | **Ported**: the four values and labels, the paydollar default. Storage and `copy=False` are out of scope. |
| `asiapay_merchant_id` | `30-35` | `ASIAPAY_REQUIRED_FIELDS` | **Ported** as the required-field list. The Char field and its help text are out of scope. |
| `asiapay_secure_hash_secret` | `36-41` | `ASIAPAY_REQUIRED_FIELDS` | **Ported** as the required-field list; the `base.group_system` group is access control, out of scope. |
| `asiapay_secure_hash_function` | `42-50` | `SECURE_HASH_FUNCTION_SELECTION`, `ASIAPAY_PROVIDER_DEFAULTS` | **Ported**: the three values and labels, the sha1 default. |
| `_limit_available_currency_ids` | `53-70` | `validateAvailableCurrencies` | **Ported**: at most one currency, then the supported-code check, in Odoo's order, with the English messages. No Odoo test; evidence `tests/provider.test.ts`. The caller translates and raises. |
| `_get_default_payment_method_codes` | `76-82` | `getDefaultPaymentMethodCodes` | **Ported** for AsiaPay (`{'card'}`); `null` means the `payment` base result, which is a Gap. |
| `_asiapay_get_api_url` | `85-96` | `getApiUrl` | **Ported**: environment from `is_live`, unknown brand and the missing test bimopay URL fall back to paydollar. Evidence `tests/provider.test.ts`. |
| `_asiapay_calculate_signature` | `98-112` | `calculateSignature` | **Ported, verified**: Odoo's `test_signature_calculation_for_outgoing_data` and `test_signature_calculation_for_incoming_data` vectors, plus sha256/sha512 and Python `str` formatting. A missing key throws instead of `KeyError`. |

### `payment.transaction` (`models/payment_transaction.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_reference` | `18-47` | `computeAsiapayReferencePrefix` | **Ported, verified** for the prefix decision: Odoo's `test_reference_is_singularized`, `test_reference_is_computed_based_on_document_name` and `test_reference_is_stripped_at_max_length` are reproduced with a frozen UTC date. The sequence-number search and the ASCII normalization of the base method are Gaps. |
| `_get_specific_rendering_values` | `48-82` | `getRenderingValues` | **Ported, verified** for the values and their form order: Odoo's `test_no_item_missing_from_rendering_values` (with the real signature instead of a patched one) and the `expected_input_keys` of `test_no_input_missing_from_redirect_form`. The base URL join, the redirect form HTML and the currency recordset are the caller's. |
| `_extract_reference` | `84-88` | `extractReference` | **Ported**: `payment_data.get('Ref')`, absent or null becomes `null`. Evidence `tests/transaction.test.ts`. |
| `_apply_updates` | `90-129` | `applyPaymentDataUpdates` | **Ported, verified** for the success branch (`test_apply_updates_confirms_transaction`). The error, unknown-success-code, missing-code and `payMethod` reverse-mapping branches are ported from the source with tests. The ORM writes (`provider_reference`, `payment_method_id`, `_set_done`, `_set_error`) and the warning log stay in the caller. |
| `_extract_amount_data` | `131-139` | `extractAmountData` | **Ported**: `float(Amt)` and the provider's single currency name. A missing or non-numeric amount throws like `float()`. Evidence `tests/transaction.test.ts`. |

### `AsiaPayController` (`controllers/main.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_return_url` | `13` | `ASIAPAY_RETURN_URL` | **Ported** constant. |
| `_webhook_url` | `14` | `ASIAPAY_WEBHOOK_URL` | **Ported** constant. |
| `asiapay_return_from_checkout` | `16-24` | none | **Out of scope**: an HTTP redirect that deliberately ignores the payment data. The decision is "always /payment/status", with no pure state. |
| `asiapay_webhook` | `26-45` | `verifySignature`, `extractReference` | **Partly ported**: the signature check decision and the reference extraction are ported; the HTTP route, the `_search_by_reference` ORM search, `_record` and the `'OK'` acknowledgement are Gaps. |

### `const.py`

| Odoo 20 table | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `API_URLS` | `3-16` | `API_URLS` | **Ported**: every URL; the test environment has no bimopay entry. Evidence `tests/const.test.ts` and `getApiUrl` tests. |
| `CURRENCY_MAPPING` | `18-45` | `CURRENCY_MAPPING`, `getCurrencyCode` | **Ported**: all 22 entries; an unknown currency throws instead of `KeyError`. Evidence `tests/const.test.ts`, `tests/provider.test.ts`. |
| `LANGUAGE_CODES_MAPPING` | `47-62` | `LANGUAGE_CODES_MAPPING`, `getLanguageCode` | **Ported**: all 11 entries and the country-prefix fallback. Evidence `tests/payment-utils.test.ts`. |
| `DEFAULT_PAYMENT_METHOD_CODES` | `64-65` | `DEFAULT_PAYMENT_METHOD_CODES` | **Ported**: `{'card'}` as a frozen array. |
| `PAYMENT_METHODS_MAPPING` | `67-124` | `PAYMENT_METHODS_MAPPING`, `getGenericPaymentMethodCode` | **Ported**: every entry; the reverse mapping keeps the last generic key for the duplicated PayMaya, ZIPPAY and TMB values, like Python's dict comprehension. |
| `SIGNATURE_KEYS` | `126-129` | `SIGNATURE_KEYS` | **Ported**: both ordered key lists, which fix the signing string. |
| `SUCCESS_CODE_MAPPING` | `131-132` | `SUCCESS_CODE_MAPPING` | **Ported**: done `('0',)`, error `('1',)`. |

### `payment` base helpers called by the addon

| Odoo 20 function | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `singularize_reference_prefix` | `payment/utils.py:116-149` | `singularizeReferencePrefix` | **Ported, verified** through the three Odoo reference tests; UTC datetime, code-point slicing, and an error for a too-short `maxLength`. |
| `get_language_code` | `payment/utils.py:194-212` | `getLanguageCode` | **Ported**: exact tag, country prefix, then the fallback key; `null` where Python returns `None`. |
| `verify_signature` | `payment/utils.py:248-263` | `verifySignature` | **Ported**: missing, invalid and valid decisions with a timing-safe comparison. Odoo raises `Forbidden`; the caller maps the value. |
| `_find_available_providers` currency filter | `payment/models/payment_provider.py:728-741` | `isProviderAvailableForCurrency` | **Ported, verified**: Odoo's `test_not_available_for_unsupported_currencies` (AFN is not the provider's EUR) is reproduced as a pure filter; the provider search and report are the caller's. |
| `_get_pm_from_code` mapping half | `payment/models/payment_provider.py:1256-1273` | `getGenericPaymentMethodCode` | **Ported**: the reverse of the provider mapping, unknown codes kept. The `payment_method_ids` recordset filter is the caller's. |

## Gaps

- The `payment` addon itself is not ported. Only the three base utilities the
  AsiaPay code calls (`singularize_reference_prefix`, `get_language_code`,
  `verify_signature`) are included; the base `payment.provider` and
  `payment.transaction` behavior is not.
- The base `_compute_reference` sequence-number search, the ASCII
  normalization of the prefix and the collision handling are storage-backed
  and stay in the caller. `computeAsiapayReferencePrefix` stops at the
  singularized 35-character prefix.
- `payment.provider` and `payment.transaction` recordsets, fields, constraints
  and onchange wiring: only their pure decisions are ported.
- `_search_by_reference`, `_record`, `_set_done` and `_set_error`: the ORM
  writes of the webhook and update flow.
- The HTTP routes (`asiapay_return_from_checkout`, `asiapay_webhook`), the
  request/response objects and the `'OK'` acknowledgement.
- The redirect form HTML rendering (QWeb template) and the browser POST; only
  the `api_url` and `url_params` it consumes are ported.
- `urljoin(base_url, _return_url)` (`odoo/tools/urls.py`) is not ported; the
  absolute return URL is an input of `getRenderingValues`.
- The payment logger, the translated messages (`env._`) and the
  `ValidationError`/`Forbidden` exception types; the port returns English
  strings or throws `Error`.
- Views (`payment_provider_views.xml`), data XML
  (`payment_method_data.xml`, `payment_provider_data.xml`),
  `neutralize.sql`, `i18n/` and the `post_init_hook`/`uninstall_hook`
  (`setup_provider`, `reset_payment_provider`).

## Unknown

- Python `str` is reproduced for `None`, booleans, numbers and strings in the
  signature; a `Decimal` amount can format differently from a JS number
  (e.g. `Decimal('1111.1100000000001')` keeps its digits).
- `float()` parsing is approximated with `Number()`: Python rejects
  `'0x10'` where JS reads 16, and both accept surrounding whitespace. No
  differential run against Odoo.
- The AsiaPay documentation behind the signature and the success codes is not
  exercised against the real gateway; the port trusts the Odoo source.

## Intentional differences

- Recordsets and ORM fields are plain input objects; Python `None` is `null`.
- Functions return decisions, English messages or thrown `Error`s instead of
  raising Odoo exceptions, writing records or logging.
- The current datetime is a `Date` parameter (formatted as UTC) instead of
  `fields.Datetime.now()`, so tests are deterministic.
