# POS Bancontact Pay & Wero

## Scope

Odoo 20 `pos_bancontact_pay` extends `point_of_sale` with Bancontact
Pay / Wero QR payments via Payconiq: payment method fields and constraints,
Bancontact payment create/cancel HTTP calls, JWS-signed webhook verification and
POS notification routing, and a POS frontend payment interface for display and
static-sticker QR flows.

The rewrite adds `packages/addon-pos-bancontact-pay`: one root entry point,
`packages/addon-pos-bancontact-pay/index.ts`, with `lib/` private. Tests
import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-point-of-sale` sits in tier 4 and
`addon-pos-bancontact-pay` sits in tier 5, so the port can depend on
`addon-point-of-sale` only downward by tier (this package currently has no
runtime addon imports; the tier records the Odoo dependency).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_bancontact_pay/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-pos-bancontact-pay` and
unit-tested; it does not mean the ORM wiring, HTTP controllers, POS JS/UI
wiring, assets, or network I/O around it are ported. Recordsets, requests,
responses, DB lookups, bus notifications, and dialogs are the caller's, and the
functions take plain values instead.

## Method mapping

### `const.py`

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `API_URLS`, `SUPPORTED_CURRENCIES`, JWS header keys/values, `JWKS_TTL`, `MAX_SKEW_SECONDS`, `LOG_PREFIX` | `1-35` | `API_URLS`, `SUPPORTED_CURRENCIES`, `ISS_KEY`, `ISS_VALUE`, `IAT_KEY`, `JTI_KEY`, `PATH_KEY`, `SUB_KEY`, `JWKS_TTL_HOURS`, `MAX_SKEW_SECONDS`, `LOG_PREFIX` | **Ported**. Evidence: `tests/const.test.ts`. |

### `errors/` (`errors/exceptions.py`, `errors/http.py`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `BancontactSignatureValidationError` | `exceptions.py:1-2` | `BancontactSignatureValidationError` | **Ported** as a named `Error`. Evidence: `tests/errors.test.ts`. |
| `HTTP_ERRORS` status -> (message, Odoo exception class) | `http.py:14-47` | `HTTP_ERRORS`, `resolveBancontactHttpError`, `formatBancontactHttpError` | **Ported** for the status mapping, message text, and error-code suffix formatting. The Odoo exception-class identity is represented as a stable `kind` string (not raised). Evidence: `tests/errors.test.ts`. |

### `pos.payment.method` (`models/pos_payment_method.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `bancontact_*` fields, `_get_external_qr_provider_selection` | `20-43` | `getExternalQrProviderSelection`, `BANCONTACT_DEFAULT_USAGE` | **Partially ported**: provider selection tuple and default usage are ported; ORM field/storage definitions are out of scope. Evidence: `tests/const.test.ts`, `tests/payment-method.test.ts`. |
| `_load_pos_data_fields` | `47-48` | `getPosDataFields` / `BANCONTACT_POS_DATA_FIELDS` | **Ported**. Evidence: `tests/const.test.ts`. |
| `_check_bancontact_currency` | `50-67` | `checkBancontactCurrency`, `isSupportedBancontactCurrency`, `getBancontactCurrencyName` | **Ported**. Evidence: `tests/payment-method.test.ts`. |
| `_check_bancontact_sticker_one_pos_config` | `69-78` | `checkBancontactStickerSinglePosConfig` | **Ported**. Evidence: `tests/payment-method.test.ts`. |
| `download_bancontact_sticker` | `80-86` | `getBancontactStickerDownloadUrl` | **Ported** for the URL decision; the `ir.actions.act_url` envelope is out of scope. Evidence: `tests/payment-method.test.ts`. |
| `create_bancontact_payment` | `89-123` | `canCreateBancontactPayment`, `prepareBancontactPaymentRequest`, `normalizeBancontactQrCodeUrl` | **Partially ported**: provider guard, request preparation, and QR-code `&f=SVG` normalization are ported. Gap: the `requests.post` call, JSON parse, logging, and ORM `ensure_one`/`sudo`/exception raising are runtime-coupled. Evidence: `tests/payment-method.test.ts`. |
| `cancel_bancontact_payment` | `125-146` | `canCancelBancontactPayment`, `getBancontactApiUrl` | **Partially ported**: provider guard and cancel endpoint URL selection are ported. Gap: the `requests.delete` call, 422 override handling, logging, and ORM behavior are runtime-coupled. Evidence: `tests/payment-method.test.ts`. |
| `_get_callback_url` | `149-152` | `getCallbackUrl` | **Ported**. Evidence: `tests/payment-method.test.ts`. |
| `_prepare_bancontact_payment_request` / `_prepare_display_payment_request` / `_prepare_sticker_payment_request` | `154-194` | `prepareBancontactPaymentRequest`, `buildDisplayPaymentRequest`, `buildStickerPaymentRequest`, `normalizeBancontactReference`, `toBancontactAmountCents` | **Ported**. Evidence: `tests/payment-method.test.ts`. |
| `_get_bancontact_api_url` | `196-199` | `getBancontactApiUrl` | **Ported**. Evidence: `tests/payment-method.test.ts`. |
| `_fetch_bancontact_sticker_image` | `201-218` | `canFetchBancontactSticker`, `getBancontactStickerImageRequest` | **Partially ported**: validation and QR generator URL/params are ported. Gap: the HTTP GET and image bytes response are runtime-coupled. Evidence: `tests/payment-method.test.ts`. |
| `_assert_bancontact_http_success` | `220-238` | `resolveBancontactHttpError` | **Partially ported**: status-to-error mapping, JSON code extraction, and message formatting are ported. Gap: raising Odoo exceptions and `response.raise_for_status()` passthrough remain caller/runtime behavior. Evidence: `tests/errors.test.ts`. |

