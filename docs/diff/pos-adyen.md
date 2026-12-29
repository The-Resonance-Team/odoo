# POS Adyen

## Scope

Odoo 20 `pos_adyen` integrates Point of Sale with an Adyen payment terminal.
It extends `pos.payment.method` (Adyen terminal config, request validation and
proxy), `pos.payment` (capture payload), `pos.order` (capture on paid when
tip-after-payment is off), `pos.config` / `res.config.settings` (tip prompt),
and adds a webhook controller for Adyen terminal notifications plus the POS
frontend payment interface.

The rewrite ports the pure, DB-free decisions of this addon:
`packages/addon-pos-adyen` exposes one root entry point
(`packages/addon-pos-adyen/index.ts`) with `lib/` private. Tests import only
that root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_adyen/`). Line numbers are that checkout's.

"Ported" means the pure decision/body is in `addon-pos-adyen` and unit-tested;
it does not mean ORM wiring, HTTP calls, controllers, bus, views, assets or the
browser runtime are ported.

## Method mapping

### `pos.payment.method` (`models/pos_payment_method.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_terminal_provider_selection` | `26-27` | `getTerminalProviderSelection` | **Ported**: appends `('adyen', 'Adyen')`. `tests/payment-method.test.ts`. |
| `_load_pos_data_fields` | `45-49` | `loadPosDataFields` | **Ported**: adds `adyen_terminal_identifier`, `adyen_merchant_account`. |
| `_allowed_actions_in_self_order` | `51-53` | `allowedActionsInSelfOrder` | **Ported**: adds `proxy_adyen_request`, `get_latest_adyen_status`. |
| `_check_adyen_terminal_identifier` | `55-72` | `findTerminalIdentifierConflict` | **Ported**: duplicate terminal rejected; same-company and cross-company conflicts distinguished. The sudo/company search is the caller's responsibility. |
| `_get_adyen_endpoints` | `74-80` | `getAdyenEndpoint` / `getAdyenEndpoints` / `adyenEnvironment` | **Ported**: test/live endpoint templates resolved by operation. |
| `get_latest_adyen_status` | `82-89` | none | **Out of scope**: access control and ORM read of buffered response. |
| `proxy_adyen_request` | `91-175` | `classifyProxyAdyenRequest` / `isAllowedProxyAdyenRequest` / `shouldClearLatestAdyenResponse` / `requestKindNeedsHmacMetadata` / `requestNameForKind` | **Ported** for the whitelist/classification and clear-latest-response decision. Access control, missing-data UserError raising, HTTP proxying, and HMAC computation/injection execution are the caller's. |
| `_is_valid_adyen_request_data` | `177-194` | `isValidAdyenRequestData` + `UNPREDICTABLE_ADYEN_DATA` | **Ported**: exact-key recursive shape validation with unpredictable sentinel. `tests/request.test.ts`. |
| `_get_expected_message_header` | `196-206` | `getExpectedMessageHeader` | **Ported**. |
| `_get_expected_payment_request` | `208-233` | `getExpectedPaymentRequest` | **Ported** (with/without acquirer data). |
| `_get_expected_reversal_request` | `235-261` | `getExpectedReversalRequest` | **Ported**. |
| `_get_valid_acquirer_data` | `263-268` | `getValidAcquirerData` / `isValidAcquirerData` / `parseAcquirerData` | **Ported**: tenderOption=AskGratuity, authorisationType=PreAuth; unknown/duplicate keys rejected. |
| `_get_hmac` | `270-277` | `getHmacMessage` | **Ported** for the message tuple shape and scope constant (`ADYEN_HMAC_SCOPE`). Actual HMAC computation requires Odoo DB secret and is **out of scope**. |
| `_proxy_adyen_request_direct` | `279-309` | none | **Out of scope**: HTTP call to Adyen endpoints, auth error handling, JSON parsing. |

### `pos.payment` (`models/pos_payment.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_adyen_capture` | `10-20` | `buildCapturePayload` | **Ported** for payload construction (minor-unit amount = `int(amount * 10**decimal_places)`, currency, merchant account, original reference). The proxy call is out of scope. `tests/request.test.ts`. |

### `pos.order` (`models/pos_order.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `action_pos_order_paid` | `10-16` | `selectAdyenPaymentsToCapture` | **Ported**: when `set_tip_after_payment` is false, selects payment lines whose provider is `adyen`. The ORM super call and capture side effects are out of scope. `tests/config-order-frontend.test.ts`. |

### `pos.config` / `res.config.settings` (`models/pos_config.py`, `models/res_config_settings.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_check_adyen_ask_customer_for_tip` | `pos_config.py:17-22` | `checkAdyenAskCustomerForTip` | **Ported**: Adyen tipping requires tip product and iface_tipproduct. `tests/config-order-frontend.test.ts`. |
| `_compute_pos_adyen_ask_customer_for_tip` | `res_config_settings.py:16-22` | `computePosAdyenAskCustomerForTip` | **Ported**. |

