# Indonesia POS self-order QRIS behavior

`packages/addon-l10n-id-pos-self-order-qris` ports the pure, DB-free behavior of
Odoo 20's `l10n_id_pos_self_order_qris`, the kiosk QRIS layer installed on top of
`pos_self_order` and `l10n_id_pos`. The public entry point is
`packages/addon-l10n-id-pos-self-order-qris/index.ts`; the implementation is private
under `lib/` and the tests live under `tests/`.

The addon never builds the EMVCo payload itself. `_kiosk_qr_generate` validates the
payment through the bank account and calls `l10n_id`'s
`_get_qr_vals("id_qr", ...)` with a QRIS context. That builder belongs to the parent
localization, so the rewrite takes it as the `KioskQrBankSource` dependency instead
of duplicating it. Recordsets, the ORM, HTTP/RPC, the bus, assets and translations
are not ported; no database or endpoint behavior is claimed.

### Method mapping

Status is per method, not general parity. **Ported, verified** means the listed cases
are checked against the Odoo method's branches; **Ported** means the pure logic is
present without every integration verified; **Gap** means behavior that is still
missing; **Out of scope** means ORM/data/HTTP/UI wiring the ledger does not claim.

#### Server: `pos.payment.method`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_is_kiosk_qris` | `models/pos_payment_method.py:22-24` | `isKioskQris` | **Ported, verified** for `bank_qr_code` + `id_qr`, another type, another QR method, unset fields and a missing method. It is the same predicate as the JS `isKioskQris` (`payment_qris.js:9-14`), so one function carries both citations. `ensure_one` is a recordset concern. |
| `_load_pos_data_fields` | `models/pos_payment_method.py:26-28` | `posDataFields` | **Ported, verified** that `qr_code_method` is appended in Odoo order and the base list is not mutated. Loading the field into the kiosk is out of scope. |
| `_load_pos_self_data_domain` | `models/pos_payment_method.py:30-47` | `selfOrderPaymentDomain` | **Ported, verified** for a non-kiosk mode (the base domain is returned untouched) and kiosk mode (the QRIS methods of the config are OR-ed in). Odoo's `Domain.AND`/`Domain.OR` grouping is preserved as a `PosDomain` tree; domain evaluation is out of scope. |
| `_kiosk_qr_generate` | `models/pos_payment_method.py:49-77` | `kioskQrGenerate`, `kioskQrContext` | **Ported, verified** for the validation order (bank error, then QR code error, empty strings are falsy), the exact call arguments, the QRIS context (`qris_model`, `qris_model_id`, `qris_max_reuse_seconds=150`), the expiry read after the QR request and the `expires_in` value. Odoo raises `ValidationError`; the rewrite returns an `error` outcome. The bank payload builder is supplied through `KioskQrBankSource` (see above). |
| `_kiosk_qr_transactions` | `models/pos_payment_method.py:79-95` | `kioskQrTransactionQuery` | **Ported** domain and ordering (`model`, `model_id`, `qris_amount = int(amount_total)`, newest first); the ORM search is a gap. |
| `_kiosk_qr_expires_in` | `models/pos_payment_method.py:97-110` | `kioskQrExpiresIn` | **Ported, verified** for no transaction (180), fractional ages (truncated toward zero), the exact timeout boundary, ages past the timeout (clamped to 0) and a future creation time. |
| `_kiosk_qr_fetch_status` | `models/pos_payment_method.py:112-134` | `kioskQrFetchStatus` | **Ported, verified** for no transaction (`expired`), any transaction already paid (without an RPC), the acquirer aggregate reporting paid, the strict `age > 180 s` expiry, measuring the newest (first) row and propagating an acquirer error. |
| `_allowed_actions_in_self_order` | `models/pos_payment_method.py:136-141` | `allowedSelfOrderActions` | **Ported, verified** that both actions are appended in Odoo order. The action dispatch itself is out of scope. |
| `kiosk_qr_create_payment` | `models/pos_payment_method.py:143-161` | `kioskQrCreatePayment` | **Ported, verified** for the method guard, a missing open order, a paid status settling instead of generating, and `pending`/`expired` both generating. The settle side effect is requested through the outcome (see `_kiosk_qr_settle`). |
| `kiosk_qr_poll_payment` | `models/pos_payment_method.py:163-188` | `kioskQrPollPayment` | **Ported, verified** for the method guard, a missing order, a recoverable acquirer error becoming `pending` without settling, an unrecoverable error propagating, and settling only a paid status. Error classification is injected because Odoo catches `(UserError, ValidationError)`; the warning log stays with the caller. |
| `_kiosk_qr_find_order` | `models/pos_payment_method.py:190-199` | `kioskQrOrderQuery`, `KIOSK_QR_NO_OPEN_ORDER_MESSAGE` | **Ported** domain (`uuid`, `config_id in configs`, `session_id.state != closed`), `limit=1` and the source message; the search is a gap. |
| `_kiosk_qr_settle` | `models/pos_payment_method.py:201-224` | `kioskQrSettlementPlan` | **Ported, verified** that only a draft order is charged (full total, payment date, method and order id) and marked paid, while `Success` is sent for every state. `add_payment`, `action_pos_order_paid` and `_send_payment_result` are ORM/bus side effects and are out of scope. |

