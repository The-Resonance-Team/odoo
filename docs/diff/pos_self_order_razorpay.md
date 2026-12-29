# POS self-order Razorpay

## Scope

Odoo 20 `pos_self_order_razorpay` bridges `pos_self_order` (kiosk/mobile self
ordering) with the Razorpay POS terminal payment provider: it computes a
deterministic Razorpay reference for an order, signs the terminal `p2pRequestId`
to that reference, and validates the kiosk status/cancel callbacks before
registering a payment.

The rewrite adds `packages/addon-pos-self-order-razorpay`: one root entry point,
`packages/addon-pos-self-order-razorpay/index.ts`, with `lib/` private. Tests
import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-pos-self-order-razorpay` sits in tier 5,
above the POS addon tier that would carry its Odoo deps `pos_self_order` and
`pos_razorpay` (those packages are not present in this worktree).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_self_order_razorpay/`). Line numbers are that
checkout's.

"Ported" means the pure body is in `addon-pos-self-order-razorpay` and
unit-tested; it does not mean the HTTP routes, ORM, Razorpay API calls, bus
notifications, frontend or assets around it are ported. Record lookups/writes
and external calls are the caller's, and the functions take plain values.

## Method mapping

### `pos.payment.method` (`models/pos_payment_method.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_payment_request_from_kiosk` | `13-29` | `prepareRazorpayKioskPayment`, `buildRazorpayKioskPaymentRequest`, `attachRazorpaySignature` | **Ported** for the Razorpay branch: builds `{amount, referenceId}` and attaches `razorpay_signature` when the Razorpay response contains a `p2pRequestId`. The `payment_provider != 'razorpay' -> super()` gate and the external `razorpay_make_payment_request` call are caller responsibilities. |
| `_razorpay_get_reference_id` | `28-33` | `razorpayReferenceId` | **Ported**: `sha1("{config_id}/{order.uuid}/{payment_method_id}/{currency_name}/{amount_total}")` (deterministic, binds transaction to order and amount). |
| `_razorpay_sign_transaction` | `35-42` | `razorpaySignTransaction`, `odooHmacSha256`, `odooHmacPayload`, `RAZORPAY_SELF_ORDER_HMAC_SCOPE` | **Ported** for the signing contract: HMAC-SHA256 keyed by the injected secret over Python-repr payload `repr((scope, message))` where `scope='pos_self_order_razorpay'` and `message='{p2p_request_id}/{reference_id}'`. The database-secret lookup (`env['ir.config_parameter']` via Odoo `hmac()`) is out of scope; the caller supplies the secret. |
| `_inherit = 'pos.payment.method'` / model registration | `9-11` | none | **Out of scope**: Odoo model inheritance wiring. |

### Controller (`controllers/orders.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `razorpay_payment_status` route | `13-63` | `decideRazorpayStatusOutcome`, `matchesRazorpayOrder`, `buildRazorpayRegisteredPayment` | **Ported** for the pure decisions: order must belong to verified config and match `payment_data.order_token`; missing/forged signature is unauthorized; `AUTHORIZED` requires `externalRefNumber` constant-time equal to the recomputed reference else unauthorized; on success registers the mapped payment values, marks the order paid, and selects bus result `'Success'` only when `self_ordering_mode == 'kiosk'` (otherwise no bus); `FAILED` or falsy status selects bus `'fail'`; any other status returns no side effects. The `/pos-self-order/razorpay-fetch-payment-status/` HTTP route, `_verify_pos_config`, ORM order search, `razorpay_fetch_payment_status` API call, `order.add_payment`, `order.action_pos_order_paid` and bus delivery are out of scope. |
| `razorpay_cancel_status` route | `65-83` | `decideRazorpayCancelOutcome`, `matchesRazorpayOrder` | **Ported** for the pure decisions: order/config/token guard; a truthy cancel response status selects bus `'fail'`, otherwise no bus. The HTTP route, ORM search, `razorpay_cancel_payment_request` API call and bus delivery are out of scope. |
| `call_bus_service` | `85-86` | `sendPaymentResult` on outcomes | **Ported** as the outcome field; `order._send_payment_result(payment_result)` bus transport is out of scope. |

### Frontend assets (`static/src/**`, `__manifest__.py`)

| Odoo 20 source | Rewrite entry point | Status and evidence |
| --- | --- | --- |
| `static/src/app/razorpay.js` (`Razorpay` service: start/process/poll/cancel, localStorage p2pRequestId/signature, 90s inactivity timeout) | none | **Out of scope**: OWL kiosk frontend and browser timers/storage. |
| `static/src/app/pages/payment_page/payment_page.js` (routes razorpay provider to `selfOrder.razorpay.startPayment`) | none | **Out of scope**: OWL payment page patch. |
| `static/src/app/services/self_order_service.js` (wires Razorpay service, error notification) | none | **Out of scope**: OWL service patch. |
| `__manifest__.py` (`assets['pos_self_order.assets']` bundle, `auto_install`) | none | **Out of scope**: Odoo module manifest/assets wiring. |

## Known gaps / intentional differences

- **No HTTP/ORM/bus runtime**: the two JSON-RPC routes, `_verify_pos_config`,
  order lookup, `razorpay_fetch_payment_request/fetch/cancel` calls, payment
  registration, `action_pos_order_paid`, and `_send_payment_result` are not
  ported. The package exports the decisions those routes apply.
- **Secret injection for HMAC**: Odoo reads `database.secret` from
  `ir.config_parameter`; the port takes an explicit secret argument. The HMAC
  payload format matches Odoo's `repr((scope, message))` contract for the
  string inputs used here.
- **Frontend not ported**: the kiosk Razorpay polling/cancel UI and localStorage
  token handling are out of scope (browser/OWL runtime).
- **No `pos_razorpay` / `pos_self_order` package deps in this worktree**: Odoo
  depends on both addons; the package has no runtime workspace deps because the
  corresponding rewrite packages are absent here. Tier placement (tier 5) is set
  to remain above the POS addon tier.
- **Other non-empty Razorpay statuses**: Odoo returns the response with no side
  effects for statuses other than `AUTHORIZED`, `FAILED`, or falsy. The port
  models this as a `pending` outcome (no bus/payment side effect) so callers do
  not mistake it for a decline.
