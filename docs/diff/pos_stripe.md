# `pos_stripe` (Odoo 20) parity and port status

Source: `odoo-old/addons/pos_stripe` (pinned ref `67611077d3ee`).

Ported module: `packages/addon-pos-stripe` (package `@odoo/addon-pos-stripe`).

Goal: port the `pos_stripe` addon as a deep module with pure/domain decisions
behind the root entry point. Stripe Terminal SDK calls, HTTP requests, ORM
writes, dialogs, POS store mutations, views and assets are not ported.

## Scope

- `models/pos_payment_method.py`: Stripe POS payment-method extension
  (terminal selection, serial-number uniqueness, payment intent/refund/capture
  request shaping, account MCC extraction, provider action).
- `static/src/app/payment_stripe.js`: Stripe Terminal payment interface pure
  decisions (card brand extraction, pre-captured charge detection, tip-after-
  payment capture/deferral decision).
- `static/src/overrides/models/pos_payment.js`,
  `static/src/overrides/screens/payment_screen.js`,
  `static/src/overrides/screens/tip_screen.js`: pure decision helpers for the
  refund-match and zero-tip capture behaviors.

## Method map

### `pos.payment.method` (`models/pos_payment_method.py`)

| Odoo 20 method/field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_terminal_provider_selection` | `12-13` | `appendTerminalProviderSelection` | **Ported**: appends `('stripe', 'Stripe')`. |
| `stripe_serial_number` field | `16` | `STRIPE_POS_DATA_FIELDS` (field name) | **Ported** as the loaded field name; ORM field/copy semantics are out of scope. |
| `_load_pos_data_fields` | `18-22` | `appendPosDataFields` | **Ported**: appends `stripe_serial_number`. |
| `_allowed_actions_in_self_order` | `24-25` | `appendSelfOrderActions` | **Ported**: appends connection token, payment intent and capture actions. |
| `_check_stripe_serial_number` | `27-38` | `checkStripeSerialNumber` | **Ported** as a pure conflict decision (empty serial accepted; conflicting record yields the terminal and existing display name). The ORM search/raise is the caller's. Evidence: Odoo `test_serial_number_unique`. |
| `_get_stripe_payment_provider` | `40-49` | none | **Out of scope**: provider lookup and user error are ORM/service concerns. |
| `stripe_connection_token` | `51-55` | none | **Out of scope**: access check plus Stripe API request. |
| `_stripe_calculate_amount` | `53-55` | `stripeCalculateAmount` | **Ported**: `round(amount / currency.rounding)`. JS uses `Math.round` (matches the non-tie money cases exercised by Odoo); Python banker's-rounding ties are **unknown** in this port. Evidence: Odoo `test_payment_intent` / `test_capture_payment`. |
| `_stripe_check_access` | `57-60` | none | **Out of scope**: group/AccessError check. |
| `stripe_payment_intent` | `62-88` | `buildStripePaymentIntentParams` | **Ported** for param shaping: currency, minor-unit amount, `card_present`, manual capture; AUD+AU adds `manual_preferred`; CAD+CA adds `interac_present`. The provider call is out of scope. Evidence: Odoo `test_payment_intent`. |
| `stripe_refund` | `90-104` | `stripeRefundIdType`, `buildStripeRefundParams` | **Ported** for param shaping: `pi*` ids use `payment_intent`, others `charge`; amount is absolute minor units. The API call and ValidationError-to-dict wrapping are out of scope. Evidence: Odoo `test_refund`. |
| `stripe_capture_payment` | `106-131` | `buildStripeCaptureRequest` | **Ported**: capture endpoint URL-encodes the intent id; payload omitted when amount is absent, otherwise `amount_to_capture = round(amount / rounding)` with default rounding 0.01. The API call is out of scope. Evidence: Odoo `test_capture_payment`. |
| `stripe_account_mcc` | `133-139` | `extractStripeAccountMcc` | **Ported**: reads `business_profile.mcc` and returns `false` when missing. The API call/access check are out of scope. Evidence: Odoo `test_account_mcc`. |
| `action_stripe_key` | `141-150` | `buildStripeProviderAction` | **Ported** as the action dict shape. The provider lookup is the caller's. |

### `static/src/app/payment_stripe.js` (Stripe Terminal interface)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `getCardBrandFromPaymentMethodDetails` | `211-223` | `getCardBrandFromPaymentMethodDetails` | **Ported**: card_present brand, then interac_present brand, else empty string. |
| `_getCapturedCardAndTransactionId` | `135-160` | `getCapturedCardAndTransactionId` | **Ported**: interac_present and Australian `eftpos_au` charges are treated as already captured (returning card type and charge id); normal cards return `[false,false]`. Evidence: Odoo JS unit `does not capture interac payments`. |
| `canBeAdjusted` | `307-318` | `canBeAdjustedStripeLine` | **Ported**: tip-after-payment Stripe lines are adjustable except interac, `eftpos_au`, or explicitly unsupported overcapture. Evidence: Odoo JS unit tip/overcapture cases. |
| `captureAfterPayment` (decision) | `270-305` | `decideCaptureAfterPayment` | **Ported** for the capture/deferral decision and the unsupported-overcapture warning condition. The actual capture call, MCC fetch and dialog are out of scope. Evidence: Odoo JS unit `defers the capture to the tip when overcapture is supported` / `captures right away when overcapture is not supported`. |
| `collectPayment`, `collectRefund`, `sendPaymentRequest`, `sendPaymentCancel`, `stripeCancel`, `checkReader`, `connectReader`, `discoverReaders`, `createStripeTerminal`, `fetchPaymentIntentClientSecret`, `capturePayment`, `addTerminalTip`, `showOvercaptureNotSupportedError`, `sendPaymentAdjust`, `_showError` | whole file | none | **Out of scope**: Stripe Terminal SDK, async orchestration, dialogs, POS store mutation, logging and network/service calls. |

### POS overrides

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PosPayment.setup/updateRefundPaymentLine` | `overrides/models/pos_payment.js` | none | **Out of scope**: model field initialization/mutation; the refund id it carries is represented by `findStripeRefundMatch` input. |
| `PaymentScreen.addNewPaymentLine` (refund match) | `overrides/screens/payment_screen.js:5-28` | `findStripeRefundMatch` | **Ported** as the pure match decision (refund order + Stripe line with amount >= amount due). The UI line creation/mutation is out of scope. |
| `TipScreen.validateTip` (zero-tip Stripe capture) | `overrides/screens/tip_screen.js:5-17` | `shouldCaptureOnZeroTipValidation` | **Ported** as the capture condition. The capture call and super flow are out of scope. Evidence: Odoo JS unit `captures the payment when no tip is given`. |

