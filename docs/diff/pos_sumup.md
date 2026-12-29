# POS SumUp

## Scope

Odoo 20 `pos_sumup` integrates Point of Sale with a SumUp payment terminal:
it extends `pos.payment.method` with SumUp credentials and reader pairing, and
adds a webhook controller that routes SumUp checkout notifications back to the
POS bus.

The rewrite adds `packages/addon-pos-sumup`: one root entry point,
`packages/addon-pos-sumup/index.ts`, with `lib/` private. Tests import only
that root file. `.dependency-cruiser.cjs` declares it in tier 5, above
`addon-point-of-sale` (tier 4), matching the Odoo manifest
(`"depends": ["point_of_sale"]`).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_sumup/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure decision/request shape is in `addon-pos-sumup` and
unit-tested; it does not mean the HTTP transport, ORM, crypto, bus or POS
frontend around it is ported.

## Method mapping

### `pos.payment.method` (`models/pos_payment_method.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `SUMUP_API_URL` | `:15` | `SUMUP_API_URL` | **Ported**: `https://api.sumup.com`. `tests/sumup.test.ts`. |
| `_sumup_pair_reader` | `:18-52` | `planPairReader`, `readPairedReaderId`, `extractPairingErrorDetail`, `formatPairingError`, `SUMUP_MESSAGES` | **Ported** for the pure decisions: the missing-merchant-code guard, the POST `/v0.1/merchants/{merchant}/readers` request (bearer auth, `pairing_code`, reader name `Odoo - {name}`, 10s timeout), the `id` response read, and the `detail`/response-text error selection. The HTTP call and `UserError` raising are the caller's. |
| `_get_terminal_provider_selection` | `:59-60` | `getTerminalProviderSelection` | **Ported**: appends `("sumup", "SumUp")`. |
| SumUp fields (`sumup_api_key`, `sumup_merchant_code`, `sumup_terminal_id`, `sumup_pairing_code`) | `:62-85` | none | **Out of scope**: ORM field/storage definitions and groups/copy flags. |
| `_check_sumup_terminal_id` | `:87-123` | `checkTerminalIdConflict`, `formatTerminalConflict` | **Ported**: a duplicate terminal id is a same-company or cross-company conflict with the Odoo message text. The sudo search and `ValidationError` are the caller's. Odoo case: `test_sumup_terminal_id_must_be_unique`. |
| `create` / `write` pairing flow | `:125-164` | `hasPairingCode`, `applyPairedReader`, `resolveWritePairingInput` | **Ported** for the value decisions: pair when a pairing code is present, store the returned reader id, clear the one-time pairing code, and on write resolve merchant code/api key from vals over the record while naming by `display_name`. The ORM create/write and per-record sequencing are the caller's. |
| `_check_sumup_access` | `:166-168` | `canAccessSumup`, `SUMUP_MESSAGES.noAccess` | **Ported** as the decision (superuser or `point_of_sale.group_pos_user`); the group lookup and `AccessError` are the caller's. |
| `sumup_get_checkout_status` | `:170-185` | `buildCheckoutStatusRequest` | **Ported** for the GET request (`/v0.1/merchants/{merchant}/readers/{terminal}/checkout/{checkout_id}`, bearer auth). The request error -> `False` fallback and JSON decode are the caller's. Odoo case: `test_sumup_get_checkout_status`. |
| `_sumup_resolve_transaction_id` | `:187-204` | `buildResolveTransactionUrl`, `buildResolveTransactionRequest`, `readResolvedTransactionId` | **Ported**: the transactions lookup URL/query, the GET request, and the `id` extraction (missing id -> null). The request error -> `False` fallback is the caller's. |
| `_sumup_notification_url` | `:206-217` | `buildNotificationTokenPayload`, `buildNotificationUrl`, `SUMUP_HASH_SCOPE`, `SUMUP_TOKEN_EXPIRATION_HOURS` | **Ported** for the signed payload shape (`{payment_method_id}`), scope, 1-hour lifetime and the `/pos_sumup/notification?token=...` URL. `hash_sign` and `get_base_url` are the caller's. |
| `sumup_pay` | `:219-258` | `buildPayRequest`, `toMinorAmount`, `extractPayErrorDetail`, `SUMUP_MESSAGES.couldNotReachRetry` | **Ported** for the request: minor-unit total (`round(amount * 10**minor_unit)`), currency/minor_unit/value body and `return_url`. The network-error envelope, non-ok error envelope and JSON decode are the caller's. Odoo case: `test_sumup_pay_sends_correct_request`. |
| `sumup_refund` | `:260-294` | `checkRefundGuard`, `buildRefundRequest`, `toRefundMinorAmount`, `SUMUP_MESSAGES.refundNotSumup`, `SUMUP_MESSAGES.refundTransactionNotFound` | **Ported**: refuses when the original SumUp `pos.payment` is missing or the SumUp transaction id cannot be resolved, and builds the `POST /v1.0/merchants/{merchant}/payments/{tx}/refunds` body with the absolute minor amount. The payment search, HTTP calls and `UserError` are the caller's. Odoo cases: `test_sumup_refund_rejects_transaction_not_paid_with_sumup`, `test_sumup_refund_rejects_empty_transaction_id`, `test_sumup_refund_sends_correct_request`, `test_sumup_refund_no_matching_sumup_transaction`. |
| `sumup_cancel` | `:296-310` | `buildCancelRequest`, `SUMUP_MESSAGES.couldNotReachRetry` | **Ported** for the terminate POST (`/v0.1/merchants/{merchant}/readers/{terminal}/terminate`, `return_url`). The HTTP call and `UserError` are the caller's. Odoo case: `test_sumup_cancel_sends_correct_request`. |

