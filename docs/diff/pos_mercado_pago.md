# POS Mercado Pago

## Scope

Odoo 20 `pos_mercado_pago` integrates POS payment methods with Mercado Pago
Point Smart terminals: it adds Mercado Pago fields on `pos.payment.method`,
builds Orders API requests, resolves terminals, and handles Mercado Pago webhooks.

The rewrite adds `packages/addon-pos-mercado-pago`: one root entry point,
`packages/addon-pos-mercado-pago/index.ts`, with `lib/` private. Tests import
only that root file. The addon depends on `point_of_sale` in Odoo
(`__manifest__.py`), so it is declared in tier 5 of
`.dependency-cruiser.cjs` (above `addon-point-of-sale`, tier 4). The package
has no runtime dependency on `addon-point-of-sale` code because the ported
surface is pure Mercado Pago decision logic.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_mercado_pago/`). Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-pos-mercado-pago` and
unit-tested; it does not mean the HTTP transport, ORM wiring, controllers,
views, frontend assets or data around it are ported.

## Method mapping

### `mercado_pago.pos.request` (`models/mercado_pago_pos_request.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `REQUEST_TIMEOUT`, `MERCADO_PAGO_API_ENDPOINT`, `MERCADO_PAGO_PLATFORM_ID` | `13-20` | `MERCADO_PAGO_API_ENDPOINT`, `MERCADO_PAGO_REQUEST_TIMEOUT_SECONDS`, `MERCADO_PAGO_PLATFORM_ID` | **Ported**: constants preserved. Timeout is named with Odoo's seconds unit to avoid an ms/seconds mismatch. Evidence: `tests/request.test.ts`. |
| `call_mercado_pago` URL/header/idempotency | `25-47` | `buildMercadoPagoUrl`, `buildMercadoPagoHeaders` | **Ported** for the pure request shape: endpoint is concatenated to the API base; Authorization bearer is always sent; `X-Idempotency-Key` is added only when idempotent. The UUID generation is the caller's (injected key) so the decision stays deterministic. Evidence: `tests/request.test.ts`. |
| `call_mercado_pago` response normalization | `48-57` | `normalizeMercadoPagoResponse`, `mercadoPagoConnectionErrorMessage`, `mercadoPagoDecodeErrorMessage`, `mercadoPagoErrorResponse` | **Ported** for the decisions: 204 or empty body => `{}`; otherwise JSON body is parsed; request/JSON errors map to Odoo's `errorMessage` shapes. Gap: the actual `requests.request` call, logging and exception capture remain in the caller. Evidence: `tests/request.test.ts`. |

### `pos.payment.method` (`models/pos_payment_method.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `mp_bearer_token`, `mp_webhook_secret_key`, `mp_id_point_smart`, `mp_id_point_smart_complet`, `mp_webhook_endpoint` | `15-27` | none | **Gap**: model fields/storage and `groups` access belong to the ORM schema/view layer. |
| `_get_terminal_provider_selection` | `29-30` | `appendMercadoPagoProvider`, `MERCADO_PAGO_PROVIDER_SELECTION` | **Ported**: appends `('mercado_pago', 'Mercado Pago')`. Evidence: `tests/payment-method.test.ts`. |
| `_allowed_actions_in_self_order` | `32-33` | `appendMercadoPagoSelfOrderActions`, `MERCADO_PAGO_SELF_ORDER_ACTIONS` | **Ported**: appends `mp_order_create` and `mp_order_get`. Evidence: `tests/payment-method.test.ts`. |
| `_check_special_access` | `35-37` | `canAccessMercadoPago` | **Ported** as the boolean decision (POS user group required). Gap: the `AccessError` raise and env/user lookup are the caller's. Evidence: `tests/payment-method.test.ts`. |
| `_compute_mp_webhook_endpoint` | `39-42` | `computeMercadoPagoWebhookEndpoint` | **Ported**: `<base_url>/pos_mercado_pago/notification`. Gap: `get_base_url()` comes from the ORM. Evidence: `tests/payment-method.test.ts`. |
| `force_pdv` | `44-60` | `buildForcePdvPayload`, `isForcePdvSuccess` | **Ported** for the payload and success decision (terminal id sent; response must contain a terminal whose `operating_mode` is `PDV`). Gap: access check, HTTP call, logging and `UserError` raise are the caller's. Evidence: `tests/payment-method.test.ts`. |
| `mp_order_create` | `62-86` | `buildMercadoPagoOrderPayload` | **Ported**: injects `config.point.terminal_id` server-side, `integration_data.platform_id`, and `expiration_time='PT30M'`; preserves caller order fields. Intentional difference: returns a new object (Odoo mutates `infos`). Gap: access check and HTTP POST (idempotent) are the caller's. Evidence: `tests/payment-method.test.ts` (mirrors Odoo `test_create_order_payload`). |
| `mp_order_get` | `88-97` | `buildMercadoPagoUrl` | **Ported** for the endpoint shape (`/v1/orders/{order_id}`). Gap: access check and HTTP GET are the caller's. Evidence: `tests/request.test.ts`. |
| `mp_order_refund` | `99-117` | `planMercadoPagoRefund`, `extractMercadoPagoPaymentId` | **Ported** for the refund plan: total refund sends an empty body; partial refund selects the first payment id from the order and builds the transaction body; missing payment returns the Odoo error message. Gap: access check, order fetch and HTTP POST (idempotent) are the caller's. Evidence: `tests/payment-method.test.ts` (mirrors Odoo `test_refund_total_sends_empty_body`, `test_refund_partial_fetches_payment_id_and_sends_body`). |
| `_find_terminal` | `119-130` | `findMercadoPagoTerminal` | **Ported**: missing `data.terminals` => token rejected; first terminal whose id contains the serial number is selected; no match => not registered. Gap: HTTP call and `UserError` raises are the caller's. Evidence: `tests/payment-method.test.ts` (mirrors Odoo `test_find_terminal_uses_orders_api_endpoint` search logic). |
| `write` | `132-138` | `shouldResolveTerminalOnWrite` | **Ported** for the trigger decision (serial or bearer token change). Gap: ORM write and terminal resolution side effect are the caller's. Evidence: `tests/payment-method.test.ts`. |
| `create` | `140-148` | `findMercadoPagoTerminal` (decision only) | **Gap**: ORM create and the conditional terminal resolution side effect are the caller's. The terminal-selection decision is ported. |

