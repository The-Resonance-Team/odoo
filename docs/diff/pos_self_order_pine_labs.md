# POS Self Order Pine Labs

## Scope

Odoo 20 `pos_self_order_pine_labs` bridges self-order kiosk payments to Pine
Labs (`depends: ['pos_pine_labs', 'pos_self_order']`, `auto_install: True`).
It adds a Pine-Labs-specific kiosk payment request on `pos.payment.method`, two
self-order controller routes (fetch status / cancel), and kiosk frontend patches
that poll the terminal and report errors.

The rewrite adds `packages/addon-pos-self-order-pine-labs`: one root entry
point, `packages/addon-pos-self-order-pine-labs/index.ts`, with `lib/` private.
Tests import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-pos-self-order-pine-labs` sits in tier 6,
above the tiers where its Odoo deps (`pos_pine_labs`, `pos_self_order`) would
land; neither dependency exists as a package in this workspace, so the package
has no intra-repo addon imports.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_self_order_pine_labs/`). Line numbers are that
checkout's.

"Ported" means the pure decision is in `addon-pos-self-order-pine-labs` and
unit-tested; it does not mean the HTTP controller, ORM writes, POS bus, or OWL
frontend is ported. Those runtime surfaces are out of scope.

## Method mapping

### `pos.payment.method` (`models/pos_payment_method.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_payment_request_from_kiosk` | `10-27` | `buildKioskPaymentRequest`, `toPaisa`, `enrichKioskPaymentResponse` | **Partially ported**: the Pine Labs branch builds the paisa amount (`amount_total * 100`), deterministic transaction number and sequence `'1'`, then attaches `payment_ref_no` and `pine_labs_signature` when a Plutus reference is returned. The `payment_provider != 'pine_labs' => super()` dispatch, `pine_labs_make_payment_request` call and ORM/env access are runtime-coupled. Evidence: `tests/payment-method.test.ts`. |
| `_pine_labs_get_transaction_number` | `29-32` | `buildPineLabsTransactionNumber` | **Ported**: returns `${config_id.id}/${order.uuid}/${self.id}/${order.currency_id.name}/${order.amount_total}`. Evidence: `tests/payment-method.test.ts`. |
| `_pine_labs_sign_transaction` | `34-41` | `buildPineLabsSignaturePayload`, `buildPineLabsHmacMessage`, `signPineLabsHmacSha256`, `isPineLabsSignatureValid`, `constantTimeEqual` | **Partially ported**: the signed payload (`plutusTransactionReferenceID/transactionNumber`), Odoo HMAC message shape (`repr((scope, message))`) and HMAC-SHA256 hex digest are ported with an explicit secret and constant-time comparison. Odoo's secret resolution (`env['ir.config_parameter'].get_str('database.secret')` via `odoo.tools.misc.hmac`) is runtime-coupled and not reproduced. Evidence: `tests/payment-method.test.ts`. |

### `PosSelfOrderPineLabsController` (`controllers/orders.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `pine_labs_fetch_payment_status` | `12-60` | `isPineLabsKioskRequestAllowed`, `isPineLabsSignatureValid`, `isPineLabsTxnApproved`, `isDuplicatePineLabsPayment`, `buildApprovedPineLabsPaymentValues` | **Partially ported**: access guard (config/order token/method configured), Plutus-ref presence + constant-time signature check, TXN APPROVED decision, duplicate payment guard (same method + Plutus ref + transaction id), and the approved `pos.payment` value mapping (including card last 4 chars) are ported. HTTP/jsonrpc routing, `_verify_pos_config`, ORM searches, `pine_labs_fetch_payment_status` provider call, `order.add_payment`, `action_pos_order_paid`, `_send_payment_result('Success')`, and `NotFound`/`Unauthorized` raising are runtime-coupled. Evidence: `tests/controller.test.ts`, `tests/payment-method.test.ts` (security cases mirror `tests/test_pine_labs_payment_status.py`). |
| `pine_labs_cancel_transaction` | `62-73` | `isPineLabsKioskRequestAllowed`, `buildPineLabsCancelRequest` | **Partially ported**: access guard and cancel payload shape (paisa amount, Plutus ref, order token) are ported. HTTP/jsonrpc routing, ORM searches, `pine_labs_cancel_payment_request` delegation and `NotFound` raising are runtime-coupled. Evidence: `tests/controller.test.ts`. |

### Frontend (`static/src/app/`)

| Odoo 20 asset | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `pine_labs.js` `PineLabs` | `static/src/app/pine_labs.js` | `PINE_LABS_POLL_INTERVAL_MS`, `PINE_LABS_INACTIVITY_TIMEOUT_MS`, `PINE_LABS_KIOSK_ROUTES`, `buildPineLabsCancelRequest` | **Partially ported**: poll interval (5000 ms), inactivity timeout (110000 ms), kiosk route names, and cancel payload arithmetic are captured as pure constants/helpers. The OWL/browser client (RPC, localStorage, polling loop, inactivity cancel, error notification) is UI/runtime-coupled and not ported. Evidence: `tests/controller.test.ts`. |
| `services/self_order_service.js` patch | `static/src/app/services/self_order_service.js` | none | **Out of scope**: OWL service patch wiring Pine Labs into the self-order service. |
| `pages/payment_page.js` patch | `static/src/app/pages/payment_page.js` | none | **Out of scope**: OWL payment-page patch that routes Pine Labs provider to `startPayment`. |

## Parity decisions

- **Transaction binding is exact**: the transaction number keeps Odoo's field
  order and raw string interpolation, so amount/currency/order identity changes
  invalidate signatures exactly as in Odoo.
- **Signature verification is fail-closed**: missing/empty Plutus reference or
  missing/forged signature is rejected before any approval side effect, matching
  `test_missing_or_forged_signature_is_rejected`.
- **Duplicate guard is exact**: a TXN APPROVED status is rejected when an
  existing payment matches the same method, Plutus reference and transaction log
  id.
- **No ORM/HTTP/UI parity claimed**: controller exceptions, POS order state
  transitions, bus notifications, and the kiosk polling UI are not ported.

## Evidence

- Odoo 20 source: `odoo-old/addons/pos_self_order_pine_labs/` at commit
  `67611077d3ee` (manifest, model, controller, static patches, tests).
- Rewrite: `packages/addon-pos-self-order-pine-labs/` (`index.ts`, `lib/constants.ts`,
  `lib/payment-method.ts`, `lib/controller.ts`).
- Tests: `packages/addon-pos-self-order-pine-labs/tests/payment-method.test.ts`,
  `packages/addon-pos-self-order-pine-labs/tests/controller.test.ts`.

## Gaps / out of scope

- No `pos_pine_labs` / `pos_self_order` package dependencies exist in this
  workspace; this package ports only the addon-specific pure decisions and does
  not import those addons.
- Odoo HTTP/jsonrpc controllers, `_verify_pos_config`, ORM search/create/write,
  `action_pos_order_paid`, `_send_payment_result`, and werkzeug errors.
- `pine_labs_make_payment_request` / `pine_labs_fetch_payment_status` /
  `pine_labs_cancel_payment_request` provider calls (owned by `pos_pine_labs`).
- Odoo secret derivation from `ir.config_parameter` (database.secret) for
  HMAC; callers supply the secret.
- OWL/browser kiosk patches and localStorage polling state machine.
- Asset bundle / manifest auto-install wiring (no runtime manifest system in
  this repo).
