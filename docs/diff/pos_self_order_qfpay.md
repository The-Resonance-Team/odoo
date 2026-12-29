# POS self-order QFPay

## Scope

Odoo 20 `pos_self_order_qfpay` is a bridge addon that depends on
`pos_qfpay` and `pos_self_order` (`auto_install: True`). It extends
`pos.payment.method` so QFPay webhooks received for a kiosk self-ordering
configuration record the payment on the POS order and drive the self-order
payment result instead of the base `pos_qfpay` "latest response" notification.

The rewrite adds `packages/addon-pos-self-order-qfpay`: one root entry point,
`packages/addon-pos-self-order-qfpay/index.ts`, with `lib/` private. Tests
import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-pos-self-order-qfpay` sits in tier 6,
above the declared `addon-pos-qfpay` and `addon-pos-self-order` deps (tier 5).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_self_order_qfpay/`). Line numbers are that
checkout's.

"Ported" means the pure decision is in `addon-pos-self-order-qfpay` and
unit-tested; it does not mean the ORM wiring, HTTP/bus delivery, frontend
assets or tours around it are ported. Record lookups, writes, datetime
generation and notifications are the caller's, and the function takes plain
values instead.

## Method mapping

### `pos.payment.method` (`models/pos_payment_method.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_qfpay_handle_webhook` (override) | `models/pos_payment_method.py:9-33` | `decideQfpayWebhook`, `isKioskSelfOrderingMode`, `buildQfpayPaymentValues` | **Ported, verified** for the pure decision branches: non-kiosk mode delegates to the base `pos_qfpay` handler; kiosk mode ignores non-`payment` notifications; a successful kiosk payment (`status == "1"`) with a matching order produces the `add_payment` payload (`amount=order.amount_total`, `payment_date=now`, `payment_method_id=self.id`, `payment_ref_no=data['chnlsn']`, `transaction_id=data['syssn']`, `pos_order_id=order.id`), then the caller marks paid and sends `"Success"`; a successful payment with no matching order performs no action; a non-success status produces a failure notification decision. The ORM search/write/bus calls (`search`, `add_payment`, `action_pos_order_paid`, `_send_payment_result`, `super()._qfpay_handle_webhook`) are out of scope and left to the caller. |

## Source anomaly (verified)

- On the non-success kiosk branch (`status != "1"`), the Odoo source calls
  `order._send_payment_result("fail")` but `order` is only assigned inside
  the `status == "1"` branch (`models/pos_payment_method.py:21-33`). The
  source therefore has no order lookup in the failure branch and would raise a
  `NameError`/unbound-local error before notifying. The rewrite records this
  as `kind: "notify_failure"` with `sourceOrderLookupMissing: true` rather
  than guessing an order lookup; the caller must supply/resolve the target
  order if failure notification is wired. Evidence: source inspection of the
  pinned file.

## Gaps / unknowns

- **Base handler contract (unknown/integration):** the non-kiosk path delegates
  to `pos_qfpay.pos.payment.method._qfpay_handle_webhook`, which notifies
  `QFPAY_LATEST_RESPONSE` with `{response: data, line_uuid: uuid}`
  (`pos_qfpay/models/pos_payment_method.py:96-101`). This package only signals
  delegation; it does not port the base notifier.
- **Order/payment side effects (out of scope):** `add_payment`,
  `action_pos_order_paid`, and `_send_payment_result` are ORM/runtime
  behaviors on `pos.order` / `pos_self_order`; not ported.
- **Webhook transport/auth (out of scope):** controller/route signature
  verification and request parsing are owned by `pos_qfpay` / HTTP layer; not
  present in this addon.
- **Frontend assets/tours (out of scope):** manifest asset bundles and
  `static/tests/tours/kiosk_qfpay_order.js` are UI tests; not ported. The Odoo
  Python test (`tests/test_basic.py`) covers kiosk payment-method loading and
  a frontend tour, not the webhook decision.

## Evidence

- Odoo source: `/home/xiro/workspace/odoo-rewrite/odoo-old/addons/pos_self_order_qfpay`
  (pinned ref `67611077d3ee`), especially
  `models/pos_payment_method.py`, `__manifest__.py`, and `tests/test_basic.py`.
- Base dependency reference: `odoo-old/addons/pos_qfpay/models/pos_payment_method.py`
  (`_qfpay_handle_webhook` base notifier).
- Rewrite: `packages/addon-pos-self-order-qfpay/index.ts`,
  `packages/addon-pos-self-order-qfpay/lib/qfpay-webhook.ts`,
  `packages/addon-pos-self-order-qfpay/tests/qfpay-webhook.test.ts`.
- Verification: `bun test` and `bun check` run in
  `packages/addon-pos-self-order-qfpay` (package-local).
