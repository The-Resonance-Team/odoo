# POS Cashdro

## Scope

Odoo 20 `pos_cashdro` integrates POS cash payments with a Cashdro automatic
cash machine. It extends `pos.payment.method` with Cashdro connection fields
and a `cashdro` cash-machine provider, adds a POS frontend payment interface
that starts/cancels/polls Cashdro operations over the Cashdro v3 webservice,
and adds backend admin buttons for logs and diagnostics.

The rewrite adds `packages/addon-pos-cashdro`: one root entry point,
`packages/addon-pos-cashdro/index.ts`, with `lib/` private. Tests import
only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-pos-cashdro` sits in tier 5, above the
`point_of_sale` addon it extends.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_cashdro/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure decision is in `addon-pos-cashdro` and unit-tested;
it does not mean the OWL UI, browser fetch runtime, ORM wiring, views, assets
or SQL execution around it are ported.

## Method mapping

### `pos.payment.method` (`models/pos_payment_method.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `cashdro_ip`, `cashdro_username`, `cashdro_password`, `cashdro_use_lna` fields | `7-10` | `CASHDRO_PAYMENT_METHOD_FIELDS`, `CashdroPaymentMethodValues` | **Ported**: the field names and value shape are represented as pure data. The ORM field definitions and secret storage are out of scope. `tests/protocol.test.ts`. |
| `_get_cash_machine_selection` | `12-13` | `getCashMachineSelection` | **Ported**: appends `('cashdro', 'Cashdro')` to the existing selection. |
| `_load_pos_data_fields` | `15-16` | `getLoadedPosDataFields` | **Ported**: adds the four Cashdro connection fields to the loaded POS data payload. |

### `CashdroService` (`static/src/cashdro_service.js`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `CASHDRO_URL`, `OPERATION_STATE`, `SUCCESS_RESULT_CODE`, `PAYMENT_TRANSACTION_TYPE`, `REFUND_TRANSACTION_TYPE` | `5-38` | `CASHDRO_URL`, `OPERATION_STATE`, `SUCCESS_RESULT_CODE`, `PAYMENT_TRANSACTION_TYPE`, `REFUND_TRANSACTION_TYPE`, `CANCEL_TRANSACTION_TYPE`, `CASHDRO_POLL_DELAY_MS`, `CASHDRO_REQUEST_TIMEOUT_MS` | **Ported**: protocol constants are preserved, including the cancel/finish transaction type (`3`) and polling/timeout durations. |
| `setup` / `_resetState` | `45-90` | `selectCashdroProtocol` | **Partial**: the force-HTTP/default-protocol decision is ported. The mutable service state, Owl proxy and logger are runtime concerns and out of scope. |
| `connect` | `57-67` | `buildCashdroRequestUrl` input shape | **Partial**: connection inputs are represented; the mutable connect/reset side effect is out of scope. |
| `sendPaymentRequest` | `73-86` | `getCashdroOperationType`, `buildStartOperationParams`, `buildAcknowledgeOperationParams` | **Ported**: negative amounts select refund type `3`, positive/payment amounts select type `4`, amount is serialized as the absolute cents string, and the operation id is acknowledged. The HTTP calls and sequencing remain the caller's responsibility. Odoo JS case: `static/tests/cashdro_service.test.js` "works correctly for successful payment" / "throws error if Cashdro returns error". |
| `getCurrentlyExecutingOperation` | `89-95` | `extractExecutingOperationId` | **Ported**: returns the operation id only when present and greater than zero. |
| `cancelPayment` | `98-103` | `buildCancelOperationParams` | **Ported**: cancellation uses `finishOperation` with type `3`. Odoo JS case: "cancelPayment". |
| `waitForPaymentCompletion` | `106-121` | `extractAmountInserted`, `isOperationFinished` | **Partial**: amount-inserted extraction and finished-state detection are ported. The recursive 3s polling loop and mutable UI state are out of scope. Odoo JS case: "polls payment status until complete". |
| `_sendRequest` | `128-171` | `buildCashdroRequestUrl`, `parseCashdroResponse`, `CASHDRO_NETWORK_ERROR_MESSAGE` | **Partial**: URL construction, success/error envelope parsing and the network-error message are ported. The actual `fetch`, local-network target address space, 10s abort signal, and logging are out of scope. |
| `_log` | `177-183` | none | **Out of scope**: browser/logger formatting. |

