# pos_self_order_bancontact_pay (Odoo 20 -> addon-pos-self-order-bancontact-pay)

Source: `odoo-old/addons/pos_self_order_bancontact_pay` (pinned ref `67611077d3ee`).

Bridge addon that wires Bancontact Pay into POS self-order kiosk mode. Odoo
depends on `pos_self_order` and `pos_bancontact_pay`; this package ports the
addon's pure/domain decisions only (no ORM, HTTP, bus, or OWL UI).

## Ported (parity)

| Odoo artifact | Decision | Evidence | Status |
| --- | --- | --- | --- |
| `models/pos_payment_method.py` `_check_unsupported_kiosks` | A Bancontact Pay sticker (`payment_provider == "bancontact_pay"` and `bancontact_usage == "sticker"`) is rejected when any linked config uses `self_ordering_mode == "kiosk"`. | `tests/test_models.py::test_check_unsupported_kiosks` (links sticker to kiosk config -> ValidationError; display allowed). | ported (pure) |
| `models/pos_config.py` `_check_unsupported_kiosks` | A kiosk config (`self_ordering_mode == "kiosk"`) is rejected when any linked payment method is a Bancontact sticker. Same rule enforced from the config side. | `tests/test_models.py::test_check_unsupported_kiosks` (sets sticker on kiosk config -> ValidationError). | ported (pure) |
| `controllers/webhook.py` `_get_bancontact_error_message` | `CANCELLED` -> `"Payment cancelled"`, `EXPIRED` -> `"Payment expired"`, any other status -> `null`. | `tests/test_webhook.py::_assert_notify_finalize_kiosk_payment` builds the same mapping. | ported |
| `controllers/webhook.py` `_notify_pos` | For a kiosk config, emits `FINALIZE_BANCONTACT_PAY_KIOSK_PAYMENT` with `{status: "success"/"fail", error, bancontact_id}`; `status` is `success` only when `bancontact_status == "SUCCEEDED"`. Non-kiosk configs emit no kiosk notification. | `tests/test_webhook.py::test_bancontact_webhook_success` / `test_bancontact_webhook_error` assert notify name, count and payload for kiosk. | ported (pure plan) |
| `controllers/kiosk.py` `bancontact_pay_create_payment_from_kiosk` | Request is authorized only when the order exists, the method exists, `method.payment_provider == "bancontact_pay"`, and the config id is in the method's `config_ids`. On success builds the `create_bancontact_payment` payload `{uuid: line_uuid, configId, amount: order.amount_total, currency: order.currency_id.name, description: "Payment at {company}\nKiosk: {config}"}`. | `controllers/kiosk.py` source (access/ownership guards, payload fields and description format). | ported (pure validation/payload) |

## Intentional differences

| Area | Odoo | This package | Reason |
| --- | --- | --- | --- |
| Error surface | Raises `ValidationError` / `Unauthorized` and sends bus notifications. | Returns booleans / result objects (`{ok:false, reason:'unauthorized'}`) and notification plans; no exceptions, no bus. | Pure domain module; transport/ORM raises are the caller's responsibility. |
| Config/method identity | ORM recordsets (`config_ids`, `pos.config` browse). | Plain value inputs (`methodConfigIds: bigint[]`, `configId`, `selfOrderingMode`). | No ORM dependency. |
| Notification dispatch | Calls `pos_config._notify(...)` after `super()._notify_pos(...)`. | Returns the kiosk notification plan; does not call the base Bancontact webhook. | Base `pos_bancontact_pay` webhook/signature/validation is a separate addon and out of scope here. |

## Gaps / unknown (not ported)

| Odoo artifact | Reason | Status |
| --- | --- | --- |
| `controllers/kiosk.py` HTTP route `/pos-self-order/create-bancontact-pay-payment` (auth/public, jsonrpc, website), access-token verification, ORM lookups, `sudo().create_bancontact_payment()` call | Requires HTTP routing, auth, ORM and the Bancontact provider implementation. | unknown (runtime-coupled) |
| `controllers/webhook.py` inheritance of `pos_bancontact_pay` webhook, signature verification, and bus transport | Requires HTTP/controller stack and base Bancontact webhook behavior. | unknown (runtime-coupled) |
| `static/src/app/bancontact_pay/payment_bancontact.js` (kiosk sendPaymentRequest patch: sends draft order, calls rpc, sets qr_code/bancontact_id, shows error dialog) | OWL/browser POS frontend; no runtime in this package. | not ported (UI) |
| `static/src/app/self_order/payment_page/payment_page.js` (showBancontact/amount/frameLanguage, reuse waiting bancontact payment) | OWL/browser self-order frontend. | not ported (UI) |
| `static/src/app/self_order/services/self_order_service.js` (websocket subscription, finalize/cancel payment, kiosk rpc) | OWL/browser + websocket + RPC runtime. | not ported (UI) |
| `static/src/app/self_order/payment_page/payment_page.xml` (QR frame/amount template) | QWeb template / UI asset. | not ported (UI) |
| Odoo unit/JS tests (`tests/test_models.py`, `tests/test_webhook.py`, `static/tests/unit/*`) | Odoo test harness / HOOT JS tests; Bun tests cover the ported pure decisions instead. | not ported (test harness) |
| i18n assets (`i18n/*.po`) | Translation data, no behavior. | not ported (data) |

## Evidence

- Source inspected: `__manifest__.py`, `models/__init__.py`, `models/pos_config.py`, `models/pos_payment_method.py`, `controllers/__init__.py`, `controllers/webhook.py`, `controllers/kiosk.py`, `static/src/app/bancontact_pay/payment_bancontact.js`, `static/src/app/self_order/payment_page/payment_page.js`, `static/src/app/self_order/services/self_order_service.js`, `static/src/app/self_order/payment_page/payment_page.xml`, `tests/test_models.py`, `tests/test_webhook.py` (pinned `67611077d3ee`).
- Package tests: `packages/addon-pos-self-order-bancontact-pay/tests/kiosk.test.ts`.
