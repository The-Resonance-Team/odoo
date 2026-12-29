# POS Worldline parity ledger

## Scope

This ledger covers the Odoo 20 `pos_worldline` addon at pinned ref
`67611077d3ee` (`addons/pos_worldline/`):

- `models/worldline_api_pos_payment_method.py`
- `models/worldline_api_request.py`
- `controllers/webhook.py`
- `views/pos_payment_method_views.xml` (out of scope)
- `static/src/**/*`, `static/img/*`, tests/assets (out of scope)

The rewrite adds `packages/addon-pos-worldline`: one root entry point,
`packages/addon-pos-worldline/index.ts`, with `lib/` private. Tests import only
that root file. The package is placed in addon tier 5 and `addon-point-of-sale`
is placed in tier 4 in `.dependency-cruiser.cjs` so the addon tier order respects
the Odoo dependency on `point_of_sale`.

"Ported" means the pure decision/request/response body is in
`addon-pos-worldline` and unit-tested; it does not mean the HTTP transport,
ORM records, controller wiring, cryptographic primitives, bus notifications,
views or frontend assets are ported.

## Method mapping

### `pos.payment.method` (`models/worldline_api_pos_payment_method.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_terminal_provider_selection` / provider name `worldline_api` | `18-19` | `WORLDLINE_PROVIDER` | **Ported**: the provider identifier constant. |
| `worldline_merchant_id`, `worldline_terminal_id`, `worldline_api_key`, `worldline_test_mode` fields | `21-24` | `WorldlineRequestConfig` | **Ported as data shape**: config fields carried by the pure request builders. ORM field definitions/groups are out of scope. |
| `worldline_webhook_url` / `_compute_worldline_webhook_url` | `25-29` | `computeWorldlineWebhookUrl` | **Ported**: `base_url + '/pos_worldline/webhook'`. `tests/worldline.test.ts`. |
| `_worldline_check_access` | `31-33` | `canSendWorldlineRequest`, `worldlineAccessErrorMessage` | **Ported as decision**: access requires `point_of_sale.group_pos_user`; the Odoo `AccessError` raise is the caller's. |
| `_get_worldline_currency` | `35-36` | `getWorldlineCurrency` | **Ported**: journal currency when set, else company currency. |
| `worldline_create_transaction` | `38-40` | `buildTransactionJson`, `buildRequestUrl`, `buildAuthHeaders` | **Ported for request construction**: builds the same transaction JSON and endpoint; the HTTP send is out of scope. `tests/worldline.test.ts`. |
| `worldline_cancel_transaction` | `42-53` | `buildCancelJson`, `buildRequestUrl` | **Ported for request construction**: abort payload targets the original exchange id and carries the signed webhook payload; the HTTP send is out of scope. |
| `worldline_get_transaction_status` | `55-85` | `buildStatusJson`, `interpretTransactionStatusResult` | **Ported for request construction and result interpretation**: missing `RepeatedPaymentResponse` stays pending, API error returns pending with error, repeated response maps to done with the extracted payment result. HTTP send/logging is out of scope. `tests/worldline-result.test.ts`. |
| `_worldline_get_error_message` | `87-111` | `getWorldlineErrorMessage` | **Ported**: the known code-to-message map including the currency-specific unsupported-currency message and the generic fallback; no reason returns `false`. |
| `_worldline_get_authorisation_result` | `113-114` | `getAuthorisationResult` | **Ported**. |
| `_worldline_is_approved` | `116-124` | `isWorldlineApproved` | **Ported**: `Successful` response and `Approved` authorisation. |
| `_worldline_get_payment_result` | `126-151` | `getWorldlinePaymentResult` | **Ported**: transaction reference, success flag, card brand/last 4/auth code on success, mapped error on failure. |
| `_display_notification` | `153-162` | `buildWorldlineNotification` | **Ported**: the `display_notification` client action shape. |
| `action_worldline_test` | `164-174` | `planWorldlineTestAction`, `WORLDLINE_TEST_IMAGE_PATH`, `buildImageScreenJson` | **Ported for pure decisions**: image path constant, device-request payload and success/error notification mapping. Reading the image file and sending the request are out of scope. |