### `pos.payment` (`models/pos_payment.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `bancontact_id` field, `_get_additional_payment_fields` | `7-12` | `getAdditionalPaymentFields` / `BANCONTACT_PAYMENT_EXTRA_FIELDS` | **Partially ported**: extra field name is ported; ORM field/storage/index is out of scope. Evidence: `tests/config.test.ts`. |

### `pos.config` (`models/pos_config.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_default_payment_methods` | `8-11` | `filterDefaultPaymentMethods` | **Ported**. Evidence: `tests/payment-method.test.ts`. |
| `_check_bancontact_payment_methods` | `13-35` | `checkBancontactStickerConfigAssignment` | **Ported** for the assignment decision; the Odoo `ValidationError`/recordset is the caller's (the port formats IDs when names are unavailable). Evidence: `tests/config.test.ts`. |

### `account.journal` (`models/account_journal.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_check_currency` | `10-31` | `checkJournalCurrencyForBancontact` | **Ported**. Evidence: `tests/config.test.ts`. |

### `res.company` (`models/res_company.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_check_currency` | `10-38` | `checkCompanyCurrencyForBancontact` | **Ported**. Evidence: `tests/config.test.ts`. |

### `controllers/signature.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `verify_signature` | `26-31` | `verifyBancontactSignature` | **Ported** as a pure/async composition (parse -> verify signature -> validate headers). Evidence: `tests/signature.test.ts`. |
| `_extract_jws_parts` | `34-61` | `extractJwsParts` | **Ported**. Evidence: `tests/signature.test.ts`. |
| `_get_jwk_by_kid` | `63-120` | `isJwkCacheFresh`, `selectJwkByKid`, `resolveJwkFromCache`, `resolveJwkAfterRefresh`, `buildJwkCache`, `assertJwkUsableForSignature` | **Partially ported**: cache freshness, kid selection, refresh decision, `use=sig` enforcement, and cache payload shape are ported. Gap: JWKS HTTP fetch and `ir.config_parameter` storage are runtime-coupled and left to the caller. Evidence: `tests/signature.test.ts`. |
| `_verify_jws_signature` | `122-178` | `verifyJwsSignature` | **Ported** for ES256/RS256 JWS detached verification using WebCrypto (raw `r||s` ES256 signature, RSASSA-PKCS1-v1_5 RS256). Evidence: `tests/signature.test.ts`. |
| `_validate_critical_headers` | `180-245` | `validateCriticalHeaders`, `parseIat`, `normalizeHttps` | **Ported**. Evidence: `tests/signature.test.ts`. |
| `_b64url_decode` | `247-252` | `b64urlDecode`, `b64urlEncodeBytes` | **Ported** (base64url padding normalized). Evidence: `tests/signature.test.ts`. |