### `PaymentCashdro` (`static/src/app/payment_cashdro.js`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `setup`, `connect`, service wiring | `9-20` | `CASHDRO_PROVIDER` | **Partial**: the Cashdro provider key is preserved. OWL service wiring is out of scope. |
| `paymentLine` / `operationId` | `23-40` | `isActiveCashdroPaymentStatus` | **Partial**: active waiting/waitingCancel status selection is ported. POS model selection is out of scope. |
| `amountInserted` | `42-44` | `cashdroAmountToPosAmount` | **Ported**: inserted cents are converted through the POS currency decimal places and rounded by the caller-supplied currency round. |
| `resumePaymentInProgress`, `isOperationAlreadyExecuting`, dialog flow | `46-103` | none | **Out of scope**: POS UI dialogs, async control flow and kiosk/confirmation behavior. |
| `waitForPaymentResponse` | `105-132` | `resolveCashdroCompletion` | **Ported** for the amount decision: money in/out are converted from cents, net amount is `round(moneyIn - moneyOut)`, a zero net amount is treated as cancelled, otherwise the operation id becomes the transaction id and the net amount is paid. UI mutation/cancellation resolver wiring is out of scope. |
| `sendPaymentRequest` | `134-160` | `posAmountToCashdroCents`, `buildStartOperationParams` | **Partial**: cents conversion uses `Math.round(amount * 10^decimal_places)` and start params preserve the refund/payment type decision. The busy-check/UI/error handling is out of scope. |
| `sendPaymentCancel` / `onForceDone` | `162-184` | `buildCancelOperationParams` | **Partial**: cancel operation payload is ported; promise/dialog resolution is out of scope. |
| `cashdroAmountToPosAmount` | `191-197` | `cashdroAmountToPosAmount` | **Ported**: string or number cents are parsed, divided by `10^decimal_places`, then rounded with the currency rounding callback. |
| `showError` | `200-205` | none | **Out of scope**: dialog rendering. |

### Backend admin / assets / data

| Odoo 20 source | Rewrite entry point | Status and evidence |
| --- | --- | --- |
| `static/src/backend/cashdro_admin_buttons/cashdro_admin_buttons.js` `downloadLogs` / `openDiagnosticsPage` | `buildCashdroLogFilename`, `buildCashdroDiagnosticsUrl` | **Partial**: log filename and diagnostics URL decisions are ported. OWL widget, browser download/open, notification and LNA hook are out of scope. |
| `static/src/backend/cashdro_admin_buttons/cashdro_admin_buttons.xml`, `views/pos_payment_method_views.xml`, `__manifest__.py` assets | none | **Out of scope**: UI templates, view XML, asset bundles. |
| `data/neutralize.sql` | `CASHDRO_NEUTRALIZE_SQL` | **Partial**: the SQL statement is preserved as a constant for parity/reference; database execution is out of scope. |

## Evidence

- Odoo JS tests: `addons/pos_cashdro/static/tests/cashdro_service.test.js` (`connect`, `sendPaymentRequest`, `waitForPaymentCompletion`, `cancelPayment`) — not executed here because the Odoo HOOT/browser test harness is not part of this Bun package.
- Rewrite unit tests: `packages/addon-pos-cashdro/tests/protocol.test.ts` (protocol constants, URL building, start/ack/ask/cancel params, response parsing, executing id/amount extraction, completion resolution, amount conversion, diagnostics/log filename, payment-method field/selection/neutralize decisions).

## Intentional differences

- The browser `fetch`, 10s abort timeout, local-network `targetAddressSpace`, Owl reactive state, dialogs, POS model mutations and logger integration are not reimplemented; the package exposes pure protocol and decision helpers instead.
- `parseCashdroResponse` throws a plain `Error` with the Cashdro `errorMessage` (or a generic fallback) so callers can map transport/UI errors as Odoo does.
- `cashdroAmountToPosAmount`/completion resolution take an explicit decimal-places value and rounding callback; Odoo reads currency decimal places and `currency.round()` from POS records.
- Diagnostics/log helpers return strings; actual browser open/download side effects remain in UI code.

## Gaps and unknowns

- **Unknown (not ported):** end-to-end Cashdro hardware/proxy behavior (real device responses, network/auth failures beyond the mapped TypeError message, local network access permissions, and timing/race conditions during polling) is not verifiable without the Cashdro device/service.
- **Unknown (not ported):** POS frontend flow correctness in the live POS (order/payment line lifecycle, kiosk busy dialog, force-done/cancel races, receipt/session interaction) is not covered by pure unit tests.
- **Out of scope:** ORM field storage, view XML, asset bundling, backend widget rendering, and executing `data/neutralize.sql`.
- **Unported by design:** the recursive polling loop and service-local mutable state; callers should use the exported constants/helpers to drive their own runtime.
