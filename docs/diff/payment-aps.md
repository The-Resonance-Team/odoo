# Payment APS

## Scope

Odoo 20 `payment_aps` is the Amazon Payment Services (PayFort) provider:
a `payment.provider` extension with four credential fields, a
`payment.transaction` extension for the redirect form and notification
processing, and two HTTP controllers. The Python is `const.py` (8 lines),
`models/payment_provider.py` (75), `models/payment_transaction.py` (122),
`controllers/main.py` (61) and the hooks in `__init__.py` (14); the rest is
data XML, one view, `neutralize.sql`, translations and the tests.

The rewrite lives in `packages/addon-payment-aps`: one root entry point,
`index.ts`, with all implementation private in `lib/`. Tests import only the
root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/payment_aps/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-payment-aps` and unit-tested; it
does not mean the ORM fields, controllers, redirect form, data files or
translations around it are ported.

## Method mapping

### `const.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PAYMENT_STATUS_MAPPING` | `5` | `PAYMENT_STATUS_MAPPING` | **Ported, verified**: 19 is pending, 14 is done in `transactionStatus`; `tests/transaction.test.ts`. |
| `DEFAULT_PAYMENT_METHOD_CODES` | `8` | `DEFAULT_PAYMENT_METHOD_CODES` | **Ported, verified**: the six codes for aps; `tests/provider.test.ts`. |

### `payment.provider` (`models/payment_provider.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `code` selection add and ondelete | `16-18` | `PROVIDER_SELECTION`, `PROVIDER_CODE` | **Ported** for the selection entry (`{ aps: 'Amazon Payment Services' }`, tested). The field, its `ondelete` and storage are out of scope. |
| `aps_merchant_identifier` | `19-24` | none | **Out of scope**: field storage, `required_if_provider`, `copy` and help text. The value is an input of `buildRedirectParams`. |
| `aps_access_code` | `25-31` | none | **Out of scope**: field storage and the system group. The value is an input of `buildRedirectParams`. |
| `aps_sha_request` | `32-37` | none | **Out of scope**: field storage. The value is the `shaRequest` input of `buildRedirectParams`. |
| `aps_sha_response` | `38-43` | none | **Out of scope**: field storage. The value is the response key input of `signatureKey`. |
| `_get_default_payment_method_codes` | `47-52` | `defaultPaymentMethodCodes` | **Ported, verified**: the APS set, null for another provider (Odoo's `super()`); `tests/provider.test.ts`. |
| `_aps_get_api_url` | `56-61` | `apiUrl` | **Ported, verified**: live and sandbox endpoints; `tests/provider.test.ts`. |
| `_aps_calculate_signature` | `63-75` | `calculateSignature`, `signatureKey` | **Ported, verified**: sorted `k=v` pairs minus `signature`, wrapped in the key, SHA-256 hex. Odoo's own `payment_data_signature` vector (`tests/common.py:27-55`, `test_processing_flows.py::test_compute_signature_returns_correct_signature`) is reproduced in `tests/signature.test.ts`. |

### `payment.transaction` (`models/payment_transaction.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_reference` | `18-38` | `referencePrefix`, `singularizeReferencePrefix` | **Ported, verified** for the APS override: any custom prefix is discarded and the singularized default is used. `test_payment_transaction.py::test_reference_contains_only_valid_characters` is the evidence for the `^[\w-]+$` assertion in `tests/reference.test.ts`. The base prefix sanitization, kwargs prefix and sequence numbering stay in `payment` (not ported). |
| `_get_specific_rendering_values` | `40-69` | `buildRedirectParams` | **Ported, verified** for the parameter values, their Odoo insertion order, the minor-unit amount, the uppercase method code and the signature. `test_no_item_missing_from_rendering_values` and `test_no_input_missing_from_redirect_form` are the Odoo evidence; `tests/transaction.test.ts` fixes the reference (Odoo's is generated) and asserts a recomputed signature. `urls.urljoin` is out of scope: `returnUrl` is an input. |
| `_extract_reference` | `71-76` | `extractReference` | **Ported, verified**: `merchant_reference`, null when absent and null for another provider (super delegation); `tests/transaction.test.ts`. |
| `_apply_updates` | `78-112` | `applyUpdatesPlan`, `transactionStatus`, `paymentMethodCode`, `invalidStatusMessage` | **Ported, verified** for the decisions: provider reference, lower-cased method code, pending/done/unsupported/missing state and the two error messages. `test_processing_payment_data_confirms_transaction` is the Odoo evidence for the done case; `tests/transaction.test.ts` covers the rest. The writes and the method record resolution are out of scope. |
| `_extract_amount_data` | `114-121` | `extractAmountData`, `toMajorCurrencyUnits` | **Ported, verified** for reading `amount` (default 0) and `currency`, and converting minor to major units. The currency decimal resolution (`CURRENCY_MINOR_UNITS` else `decimal_places`) stays with the caller; `tests/transaction.test.ts` and `tests/money.test.ts`. |

### Controllers (`controllers/main.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_return_url`, `_webhook_url` | `15-16` | `RETURN_URL_PATH`, `WEBHOOK_URL_PATH` | **Ported** as constants (`tests/provider.test.ts`). Routing is out of scope. |
| `aps_return_from_checkout` | `18-42` | `checkSignature` (signature decision only) | **Out of scope**: HTTP route, session flags, transaction search, `_record` and redirect. The pure signature decision is ported as `checkSignature` (from `payment/utils.py:248-263`); `tests/signature.test.ts`. |
| `aps_webhook` | `44-61` | `checkSignature` (signature decision only) | **Out of scope**: HTTP route, transaction search, `_record` and acknowledgement. Same signature decision and test. |

### Hooks and data

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `post_init_hook`, `uninstall_hook` | `__init__.py:5-13` | none | **Out of scope**: `setup_provider` / `reset_payment_provider` storage work. The default method set they activate is ported as `DEFAULT_PAYMENT_METHOD_CODES`. |
| Payment method records | `data/payment_method_data.xml` | none | **Out of scope**: records, images, country/currency links and sequence. |
| Provider record | `data/payment_provider_data.xml` | none | **Out of scope**: record and redirect form view link. |
| Provider form view | `views/payment_provider_views.xml` | none | **Out of scope**: view. |
| `neutralize.sql` | `data/neutralize.sql` | none | **Out of scope**: SQL. |

## Gaps

- **No `payment` addon in the rewrite.** Odoo's base-class behavior is not
  available, so overrides that call `super()` return `null` (or keep the
  caller's value) and the caller supplies the base result. Specifically not
  ported: `_compute_reference` sanitization, kwargs prefix and sequence
  numbering; `_get_specific_rendering_values` base values and the redirect
  form rendering; `_extract_reference` and `_extract_amount_data` base bodies;
  `_apply_updates` base body; `_get_default_payment_method_codes` base set.
- **No ORM.** Provider and transaction fields, recordsets, `_set_pending`,
  `_set_done`, `_set_error`, `_record`, `_search_by_reference` and the
  payment-method resolution are not ported.
- **No HTTP.** The two controllers, their routes, session flags, logging,
  redirect and acknowledgement are not ported. Their pure signature decision
  is.
- **URL joining.** `odoo.tools.urls.urljoin` is not ported; the caller passes
  the joined `returnUrl`.
- **Currency decimals.** `payment.const.CURRENCY_MINOR_UNITS` and the
  `res.currency.decimal_places` fallback are not ported; the caller resolves
  the decimal number and passes it to the money helpers.
- **Presentation.** Views, QWeb redirect form, assets, translations
  (`i18n/`), data XML and `neutralize.sql` are not ported.
- **No differential run against Odoo.** Expected values come from the source
  and Odoo's own test vectors (the signature vector is reproduced exactly; the
  rendering signature is recomputed with Python hashlib because Odoo's test
  reference is generated at runtime).

## Unknown

- Signature formatting of numbers: the port f-string-joins with JavaScript
  `String(value)`. HTTP payment data is all strings and the Odoo vector uses
  `1111.11`, which both languages render as `1111.11`; extreme floats (for
  example `1e21`) may format differently between Python and JavaScript.
- `float()` parsing: the port trims and uses `Number`, so `'inf'`, `'nan'`
  and numeric underscores may differ from Python. APS sends plain decimal
  strings.
- The `max_length` `assert` becomes a thrown `Error` (Odoo raises
  `AssertionError` without a message).

## Intentional differences

- Recordsets and ORM fields are plain input objects; Odoo `None` is `null`
  and Python sets are `ReadonlySet`.
- `singularizeReferencePrefix` takes an explicit `now: Date` and formats it
  in UTC, the timezone of `fields.Datetime.now()`.
- Messages are returned untranslated in English, the source of Odoo's
  translated strings; translation happens in the caller.
- A missing `response_message` renders as `None` in the error message, as
  Python's `%(reason)s` interpolation does.