### `PosMercadoPagoWebhook` controller (`controllers/main.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `notification` header/payload/reference validation | `18-69` | `parseMercadoPagoWebhook`, `parseMercadoPagoSignature`, `parseMercadoPagoExternalReference` | **Ported**: preserves Odoo's check order and 400 reasons for missing request id/signature, bad signature format, malformed/non-order body, and malformed external reference. Evidence: `tests/webhook.test.ts`. |
| `notification` session/method routing | `70-84` | `resolveMercadoPagoWebhookRoute` | **Ported**: missing/closed session => acknowledged 200 `invalid-session`; missing method, method not on config, or non-mercado-pago provider => acknowledged 200 `invalid-payment-method`. Gap: DB lookups and logging are the caller's. Evidence: `tests/webhook.test.ts`. |
| `notification` signature verification | `86-97` | `buildMercadoPagoWebhookSignatureTemplate`, `computeMercadoPagoWebhookSignature`, `verifyMercadoPagoWebhookSignature` | **Ported**: signs `id:<data.id lowercased>;request-id:<x-request-id>;ts:<ts>;` with HMAC-SHA256 and compares with a timing-safe equality check. The signed `data.id` comes from the query parameter. Evidence: `tests/webhook.test.ts` (mirrors Odoo valid, bad-signature and query-param-data-id cases). |
| `notification` frontend notification | `101-107` | `buildMercadoPagoWebhookNotification` | **Ported** for the payload shape (`payment_method_id`, `config_id`). Gap: bus notification and HTTP 200 response are the caller's. Evidence: `tests/webhook.test.ts`. |

### Data, views, assets, i18n

| Odoo 20 element | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `data/neutralize.sql` | `data/neutralize.sql` | none | **Out of scope**: SQL neutralization script; no pure decision to port. |
| `views/pos_payment_method_views.xml` | `views/pos_payment_method_views.xml` | none | **Out of scope**: view/form wiring. |
| `static/**/*` POS assets | `__manifest__.py` assets | none | **Out of scope**: OWL/frontend payment terminal integration. |
| `i18n/*` | `i18n/` | none | **Out of scope**: translations. |
| `__manifest__.py` | `__manifest__.py` | none | **Out of scope**: Odoo module manifest; dependency (`point_of_sale`) is recorded in the diff and cruiser tier placement. |

## Intentional differences

- Odoo mutates input dicts (e.g. `mp_order_create` sets keys on `infos`); the
  port returns new objects.
- Odoo raises `AccessError`/`UserError`; the port returns decisions/results
  (`canAccessMercadoPago`, `isForcePdvSuccess`, `FindMercadoPagoTerminalResult`,
  `MercadoPagoRefundPlan`) and the caller renders/raises the translated message.
- The idempotency key is injected into `buildMercadoPagoHeaders` instead of
  generated inside the request helper, keeping the decision deterministic.
- `MERCADO_PAGO_REQUEST_TIMEOUT_SECONDS` keeps Odoo's seconds unit; the HTTP
  client chooses its own unit.
- Webhook validation is exposed as parse/verify/route steps rather than one
  HTTP handler, because session/payment-method lookup is DB-coupled.

## Unknowns

- The live Mercado Pago Orders API response shapes beyond the fields asserted by
  Odoo tests (order/payment ids, status, transactions) are not fully modeled.
- Frontend POS terminal JavaScript behavior under `static/` is not ported or
  verified here.
- The exact `UserError`/translation rendering around force-PDV failure and
  terminal resolution remains the ORM/UI caller's responsibility.
- No end-to-end HTTP controller test was run against an Odoo runtime; parity is
  evidenced by the pure decision tests mirroring Odoo's backend/webhook tests.

## Evidence

Package tests: `bun test` in `packages/addon-pos-mercado-pago` (3 files, 22 tests).
Type check: `bun check` in the package.
