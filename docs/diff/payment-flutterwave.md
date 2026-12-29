# Payment Flutterwave

## Scope

Odoo 20 `payment_flutterwave` is the Flutterwave payment provider:
`models/payment_provider.py` (109 lines), `models/payment_transaction.py`
(211 lines), `models/payment_token.py` (11 lines), `controllers/main.py`
(91 lines), one JavaScript interaction
(`static/src/interactions/payment_form.js`, 25 lines), the constants in
`const.py` (43 lines), payment method/provider data XML, views, assets and
translations.

The rewrite lives in `packages/addon-payment-flutterwave`: one root entry
point, `index.ts`, with private implementation in `lib/` (`const`, `provider`,
`reference`, `payment-data`, `payloads`, `controller`, `payment-form`, and the
`url` join helper). Tests import only the root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/payment_flutterwave/` unless stated otherwise). Line
numbers are that checkout's.

"Ported, verified" means the pure body is in `addon-payment-flutterwave` and a
unit test asserts it; it does not mean the ORM wiring, the HTTP controller, the
QWeb form or the translations around it are ported.

## Method mapping

### `const.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `SUPPORTED_CURRENCIES` | `7-22` | `SUPPORTED_CURRENCIES` | **Ported, verified**: all 22 ISO codes in order. Evidence `tests/const.test.ts`. |
| `DEFAULT_PAYMENT_METHOD_CODES` | `33` | `DEFAULT_PAYMENT_METHOD_CODES` | **Ported, verified**: `{card}`. Evidence `tests/const.test.ts`. |
| `PAYMENT_METHODS_MAPPING` | `35` | `PAYMENT_METHODS_MAPPING` | **Ported, verified**: `bank_transfer → banktransfer`. Evidence `tests/const.test.ts`. |
| `PAYMENT_STATUS_MAPPING` | `38-43` | `PAYMENT_STATUS_MAPPING` | **Ported, verified**: the four buckets. Evidence `tests/const.test.ts`. |

### `payment.provider` (`models/payment_provider.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `code` selection | `17-18` | `PROVIDER_CODE`, `PROVIDER_SELECTION`, `PROVIDER_ON_DELETE` | **Ported, verified**: the `flutterwave`/`Flutterwave` label and the `set default` ondelete map. The field itself is storage. Evidence `tests/const.test.ts`. |
| `flutterwave_public_key`, `flutterwave_secret_key`, `flutterwave_webhook_secret` | `20-36` | `PROVIDER_KEY_FIELDS` | **Ported, verified**: names, `required_if_provider`, `copy=False` and the `base.group_system` group on the two secrets. Field storage is out of scope. Evidence `tests/const.test.ts`. |
| `_compute_feature_support_fields` | `41-44` | `featureSupportUpdates` | **Ported, verified**: tokenization is supported for Flutterwave and no feature is changed for another provider. The ORM compute and write are out of scope. Evidence `tests/provider.test.ts`. |
| `_get_supported_currencies` | `46-53` | `filterSupportedCurrencies` | **Ported, verified**: Flutterwave keeps only currencies in `SUPPORTED_CURRENCIES`, another provider passes everything through. Odoo test `test_available_for_unsupported_currencies` (AFN filtered out); `tests/provider.test.ts`. |
| `_get_default_payment_method_codes` | `57-62` | `defaultPaymentMethodCodes` | **Ported, verified**: `{card}` for Flutterwave, the base empty set otherwise. Evidence `tests/provider.test.ts`. |
| `_find_available_providers` | `67-84` | `filterValidationProviders` | **Ported, verified**: for validation transactions, Flutterwave providers are removed and reported with `available=False`, reason `validation_not_supported`. Odoo test `test_available_for_validation_transactions`; `tests/provider.test.ts`. The report dict and recordset are the caller's. |
| `_build_request_url` | `87-91` | `buildRequestUrl` (private `joinUrl`) | **Ported, verified**: `https://api.flutterwave.com/v3/` joined with the endpoint. The `odoo.tools.urls.urljoin` guards (absolute-URL check, dot segments) are ported in the private helper. Evidence `tests/provider.test.ts`. |
| `_build_request_headers` | `93-97` | `buildRequestHeaders` | **Ported, verified**: `Bearer <secret key>`. Evidence `tests/provider.test.ts`. |
| `_parse_response_error` | `99-103` | `parseResponseError` | **Ported, verified**: the JSON `message`, `''` when absent. Evidence `tests/provider.test.ts`. |
| `_parse_response_content` | `105-109` | `parseResponseContent` | **Ported, verified**: the JSON `data`; a missing key raises. Odoo test `test_parse_response_content`; `tests/provider.test.ts`. |

