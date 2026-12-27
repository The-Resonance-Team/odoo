# POS online payment / self order

## Scope

Odoo 20 `pos_online_payment_self_order` bridges `pos_online_payment` and
`pos_self_order`: it selects the self-order online payment method for
self-order POS orders, guards the self-order payment flag on orders, exposes
the payment method/fields to the self-order frontend payload, routes online
payment status notifications (and receipt sending on success), and extends the
payment status page color.

The rewrite adds `packages/addon-pos-online-payment-self-order`: one root
entry point, `packages/addon-pos-online-payment-self-order/index.ts`, with
`lib/` private. Tests import only that root file.

Dependency note: the Odoo manifest depends on `pos_online_payment` and
`pos_self_order`. Those packages do not exist in this workspace, so this
package cannot import them and no runtime integration with them is wired here.
The dependency direction is recorded in `.dependency-cruiser.cjs` by placing
`addon-pos-online-payment-self-order` in tier 7 above the declared
`addon-pos-online-payment` and `addon-pos-self-order` tier-6 entries.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_online_payment_self_order/`). Line numbers are
that checkout's.

"Ported" means the pure decision/body is in
`addon-pos-online-payment-self-order` and unit-tested; it does not mean the
ORM wiring, HTTP controllers, bus notifications, assets, views or frontend are
ported. Recordsets, searches, writes and bus sends are the caller's, and the
functions take plain values instead.

## Method mapping

### `pos.config` (`models/pos_config.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `self_order_online_payment_method_id` field | `12-18` | `SelfOrderOnlinePaymentConfig` / `hasSelfOrderOnlinePaymentMethod` | **Ported** for the field presence/decision surface; ORM field/storage/domain metadata is out of scope. |
| `_check_self_order_online_payment_method_id` | `21-24` | `checkSelfOrderOnlinePaymentMethod` | **Ported** for the constraint decision: mobile + each + configured method requires at least one published provider supporting the POS currency. The provider lookup (`_get_online_payment_providers`) and ValidationError raising are caller/runtime concerns. |
| `has_valid_self_payment_method` | `27-31` | `hasValidSelfPaymentMethod` | **Ported**: mobile accepts a configured self-order online payment method in addition to the super result; other modes defer to super. |
| `_load_pos_self_data_fields` | `34-36` | `SELF_ORDER_CONFIG_FIELDS` | **Ported**: adds `self_order_online_payment_method_id`. |

### `pos.order` (`models/pos_order.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `use_self_order_online_payment` field | `10` | `computeUseSelfOrderOnlinePayment` | **Ported** for the compute decision (bool of config method). Stored/readonly ORM metadata is out of scope. |
| `get_order_to_print` | `12-19` | none | **Out of scope**: mutates `nb_print`, reads POS data, raises on already-printed order. |
| `_compute_use_self_order_online_payment` | `21-24` | `computeUseSelfOrderOnlinePayment` | **Ported**. |
| `create` | `26-33` | `resolveCreateUseSelfOrderOnlinePayment` | **Ported** for the flag defaulting: missing or truthy forces config-derived value; explicit false is kept. Session/config lookup is the caller's. |
| `write` | `35-60` | `planWriteUseSelfOrderOnlinePayment` | **Ported** for the guard plan: only draft orders may change; enabling requires a configured method; ineligible orders keep the field unchanged. The actual ORM write split is the caller's. |
| `_compute_online_payment_method_id` | `62-71` | `selectOnlinePaymentMethod` | **Ported**: self-order flow uses the config self-order method (or false when missing), otherwise falls back to super. |
| `get_and_set_online_payments_data` | `73-81` | `shouldMarkSelfOrderOnlinePaymentOnZeroNextAmount` | **Ported** for the switch decision: when result is not paid/deleted and next amount is not a boolean sentinel, a zero amount (currency-rounded) with a configured self-order method marks the order for self-order online payment. `float_is_zero` rounding is supplied by the caller. |
| `_send_notification_online_payment_status` | `83-91` | `planOnlinePaymentStatus` | **Ported** for the decision: success sends order then notifies; progress/fail notify. Bus notification send and `_send_order()` execution are out of scope. |
| `_load_pos_self_data_fields` | `93-95` | `SELF_ORDER_ORDER_LOAD_FIELDS` | **Ported**: adds `online_payment_method_id`, `next_online_payment_amount`. |
| `_check_pos_order` | `97-101` | `extractCheckPosOrderSelfOrderPayment` | **Ported**: propagates `use_self_order_online_payment` from the payload. |

### `pos.payment.method` (`models/pos_payment_method.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_load_pos_self_data_domain` | `9-29` | `selfOrderPaymentMethodDomain` | **Ported**: kiosk includes online methods from `config.payment_method_ids`; else a configured self-order online method is included by id; otherwise the super domain is returned. Domain is represented as plain tuples/lists. |

### `payment.transaction` (`models/payment_transaction.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_process_pos_online_payment` | `9-21` | `planTransactionPostProcess` | **Ported** for the post-process plan: authorized/done transactions linked to a POS order produce a success notification; a previous draft state also requests a self-order receipt. The super call, state capture, receipt send and bus notification are caller/runtime concerns. |

### `ir.http` (`models/ir_http.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_translation_frontend_modules_name` | `7-10` | `SELF_ORDER_TRANSLATION_MODULE`, `translationFrontendModulesWithSelfOrder` | **Ported**. |

### Controllers (`controllers/payment_portal.py`, `controllers/payment_status.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PaymentPortalSelfOrder.pos_order_pay` | `payment_portal.py:10-14` | `planOnlinePaymentStatus('progress', ...) ` | **Ported** for the progress notification decision. HTTP route, sudo browse and super delegation are out of scope. |
| `PaymentPortalSelfOrder.pos_order_pay_confirmation` | `payment_portal.py:16-26` | `planOnlinePaymentStatus('fail', ...) ` (condition expressed by caller) | **Ported** for the fail-notification decision when tx state is not authorized/done. HTTP route, tx lookup and super delegation are out of scope. |
| `PosPaymentStatusSelfOrder._update_payment_status_values` | `payment_status.py:6-11` | `addSelfOrderPrimaryColor` | **Ported**. |

## Unknown / not ported

- No runtime integration with `pos_online_payment` or `pos_self_order` packages
  exists in this workspace because those packages are not present. The ORM model
  inheritance, frontend self-order app, payment portal routes, and bus channel
  wiring are therefore **unknown/unported** here.
- `get_order_to_print` is not ported (mutating/DB/UI-coupled).
- Float rounding for "zero next amount" uses the caller-supplied
  `isZeroWithCurrencyRounding` flag; `pkg-currency` integration is not wired.
- Assets, views, XML data, i18n, tours and frontend JS are out of scope.

## Evidence

- Unit tests: `packages/addon-pos-online-payment-self-order/tests/pos_online_payment_self_order.test.ts`.
- Odoo source: `odoo-old/addons/pos_online_payment_self_order/` at
  `67611077d3ee`.