### `PosSumupController` (`controllers/webhook.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `notification` | `:13-58` | `extractWebhookPayload`, `readNotificationToken`, `routeWebhookNotification`, `SUMUP_BUS_CHANNEL`, `SUMUP_NOTIFICATION_ROUTE` | **Ported** for the routing decisions: extract `payload` (default `{}`), reject an invalid/missing signed token, reject a missing/non-`sumup` payment method, and otherwise emit `SUMUP_LATEST_RESPONSE` with the payload for the resolved payment method. The HTTP route, JSON parsing, `verify_hash_signed`, ORM lookup, logging and bus notify are the caller's. Odoo cases: `test_webhook_notification_notifies_the_bus`, `test_webhook_notification_ignores_invalid_token`. |

### Frontend assets (`static/src/`, `static/tests/unit/`)

| Odoo 20 asset | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PaymentSumup` / payment line extension / payment screen refund matching | `static/src/app/utils/payment/payment_sumup.js`, `static/src/app/models/pos_payment.js`, `static/tests/unit/*` | none | **Out of scope**: OWL POS frontend runtime (webhook wait, checkout-status polling, cancel/retry state, refund flow and error dialogs). The backend request/notification contracts those assets consume are ported above. |

## Intentional differences

- HTTP requests, JSON decoding and Odoo exceptions are not performed; functions
  return request descriptors, guards and routing decisions. The caller performs
  I/O and raises the mapped `UserError`/`ValidationError`/`AccessError`.
- `hash_sign` / `verify_hash_signed` are not reimplemented (they depend on
  Odoo's database secret). The signed payload, scope and expiration are ported.
- Minor-amount conversion uses JavaScript `Math.round` (half-up) while Odoo
  uses Python `round` (banker's rounding); the difference only appears at
  exact half-way values that do not occur for real currency amounts.

## Unknown

- The exact `hash_sign` token format and database-secret wiring (Odoo core).
- The real SumUp API error-body shapes beyond the `detail` / `errors.detail`
  fields read by Odoo (Odoo catches only JSON decode on the pay path, so a
  missing `errors` object would propagate differently in Python; the port
  falls back to the response text).
- End-to-end POS bus delivery, frontend polling cadence/timeout behavior, and
  live SumUp terminal behavior (runtime/hardware coupled).
