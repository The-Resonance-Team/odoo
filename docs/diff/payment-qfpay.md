# Payment QFPay

## Scope

Odoo 20 `payment_qfpay` is the QFPay payment provider for the Hong Kong
market. `const.py` holds the routes, supported currencies, payment method
mappings, SDK configuration and status mapping; `models/payment_provider.py`
holds the request URL, headers, MD5 signature and response parsing;
`models/payment_transaction.py` builds the payment intent, extracts QFPay
payment data and computes the transaction update; `controllers/main.py`
handles the return URL and the signed webhook; and the frontend
(`static/src/`) loads the QFPay Element SDK inside an OWL dialog.

The rewrite lives in `packages/addon-payment-qfpay`: one root entry point,
`index.ts`, with the implementation private under `lib/`. Tests import only the
root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/payment_qfpay/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-payment-qfpay`; it does not mean the
ORM wiring, HTTP endpoint, browser integration or translation around it is
ported. "Ported, verified" additionally means a test in
`packages/addon-payment-qfpay/tests/` asserts the behavior.

## Method mapping

### `const.py`

| Odoo 20 name | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PAYMENT_RETURN_ROUTE`, `WEBHOOK_ROUTE` | `6-7` | `PAYMENT_RETURN_ROUTE`, `WEBHOOK_ROUTE` in `lib/const.ts` | **Ported, verified**: the return URL and webhook URL are asserted in `tests/intent.test.ts`. |
| `SUPPORTED_CURRENCIES` | `10-23` | `SUPPORTED_CURRENCIES` | **Ported, verified**: all 13 entries are asserted, and `getSupportedCurrencies` filters by them, in `tests/provider.test.ts`. |
| `DEFAULT_PAYMENT_METHOD_CODES` | `26-34` | `DEFAULT_PAYMENT_METHOD_CODES`, `getDefaultPaymentMethodCodes` | **Ported, verified**: `tests/provider.test.ts` asserts the seven codes. |
| `PAYMENT_METHODS_MAPPING` | `37-45` | `PAYMENT_METHODS_MAPPING`, `paymentTypeCode` | **Ported, verified**: `tests/intent.test.ts` asserts `card` to `802801`, and `tests/updates.test.ts` asserts the inverse lookup. |
| `PAYMENT_METHODS_SDK_MAPPING` | `48-56` | `PAYMENT_METHODS_SDK_MAPPING`, `sdkPickerType` | **Ported, verified**: `tests/intent.test.ts` asserts `card` to `VisaMasterCardPayment`. |
| `SDK_CONFIG` | `59-69` | `SDK_CONFIG`, `sdkConfig` | **Ported, verified**: `tests/intent.test.ts` asserts the test environment and the processing values spread it. |
| `HANDLED_WEBHOOK_EVENTS` | `72` | `HANDLED_WEBHOOK_EVENTS`, `isHandledWebhookEvent` | **Ported, verified**: `tests/controller.test.ts` asserts `payment` is handled and `refund` is not. |
| `PAYMENT_STATUS_MAPPING` | `76-82` | `PAYMENT_STATUS_MAPPING`, `paymentStatusForCode` | **Ported, verified**: `tests/updates.test.ts` asserts one code of every bucket. |

### `models/payment_provider.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `code` selection add and `ondelete` | `15` | `PROVIDER_CODE_SELECTION`, `PROVIDER_CODE_ONDELETE` | **Ported, verified**: `tests/provider.test.ts` asserts both maps. The ORM field is out of scope. |
| `qfpay_app_code`, `qfpay_app_key` fields | `17-20` | `QFPAY_PROVIDER_FIELDS` | **Ported, verified**: `tests/provider.test.ts` asserts the field names and the app key group. Field storage and the view are out of scope. |
| `_get_supported_currencies` | `24-31` | `getSupportedCurrencies` | **Ported, verified**: `tests/provider.test.ts`. |
| `_check_currency_is_supported` | `35-45` | `checkCurrencyIsSupported` | **Ported, verified**: both English messages and the valid case in `tests/provider.test.ts`. |
| `_get_default_payment_method_codes` | `49-54` | `getDefaultPaymentMethodCodes` | **Ported, verified**: QFPay returns its set, another provider returns null (super) in `tests/provider.test.ts`. |
| `_qfpay_calculate_signature` | `57-78` | `calculateSignature`, `signingString` | **Ported, verified**: both Odoo test vectors, `B8414E0AE7D243FF303D198BAE218195` for API data and `5ED34AB65B1BD6B38F0C5E585C003F08` for the webhook body, in `tests/signature.test.ts`. |
| `_build_request_url` | `80-94` | `buildRequestUrl` | **Ported, verified**: live and test hosts in `tests/provider.test.ts`. |
| `_build_request_headers` | `96-104` | `buildRequestHeaders` | **Ported, verified**: app code, the Odoo signature vector and `MD5` in `tests/provider.test.ts`. |
| `_parse_response_error` | `106-112` | `parseResponseError` | **Ported, verified**: respmsg precedence and resperr fallback in `tests/provider.test.ts`. |
| `_parse_response_content` | `114-125` | `parseResponseContent` | **Ported, verified**: accepted `0000`, rejected with the parsed error, and the `None` formatting in `tests/provider.test.ts`. |