## Intentional differences

- ORM recordsets/ids become plain values; Odoo `False` becomes `false`/`null`
  as in the source, never a Python object.
- Odoo raises `ValidationError`/`AccessError`/`UserError`; the port returns
  conflict/decision values and the caller raises.
- Stripe request payloads are returned as plain data (tuples/objects) rather
  than being sent; HTTP, auth and sudo are the caller's responsibility.
- `stripeCalculateAmount` uses JS `Math.round`; Python's banker's-rounding tie
  behavior is not reproduced and is marked unknown.

## Unknown / not verified

- Stripe Terminal SDK behavior, reader discovery/connection lifecycle, and
  real payment intent/charge object shapes beyond the fields read by the
  ported pure decisions.
- Python `round()` banker's-rounding tie cases for `_stripe_calculate_amount`
  and capture `amount_to_capture` (Odoo tests only cover non-tie values).
- The exact UI error messages/dialog behavior and the POS store mutations in
  the JS payment interface and overrides.
- Access-control parity (`_stripe_check_access`, `has_group`) and ORM
  constraint transaction behavior.
- The self-order/kiosk flow end to end (actions are exposed; runtime wiring is
  out of scope).

## Evidence

- Odoo source: `odoo-old/addons/pos_stripe` at ref `67611077d3ee`.
- Odoo Python tests: `addons/pos_stripe/tests/test_pos_payment_method.py`
  (`test_capture_payment`, `test_payment_intent`, `test_refund`,
  `test_account_mcc`, `test_access_requires_pos_user`,
  `test_serial_number_unique`).
- Odoo JS unit tests: `addons/pos_stripe/static/tests/unit/payment_stripe.test.js`
  (capture/deferral, interac, overcapture, zero-tip capture, terminal tip).
- Rewrite tests: `packages/addon-pos-stripe/tests/stripe.test.ts`.