### `WorldlineApiRequest` (`models/worldline_api_request.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| constants (`TEST_BASE_URL`, `PROD_BASE_URL`, protocol/integrator/version/retries/timeout) | `16-25` | constants in `lib/constants.ts` | **Ported**. |
| `__init__` / request config | `29-39` | `WorldlineRequestConfig`, `getWorldlineBaseUrl` | **Ported as data shape**: base URL selection and request config values. Access-check side effect is represented by `canSendWorldlineRequest`. |
| `_get_current_time` | `41-43` | caller-supplied `now` | **Intentional difference**: time is injected for deterministic tests. |
| `_get_webhook_payload` | `45-56` | `buildWebhookPayload` | **Ported for payload shape**: the signed payload contains exchange/payment/payment-method/session ids. The `hash_sign` cryptographic primitive is out of scope (caller injects signature/verification). |
| `_get_poi_environment` | `58-66` | `buildPoiEnvironment` | **Ported**. |
| `_get_header` | `68-110` | `buildHeader`, `buildWebhookUrl` | **Ported**: header fields, signed webhook URL query param, integrator/software metadata and retry count. |
| `_send_request` | `112-136` | `buildRequestUrl`, `buildAuthHeaders`, `getTimeoutMessage` | **Gap (out of scope)**: real HTTP transport, timeout/exception mapping and JSON parsing remain the runtime adapter's responsibility. URL/header/timeout-message decisions are ported. |
| `_get_transaction_json` | `138-177` | `buildTransactionJson` | **Ported**: transaction type/reference/date, amount/currency, no `OriginalTransaction`, webhook-bearing header and POI environment. |
| `_get_cancel_json` | `179-201` | `buildCancelJson` | **Ported**. |
| `_get_status_json` | `203-224` | `buildStatusJson` | **Ported**: status request reuses the header's initiating party. |
| `_get_image_screen_json` | `226-257` | `buildImageScreenJson` | **Ported**: logo hidden, OK close button, unlimited input time. |
| `create_transaction` / `cancel_transaction` / `get_transaction_status` / `display_image` | `259-287` | request builders + `buildRequestUrl` | **Ported for payload/endpoint selection**; synchronous HTTP execution is out of scope. |

### `/pos_worldline/webhook` controller (`controllers/webhook.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `worldline_webhook` message-function gate | `20-24` | `isAcceptedWebhookMessageFunction`, `extractWebhookMessageFunction` | **Ported**: only `SaleFinancialServiceResponse` and `Abort` are processed. |
| payload verification and exchange-id match | `26-37` | `decideWebhook` (`invalid_payload`) | **Ported as decision**: missing/invalid decoded payload, missing exchange id, or exchange-id mismatch is rejected. The `verify_hash_signed` primitive is the caller's. |
| missing payment uuid / method / session guards | `39-53` | `decideWebhook` ignore reasons | **Ported**. |
| success/failure notification construction | `55-65` | `decideWebhook`, `getWorldlinePaymentResult` | **Ported**: builds `WORLDLINE_API_PAYMENT_STATUS` message with payment uuid, exchange id, pos session id and extracted payment result. Bus delivery is out of scope. |

## Intentional differences

- HTTP transport is not implemented; pure request builders return the JSON body,
  endpoint and headers that Odoo would send.
- Cryptographic signing/verification is injected by the caller; the port owns the
  payload shape and validation decisions, not the HMAC primitive.
- Odoo's ORM/record access and bus notifications become plain data inputs and a
  `notify` decision object.
- Timestamps and UUID exchange ids are injected for deterministic tests.
- Notification/error strings keep Odoo's English source text.

## Unknown / not ported

- Real Worldline network behavior, retries over time, and terminal/device
  behavior beyond the request/response shapes in source and tests.
- ORM field/storage semantics, access-group enforcement wiring, and the POS
  frontend JavaScript/payment-interface assets.
- The `pos_logo_connected.png` image content (only its path/usage is ported).
- Cryptographic compatibility of Odoo's `hash_sign`/`verify_hash_signed` token
  format (the signed payload contract is ported; crypto implementation is not).