### `payment.token` (`models/payment_token.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `flutterwave_customer_email` | `9-11` | `TOKEN_FIELDS` | **Ported, verified**: one readonly field with its help text. Field storage is out of scope. Evidence `tests/const.test.ts`. |

### `payment.transaction` (`models/payment_transaction.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_reference` | `20-47` | `computeReferencePrefix`, `singularizeReferencePrefix` | **Ported, verified** for the Flutterwave branch: an empty prefix is computed by the hook and `or None`, then singularized with the UTC datetime. Odoo test `test_reference_is_singularized` (frozen 2011-11-02 12:00:21 → `tx-20111102120021`); `tests/reference.test.ts`. The base sequence suffix and the reference search are `addon-payment`'s and not ported. |
| `_get_specific_processing_values` | `49-64` | `isAuthorizationPending` | **Ported, verified** for the decision: a pending Flutterwave token transaction whose provider reference contains `https` is redirected to the authorization URL. The QWeb render is out of scope. Evidence `tests/payment-data.test.ts`. |
| `_get_specific_rendering_values` | `66-106` | `buildPaymentLinkPayload`, `paymentLinkRenderingValues` | **Ported, verified**: the payload keys and values, and the `{api_url, http_method: 'get'}` result. Odoo tests `test_no_item_missing_from_rendering_values` and `test_no_input_missing_from_redirect_form` (the redirect form itself is out of scope); `tests/payloads.test.ts`. `get_base_url`, `_send_api_request` and `_set_error` stay with the caller. |
| `_send_payment_request` | `108-129` | `buildTokenChargeData` | **Ported, verified** for the payload: token, customer email, amount, currency, country, reference, split names, IP and authorization redirect. The API call and `_record` stay with the caller, and `split_partner_name`/`get_customer_ip_address` are `payment` utilities supplied as inputs. Evidence `tests/payloads.test.ts`. |
| `_extract_reference` | `131-136` | `extractReference` | **Ported, verified**: `tx_ref`, then `txRef`; the non-Flutterwave branch mirrors the base `reference` key. Evidence `tests/payment-data.test.ts`. |
| `_apply_updates` | `138-175` | `planApplyUpdates`, `mapPaymentMethodCode`, `paymentMethodType`, `paymentStatusCategory` | **Ported, verified**: id → provider reference, card type refinement, generic method code, status buckets, the pending authorization URL, and the unknown-status error. Odoo test `test_apply_updates_confirms_transaction`; `tests/payment-data.test.ts`. The ORM writes, the logger and the translated error are out of scope. |
| `_extract_amount_data` | `177-184` | `extractAmountData` | **Ported, verified**: `float(amount)` plus the currency code. Evidence `tests/payment-data.test.ts`. |
| `_extract_token_values` | `186-198` | `extractTokenValues` | **Ported, verified**: no card token → `{}`, otherwise the three token values. Odoo test `test_extract_token_values_maps_fields_correctly`; `tests/payment-data.test.ts`. |
| `_flutterwave_is_authorization_pending` | `200-211` | `isAuthorizationPending` | **Ported, verified**: the four `filtered_domain` conditions, including case-insensitive `https` on the provider reference. Evidence `tests/payment-data.test.ts`. |