### `models/payment_transaction.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_reference` | `17-58` | `singularizeReferencePrefix`, `isReferenceLengthValid` | **Ported in part, verified**: the QFPay 128 character limit, the exact truncation and code-point slicing in `tests/reference.test.ts`. The prefix computation, NFKD normalization and sequence-number search belong to `payment` and are gaps. |
| `_get_specific_processing_values` | `60-108` | `buildPaymentIntentPayload`, `buildReturnUrl`, `buildProcessingValues`, `processPaymentIntentError` | **Ported in part, verified**: the complete processing values dict from `test_payment_transaction.py:34-57`, the intent payload, the return URL encoding, and the error text in `tests/intent.test.ts`. The API request, `_set_error` and the empty return are caller behavior. |
| `_qfpay_query_transaction_data` | `111-128` | `pickTransactionData` | **Ported in part, verified**: the first query entry and the empty result in `tests/updates.test.ts`. The request, the catch and the logging stay in the caller. |
| `_extract_reference` | `144-150` | `extractReference` | **Ported, verified**: `tests/updates.test.ts` (from `test_payment_transaction.py:23-26`). |
| `_apply_updates` | `152-191` | `applyUpdates`, `paymentStatusForCode`, `genericPaymentMethodCode` | **Ported in part, verified**: provider reference, payment method, every state bucket, the error message and the unknown-status error in `tests/updates.test.ts`. The ORM writes and `_set_*` calls stay in the caller. |
| `_extract_amount_data` | `193-205` | `extractAmountData`, `toMajorUnits` | **Ported, verified**: `{amount: 1111.11, currency_code: 'HKD'}` in `tests/updates.test.ts` (from `test_payment_transaction.py:28-32`). The currency record is reduced to its decimal places. |

### `controllers/main.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `qfpay_return_from_checkout` | `14-22` | `shouldQueryOnReturn` | **Ported in part, verified**: final states are skipped and other states queried in `tests/controller.test.ts` (from `test_processing_flows.py:33-45`). HTTP, the reference search and `_record` stay in the caller. |
| `qfpay_webhook` | `24-55` | `parseWebhookBody`, `isHandledWebhookEvent`, `verifySignature`, `webhookAction` | **Ported in part, verified**: body validation, handled types, signature outcomes, the reject/ignore/process decision and the unsupported-type and invalid-signature cases of `test_processing_flows.py` in `tests/controller.test.ts`. HTTP and the transaction search stay in the caller. |

### Frontend (`static/src/`)

| Odoo 20 method or property | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_prepareInlineForm` | `interactions/payment_form.js` | `prepareInlineFormFlow` | **Ported, verified**: QFPay selects the direct flow and another provider delegates, in `tests/payment-form.test.ts`. |
| `_processDirectFlow` | `interactions/payment_form.js` | `walletDialogProps`, `paymentErrorMessage` | **Ported in part, verified**: the dialog prop mapping and the error fallback in `tests/payment-form.test.ts`. The dialog service and the button state stay in the caller. |
| `QFPayWalletDialog` props | `qfpay_wallet_dialog/qfpay_wallet_dialog.js` | `WalletDialogProps` | **Ported, verified** through the `walletDialogProps` test. |
| `QFPayWalletDialog.setup` (SDK load, `QFpay.config`, wallet payment, destroy) | `qfpay_wallet_dialog/qfpay_wallet_dialog.js` | none | **Out of scope**: OWL lifecycle, `loadJS` and the global QFpay SDK are browser services. |

### Module hooks and data

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `pre_init_hook`, `post_init_hook`, `uninstall_hook` | `__init__.py:9-22` | none | **Out of scope**: data conversion, provider setup and reset. |
| Payment method records and images | `data/payment_method_data.xml` | none | **Gap**: storage records, country and currency links and images. |
| Payment provider record | `data/payment_provider_data.xml` | none | **Gap**: a storage record. |
| Provider form fields | `views/payment_provider_views.xml` | `QFPAY_PROVIDER_FIELDS` metadata | **Gap** for the view; the field list is ported as metadata. |
| Neutralization SQL | `data/neutralize.sql` | none | **Gap**: SQL. |
| Translations | `i18n/` | none | **Out of scope**: messages are returned in English. |

## Gaps

- **`payment` framework base**: `_compute_reference` sequence uniqueness and
  NFKD prefix normalization, `_get_pm_from_code` payment-method record lookup,
  `_record` and the `_set_done`/`_set_pending`/`_set_canceled`/`_set_error`
  writes, `_send_api_request`, `verify_signature` raising `Forbidden`, the
  `res.currency` record and `CURRENCY_MINOR_UNITS`.
- **Storage and UI**: `payment.provider` and `payment.method` records, the
  provider views, the QWeb dialog template, `neutralize.sql` and the
  translations.
- **Browser integration**: the QFpay global SDK, `loadJS`, the OWL dialog
  lifecycle and the payment form patch.
- **Hooks**: provider setup, reset and the pre-init data conversion.

## Unknown

- No differential run against Odoo. Expected values come from the Odoo tests
  under `addons/payment_qfpay/tests` and from the source.
- The `payment` test suite itself is not ported; the tests that drive the base
  transaction machinery are only used as expectation sources.

## Intentional differences

- Pure functions return decisions, plans and English messages instead of
  raising `ValidationError`, `Forbidden` or `BadRequest`; the caller maps them
  back to its own errors.
- Python `str()` is reproduced for booleans (`True`/`False`); an integral float
  becomes `'1'` instead of `'1.0'` because JavaScript has one number type.
- A missing `notify_type` is ignored, where Odoo raises `KeyError`.
- Frozensets and frozendicts become readonly arrays/records or fresh `Set`s;
  `Object.freeze` is shallow for the nested SDK config, which is frozen at both
  levels.
- The `assert` on `max_length` becomes a thrown `Error`.
- Signature comparison is best-effort constant time; JavaScript runtimes do not
  guarantee timing.