### Controllers (`controllers/main.py`, `controllers/payment_adyen.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `notification` header/shape validation | `main.py:18-48` | `isValidAdyenNotificationHeader` / `responseNameForCategory` | **Ported** for header validation and response-name selection. JSON parsing, DB lookup, bus notify and HTTP response are out of scope. `tests/notification.test.ts`. |
| `_get_additional_data_from_unparsed/_parsed` | `main.py:70-78` | `getAdditionalDataFromUnparsed` / `getAdditionalDataFromParsed` / `parseAcquirerData` | **Ported**. |
| HMAC metadata strip | `main.py:55-63` | `stripHmacFromAdditionalResponse` / `appendHmacMetadata` | **Ported** as pure string operations. HMAC equality check requires DB secret; **out of scope**. |
| `_process_payment_response` | `main.py:80-96` | `parseAdyenTransactionId` | **Ported** for transaction id parsing (`<uuid>--<sessionId>`, numeric session id). DB session lookup and bus notification are out of scope. |
| `adyen_webhook` failure logging | `payment_adyen.py:14-18` | `shouldLogAdyenWebhookFailure` | **Ported** decision (CAPTURE/AUTHORISATION_ADJUSTMENT and success != 'true'). Logging side effect is out of scope. |

### POS frontend (`static/src/app/utils/payment/payment_adyen.js`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_adyenCommonMessageHeader` | `199-210` | `buildAdyenCommonMessageHeader` | **Ported** (pure data shape). |
| `_adyenPayData` | `211-251` | `buildPaymentRequestData` / `buildSaleToAcquirerData` | **Ported** for request payload shape and SaleToAcquirerData. Clock/order lookup are caller inputs. |
| `_adyenReversalData` | `253-284` | `buildReversalRequestData` | **Ported**. |
| `_adyenCancel` | `304-338` | `buildCancelRequestData` | **Ported** for payload shape. HTTP call/UI error handling out of scope. |
| `_adyenCheckPaymentStatus` | `340-360` | `buildPaymentStatusRequestData` | **Ported**. |
| `isPaymentSuccessful` | `530-532` | `isPaymentSuccessful` | **Ported**. |
| `_adyenFindPaymentLine` | `509-528` | `canMatchAdyenPaymentLine` / `parseAdyenTransactionId` | **Ported** for pure matching preconditions (POIID + parseable transaction id). Order/line lookup remains caller responsibility. |
| `handleAdyenStatusResponse` / polling / `_callAdyen` / UI errors | `64-507` | none | **Out of scope**: network I/O, polling timers, bus, dialogs, payment line state mutation. |
| `nextServiceId` randomness | `53-58` | `nextServiceIdFromRandom` | **Partially ported**: deterministic helper for the formula; random source is caller/runtime. |

## Intentional differences

- The package is pure TypeScript and has no ORM/HTTP/runtime side effects. Odoo
  methods that mutate records, call Adyen endpoints, notify bus, or render UI are
  represented only as pure decision/payload helpers where meaningful.
- `UNPREDICTABLE_ADYEN_DATA` is modeled as a Symbol sentinel (not Python object
  identity) but preserves the same whitelist semantics.
- `getHmacMessage` exposes the HMAC message tuple; actual HMAC computation is
  not ported because it depends on Odoo's database secret (`odoo.tools.hmac`).

## Gaps / unknowns

- **Unported (runtime/UI/DB-coupled):** `proxy_adyen_request_direct` HTTP calls;
  `get_latest_adyen_status`; access-control checks (`su` / `group_pos_user`);
  webhook route registration and HTTP responses; bus notifications
  (`_notify('ADYEN_LATEST_RESPONSE', ...)`); POS frontend runtime (polling,
  dialogs, payment line state machine, fetch); XML views; asset/tour wiring;
  neutralization SQL.
- **Dependency gap:** Odoo `pos_adyen` depends on `point_of_sale` and
  `payment_adyen`. The rewrite declares a workspace dependency on
  `@odoo/addon-point-of-sale` only; `addon-payment-adyen` is not present in
  this repo, so that dependency is not declared in `package.json` and its
  behavior is not composed here.
- **Unknown / source quirk observed:** `controllers/main.py` reads
  `PaymentResponse` when computing the notification HMAC and when extracting the
  transaction id even though the category may be `Reversal`. The port does not
  reproduce this quirk; reversal-notification end-to-end parity is
  **unknown** without an Adyen reversal payload fixture.
- **Unknown:** self-order/mobile Adyen flows beyond the exposed action names and
  request schema validation are not verified (no runtime harness in this package).

## Evidence

- Unit tests: `packages/addon-pos-adyen/tests/` (`bun test` in package).
- Type check: `bun check` in package.
- Source: `odoo-old/addons/pos_adyen` at `67611077d3ee`.