### `controllers/webhook.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `download_sticker` | `29-71` | none | **Unported (runtime/UI-coupled)**: loads static frame image, fetches QR PNG, composes image with PIL, returns HTTP attachment. No pure decision beyond URL/params already ported in `getBancontactStickerImageRequest`. |
| `bancontact_pay_webhook` | `73-117` | `decideBancontactWebhook`, `parsePositiveInt`, `isSupportedBancontactPaymentMethod`, `isPaymentMethodConfiguredOnPos`, `isBancontactWebhookStatus`, `getWebhookNotification` | **Partially ported**: signature gate, config/method binding, status filter, finalized-payment idempotency, and notification payload decision are ported. Gap: HTTP route/request parsing, ORM lookups, logging I/O, and bus notification send are runtime-coupled. Evidence: `tests/webhook.test.ts`. |
| `_get_bancontact_payment_method` | `119-127` | `parsePositiveInt`, `isSupportedBancontactPaymentMethod` | **Partially ported**: id parsing/provider decision ported; ORM browse/exists is caller's. Evidence: `tests/webhook.test.ts`. |
| `_get_bancontact_payment` | `129-137` | none | **Out of scope**: ORM search by bancontact id/method/config. |
| `_is_bancontact_payment_finalized` | `139-140` | `isBancontactPaymentFinalized` | **Ported**. Evidence: `tests/webhook.test.ts`. |
| `_get_pos_config` | `142-148` | `parsePositiveInt` | **Partially ported**: id parsing ported; ORM browse/exists is caller's. Evidence: `tests/webhook.test.ts`. |
| `_notify_pos` | `150-157` | `getWebhookNotification` | **Partially ported**: notification name/payload ported; bus send is runtime-coupled. Evidence: `tests/webhook.test.ts`. |

### POS frontend (`static/src/app/*.js`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PaymentBancontact.sendPaymentRequest` | `payment_bancontact.js:12-47` | `shouldCreateBancontactPayment`, `shouldDisplayQrForUsage` | **Partially ported**: create/reuse and display-QR decisions ported. Gap: RPC call, line mutation, dialog/UI, and description translation are runtime-coupled. Evidence: `tests/pos.test.ts`. |
| `PaymentBancontact.sendPaymentCancel` | `payment_bancontact.js:49-97` | `getBancontactCancelForceDecision`, `bancontactForceCancelPatch` | **Partially ported**: 422 blocking-error classification and force-cancel fallback decision ported. Gap: RPC call, confirmation dialog, and line mutation are runtime-coupled. Evidence: `tests/pos.test.ts`. |
| `PosPaymentMethod._checkOrder` / `getPaymentInterfaceStates` | `pos_payment_method.js:6-55` | `checkBancontactOrderPayment` | **Partially ported**: amount and sticker single-processing-order decision ported. Gap: super delegation, POS model lookup, and unknown-usage fallback wiring are runtime-coupled. Evidence: `tests/pos.test.ts`. |
| `PosPayment.handlePaymentResponse` / `forceDone` / `forceCancel` / `getQrPopupProps` | `pos_payment.js:5-49` | `bancontactHandlePaymentResponse`, `bancontactForceDonePatch`, `bancontactForceCancelPatch` | **Partially ported**: status/clear-field decisions ported. Gap: QR popup frame language/props and POS model mutation are UI/runtime-coupled. Evidence: `tests/pos.test.ts`. |
| `PosStore.handleBancontactPayNotification` / `getBancontactErrorMessage` | `pos_store.js:16-117` | `decideBancontactNotification`, `getBancontactErrorMessage` | **Partially ported**: success/failure/ignore decisions, message selection, QR-close and auto-validate decisions ported. Gap: websocket wiring, model lookups, notifications, QR popup close, and auto-validation execution are runtime-coupled. Evidence: `tests/pos.test.ts`. |
| QR popup / customer display templates and assets | `qr_code_popup/*`, `customer_display/*`, `static/img/*` | none | **Out of scope**: OWL templates and static assets. |

## Gaps and follow-ups

- No ORM models, views, access rules, or DB schema were added; this package is
  pure logic only.
- Bancontact HTTP I/O (create/cancel/sticker image/JWKS fetch) is not ported;
  callers can use the ported request builders, URL selectors, and error
  mapping.
- Webhook HTTP route and sticker PNG composition (PIL/static frame files) are
  not ported.
- POS OWL component/service/template wiring is not ported; only the underlying
  decisions are captured as pure helpers.
- The Odoo JS/HTTP/Python integration tests under
  `addons/pos_bancontact_pay/tests` and `static/tests` were not executed in
  this environment; parity is evidenced by the ported unit tests against the
  pinned source behavior.