#### Client: `PaymentQris` and `PaymentPage`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `isKioskQris` | `static/src/payment/payment_qris.js:9-14` | `isKioskQris` | **Ported, verified**; shared with the server predicate. |
| `QRIS_FALLBACK_TIMEOUT`, `QRIS_POLL_INTERVAL`, `QRIS_QR_SIZE` | `static/src/payment/payment_qris.js:5-7` | `QRIS_FALLBACK_TIMEOUT_MS`, `QRIS_POLL_INTERVAL_MS`, `QRIS_QR_SIZE` | **Ported, verified** by value. QR rendering is out of scope. |
| `PaymentQris.createQrCode` | `static/src/payment/payment_qris.js:39-47` | `qrisCreateOutcome`, `qrisDeadline` | **Ported, verified** for a paid response (`already-paid`, nothing displayed), a QR response (content passed through, deadline recorded), an undefined `expires_in` (180 s fallback) and a zero `expires_in` (kept). Generating the data URL is out of scope. |
| `PaymentQris.watch`, `stop`, `_schedulePoll` | `static/src/payment/payment_qris.js:56-73` | none | **Out of scope**: timer handles and watcher state belong to the caller; the decisions the timer feeds are ported below. |
| `PaymentQris._poll` | `static/src/payment/payment_qris.js:75-108` | `qrisPollBeforeCall`, `qrisPollAfterCall`, `qrisPollAfterError` | **Ported, verified** for a stopped watcher (before, in flight and after an error), the strict deadline (`now > deadline`), `pending` rescheduling, `paid` stopping, an unknown status failing as expired, and retrying after a failed RPC. |
| `PaymentQris._fail` | `static/src/payment/payment_qris.js:110-113` | poll actions of type `fail` | **Ported** as the action outcome; stopping and invoking the failure callback are caller wiring. |
| `PaymentQris._call` | `static/src/payment/payment_qris.js:115-125` | `qrisRpcRequest` | **Ported, verified** path, payload (`access_token`, `args`, `kwargs`) and `silent` option. The RPC is out of scope. |
| `PaymentPage.setup`, `_stopQrPayment`, `_stopQrTimer` | `static/src/payment/payment_page.js:10-16,80-84,107-113` | none | **Out of scope**: Owl lifecycle and timer handles. |
| `PaymentPage.showQrCode` | `static/src/payment/payment_page.js:18-23` | `showQrCode` | **Ported, verified** that kiosk QRIS shows the QR only when one exists and other methods keep the base getter. |
| `PaymentPage.startPayment` | `static/src/payment/payment_page.js:25-61` | none | **Gap**: the async orchestration between sending the draft order, creating the payment, watching it and starting the timer is UI/service glue. Its pure decisions are ported separately (`showQrCode`, `qrisCreateOutcome`, `qrTimerTick`, `qrPaymentFailedPlan`). |
| `PaymentPage._onQrPaymentFailed` | `static/src/payment/payment_page.js:63-78` | `qrPaymentFailedPlan` | **Ported, verified** as the plan (clear the QR, stop, flag the error, danger notification with the reason as title and the Retry hint). Adding the notification is out of scope. |
| `PaymentPage.formattedQrCountdown` | `static/src/payment/payment_page.js:86-88` | `formatQrCountdown` | **Ported, verified** against luxon `Duration.fromObject({ seconds }).toFormat("m:ss")` for `0:00`, `0:05`, `0:59`, `1:00`, `1:05`, `10:00`, `60:00` and a fractional `1:30.5`. |
| `PaymentPage._startQrTimer` tick | `static/src/payment/payment_page.js:90-105` | `qrTimerTick` | **Ported, verified** that the remaining seconds are rounded up, clamped at zero and flag when the interval must stop. `setInterval` is out of scope. |
| Countdown template | `static/src/payment/payment_page.xml:6-14` | `qrCountdownDisplay` | **Ported, verified** for hidden (no countdown or payment error), `Time remaining: m:ss` and `Payment expired`. The `_t` translation and the markup/classes are out of scope. |

### Verified versus unknown

Verified by `packages/addon-l10n-id-pos-self-order-qris/tests/` (69 tests): every
branch listed above, the exact domain leaves and QRIS context, the call order and
arguments of the bank helpers, the truncation and boundary cases of the countdown and
status, and the source strings.

Unknown or not implemented:

- ORM fields, recordsets, searches, access rules, `sudo`, payment registration and
  order state transitions (`_kiosk_qr_settle`).
- The QRIS acquirer HTTP API, status aggregation recordset methods, error classes and
  logging.
- The bus notification `_send_payment_result` and the kiosk confirmation page.
- Timers, Owl lifecycle hooks, the `SelfOrder` service, notifications and the
  `startPayment` orchestration.
- QR image/data-URL rendering and the countdown markup and translations.
- The EMVCo payload builder, which is the `l10n_id` parent's behavior and is injected
  through `KioskQrBankSource`.

### Registration

The package is a Bun workspace package (`packages/*`) and is recorded in
`bun.lock`. It declares no addon dependency, so no `.dependency-cruiser.cjs` tier is
added; the repository has no root `tsconfig.json` with project references, so there
is nothing to register there either.

Evidence: `odoo-old/addons/l10n_id_pos_self_order_qris/` (Odoo 20 @ 67611077d3ee),
including `models/pos_payment_method.py`, `static/src/payment/payment_qris.js`,
`static/src/payment/payment_page.js` and `static/src/payment/payment_page.xml`; the
parent QR helpers in `odoo-old/addons/l10n_id/models/res_bank.py:41-119`; and the
tests under `packages/addon-l10n-id-pos-self-order-qris/tests/`.