### `FlutterwaveController` (`controllers/main.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_return_url`, `_auth_return_url`, `_webhook_url` | `17-19` | `RETURN_URL`, `AUTH_RETURN_URL`, `WEBHOOK_URL` | **Ported, verified**: the three route strings. Evidence `tests/controller.test.ts`. |
| `flutterwave_return_from_checkout` | `21-35` | `shouldVerifyRedirect` | **Ported, verified**: only a non-cancelled redirect is verified; the status-page redirect and HTTP plumbing are out of scope. Odoo test `test_redirect_notification_triggers_processing`; `tests/controller.test.ts`. |
| `flutterwave_return_from_authorization` | `37-44` | `parseAuthorizationResponse` | **Ported, verified**: a stringified JSON response is parsed, an empty one is `{}`, and the result feeds the checkout handler. Evidence `tests/controller.test.ts`. |
| `flutterwave_webhook` | `46-69` | `planWebhookProcessing`, `checkWebhookSignature` | **Ported, verified**: only `charge.completed` is processed, the signature is checked only when a transaction is found, and payment data are recorded only when it is valid. Odoo tests `test_webhook_notification_triggers_processing` and `test_webhook_notification_triggers_signature_check`; `tests/controller.test.ts`. The JSON request, the `verif-hash` header read and `_record` are out of scope. |
| `_verify_and_process` | `72-89` | `buildVerifyRequest` | **Ported, verified** for the request shape: `transactions/verify_by_reference` with `tx_ref`. The transaction lookup, API call, error log and record are out of scope. Evidence `tests/payloads.test.ts`. |

### JavaScript interaction (`static/src/interactions/payment_form.js`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_processTokenFlow` patch | `18-24` | `shouldForceRedirectForTokenFlow` | **Ported, verified**: Flutterwave with `redirect_form_html` forces the redirect flow, otherwise the token flow runs. The DOM/browser parts are out of scope. Evidence `tests/payment-form.test.ts`. |

## Gaps

- `addon-payment` does not exist in this repo yet: the base `payment` models, the `/payment/status` route, and `payment_utils` (`singularize_reference_prefix` beyond the call ported here, `split_partner_name`, `get_customer_ip_address`, `verify_signature`, `add_to_report`) are not ported. Functions that need those utilities take their results as plain inputs.
- Storage-backed behavior: the `payment.provider`, `payment.token` and `payment.transaction` fields and tables; `data/payment_method_data.xml` and `data/payment_provider_data.xml`; `views/payment_provider_views.xml`; `data/neutralize.sql`.
- HTTP controllers and routing, the QWeb redirect form, assets and translations (`i18n/`).
- The Flutterwave API client (`_send_api_request`, authentication, error raising) and the record-processing pipeline (`_record`, `_set_pending`, `_set_done`, `_set_canceled`, `_set_error`, `_process`, `_validate_amount`) stay with the caller.
- `post_init_hook` and `uninstall_hook` are declared in the manifest but not in the addon files; nothing to port.

## Unknown

- No differential run against Odoo. The addon's tests mostly exercise one method through mocks, so many expectations come from reading the source.
- Python `str.lower` and JS `toLowerCase` agree for the ASCII statuses Flutterwave sends; other scripts are not compared.
- Python `float()` also accepts `inf`, `nan`, underscores and whitespace; the port models the JSON values the API can send and throws otherwise.
- Present-but-`null` JSON keys are not always distinguished from missing ones; the port follows the optional-field TypeScript types and raises where Odoo would raise on a missing key.
- `urllib.parse.unquote` with `errors='strict'` and JS `decodeURIComponent` differ on malformed percent escapes; both reject the dot-segment cases exercised by the tests.

## Intentional differences

- Recordsets and ORM fields are plain input objects; record ids are numbers or strings and the plan returns the provider reference as a string (Odoo writes it to a `Char`).
- Messages are returned in English, the source of Odoo's translated strings; translation happens in the caller.
- The webhook signature check returns a decision (`{valid, reason}`) instead of raising `Forbidden`; the caller decides the HTTP response. The comparison is not constant-time.
- `_get_pm_from_code` is reduced to the generic code mapping: resolving it against the provider's payment methods and keeping the current method when none matches stays with the caller.