# POS Cashmatic

## Scope

Odoo 20 `pos_cashmatic` integrates Point of Sale with a Cashmatic cash machine
(`depends: ['point_of_sale']`). It extends `pos.payment.method` with Cashmatic
connection fields and exposes a POS payment terminal (JS service + payment
interface) that starts/cancels payments or withdrawals and polls device status.

The rewrite adds `packages/addon-pos-cashmatic`: one root entry point,
`packages/addon-pos-cashmatic/index.ts`, with `lib/` private. Tests import
only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-pos-cashmatic` sits in tier 5 (depends on
`point_of_sale` in Odoo, which itself depends on account/product/resource/
barcodes/digest/phone_validation; `addon-point-of-sale` is present in this repo
but not listed in `ADDON_TIERS`, so no tier rule is emitted against it).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_cashmatic/`). Line numbers are that checkout's.

"Ported" means the pure body is in `addon-pos-cashmatic` and unit-tested; it
does not mean the ORM wiring, views, assets, HTTP transport or OWL frontend is
ported.

## Method mapping

### `pos.payment.method` (`models/pos_payment_method.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `cashmatic_ip`, `cashmatic_username`, `cashmatic_password`, `cashmatic_use_lna` fields | `7-10` | `CASHMATIC_POS_DATA_FIELDS` | **Partially ported**: the field names are captured for the POS data payload. Gap: ORM field declarations/storage and the password/boolean semantics are not modeled. Evidence: `tests/cashmatic.test.ts`. |
| `_get_cash_machine_selection` | `12-13` | `cashmaticMachineSelection` | **Ported**: appends `('cashmatic', 'Cashmatic')` to the inherited selection. Evidence: `tests/cashmatic.test.ts`. |
| `_load_pos_data_fields` | `15-16` | `cashmaticPosDataFields` | **Ported**: appends the four Cashmatic fields to the inherited field list. Evidence: `tests/cashmatic.test.ts`. |

### `CashmaticService` (`static/src/cashmatic_service.js`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `CashmaticError` | `4-9` | `cashmaticHttpError` | **Ported**: constructs an Error carrying `name='CashmaticError'` and `status`. Evidence: `tests/cashmatic.test.ts`. |
| `HTTPS_PORT`, `HTTP_PORT`, `POST_REQUESTS` | `11-21` | `HTTPS_PORT`, `HTTP_PORT`, `POST_REQUESTS` | **Ported**: constant values match the Odoo service. Evidence: `tests/cashmatic.test.ts`. |
| `connect` | `24-31` | none | **Out of scope**: stores ip/credentials/forceHttp/token and a reactive OWL proxy state. |
| `_sendRequest` | `33-72` | `buildCashmaticUrl`, `isCashmaticTimeoutErrorName`, `cashmaticErrorMessageForTransport`, `cashmaticHttpError`, `cashmaticResponseErrorMessage` | **Partially ported**: URL construction (forceHttp => `http:` + port 80, else browser protocol + port 50301), timeout/abort mapping to `"Cashmatic device unreachable"`, non-ok HTTP error mapping, and non-zero device `code` message mapping are ported. Gaps: the `fetch` call, 5s abort signal, JSON headers/body, bearer token, `targetAddressSpace` local-network option, and JSON parsing are runtime/browser concerns. Evidence: `tests/cashmatic.test.ts` and Odoo `static/tests/cashmatic_service.test.js`. |
| `cancelCurrentPayment` | `74-78` | `POST_REQUESTS.cancelPayment`, `decideCashmaticPoll` | **Partially ported**: endpoint identity and poll/status decision are ported. Gap: renew/login + request + poll loop orchestration is runtime. Evidence: `tests/cashmatic.test.ts`. |
| `sendPaymentRequest` | `79-88` | `POST_REQUESTS.startPayment`, `toCashmaticCents`, `cashmaticPaymentKind`, `cashmaticPaymentOperation`, `cashmaticRequestAmount` | **Partially ported**: amount cents conversion and payment endpoint/kind decisions are ported. Gap: state reset, renew/login, request and poll loop orchestration are runtime. Evidence: `tests/cashmatic.test.ts`. |
| `sendWithdrawalRequest` | `90-99` | `POST_REQUESTS.startWithdrawal`, `cashmaticRequestAmount` | **Partially ported**: withdrawal endpoint and absolute-amount decision are ported. Gap: runtime orchestration. Evidence: `tests/cashmatic.test.ts`. |
| `_cashmaticStatus` | `101-118` | `decideCashmaticPoll`, `CASHMATIC_POLL_DELAY_MS`, `isCashmaticAuthFailureStatus`, `shouldReportNotDispensed` | **Partially ported**: non-idle => poll with inserted/dispensed, idle => read last transaction `notDispensed`, 200ms poll delay, and 401/403 auth-retry decision are ported. Gap: the async polling loop, state mutation and recursive retry are runtime. Evidence: `tests/cashmatic.test.ts`, Odoo `static/tests/cashmatic_service.test.js` (success, notDispensed, cancel). |
| `renewOrLogin` | `119-137` | `cashmaticTokenFromResponse`, `POST_REQUESTS.renewToken`, `POST_REQUESTS.login` | **Partially ported**: the token-presence decision (usable token vs fallback to login / missing-token error) is ported. Gap: the try/catch request flow and token mutation are runtime. Evidence: `tests/cashmatic.test.ts`, Odoo `static/tests/cashmatic_service.test.js` (`renewOrLogin`). |

### `PaymentCashmatic` (`static/src/app/payment_cashmatic.js`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `setup` | `11-21` | none | **Out of scope**: OWL setup, dialog/service wiring, CashmaticService construction. |
| `paymentLine` | `23-35` | `isActionableCashmaticPaymentLine`, `findActionableCashmaticPaymentLine`, `CASHMATIC_ACTIONABLE_PAYMENT_STATUSES` | **Ported**: selects the waiting/waitingCancel payment line for the current payment method. Evidence: `tests/cashmatic.test.ts`. |
| `sendPaymentRequest` | `37-77` | `toCashmaticCents`, `cashmaticPaymentKind`, `cashmaticRequestAmount`, `shouldReportNotDispensed`, `cashmaticPaymentFailedMessage` | **Partially ported**: cents conversion, negative=>withdrawal/positive=>payment decision, notDispensed reporting decision and failure message shape are ported. Gaps: cancelling flag, order reference, service calls, dialog display and control flow are OWL/runtime. Evidence: `tests/cashmatic.test.ts`. |
| `sendPaymentCancel` | `79-93` | `shouldReportNotDispensed`, `cashmaticCancellationFailedMessage` | **Partially ported**: notDispensed reporting decision and failure message shape are ported. Gap: cancelling flag, service call, dialog display and control flow are OWL/runtime. Evidence: `tests/cashmatic.test.ts`. |
| `onForceDone` | `95-97` | none | **Out of scope**: calls `cancelCurrentPayment()` on the live service. |
| `amountInserted` / `amountDispensed` | `99-105` | `fromCashmaticCents` | **Partially ported**: cents-to-amount conversion is ported; caller supplies currency rounding. Gap: reactive service state and POS currency access. Evidence: `tests/cashmatic.test.ts`. |
| `cashmaticAmountToPosAmount` | `107-110` | `fromCashmaticCents` | **Ported**: divides cents by 100 and applies the provided rounding function (Odoo rounds with `pos.config.currency_id.round`). Evidence: `tests/cashmatic.test.ts`. |
| `showDispenseError` | `112-122` | `cashmaticDispenseErrorMessage`, `shouldReportNotDispensed` | **Partially ported**: message shape and positive-notDispensed condition are ported. Gap: currency formatting and dialog display are runtime/UI. Evidence: `tests/cashmatic.test.ts`. |
| `showError` | `124-129` | `CASHMATIC_ERROR_TITLE` | **Partially ported**: error title is ported. Gap: dialog display is runtime/UI. Evidence: `tests/cashmatic.test.ts`. |
| payment provider registration | `132` | `CASHMATIC_PAYMENT_PROVIDER` | **Partially ported**: provider key is captured. Gap: POS payment-provider registry wiring is runtime. Evidence: `tests/cashmatic.test.ts`. |

## Out of scope

- `views/pos_payment_method_views.xml` (Cashmatic settings form view extension).
- `static/src/app/screens/payment_screen/payment_lines/payment_lines.xml` (QWeb
  extension showing dispensed cash amount on waiting cashmatic lines).
- `data/neutralize.sql` (sets `cashmatic_ip` to `0.0.0.0`; data neutralization,
  not business logic).
- `__manifest__.py` asset bundles and module metadata.
- i18n `.po` files.
- The actual HTTP client, 200ms polling loop, OWL/reactive state, POS
  dialog/currency/registry integration, and ORM record access.

## Unknown / not verified

- No Python tests exist in Odoo 20 for `pos_cashmatic`; behavioral evidence for
  the service comes from `static/tests/cashmatic_service.test.js` and source
  inspection. The ported decisions match that evidence.
- End-to-end device communication (real Cashmatic HTTP API, token expiry timing,
  `targetAddressSpace` local-network fetch option, and browser protocol
  handling) is runtime-coupled and was not executed here.
- The POS frontend flow (PaymentInterface lifecycle, cancelling race, currency
  rounding/formatting via `pos.config.currency_id`, and dialog UX) is only
  represented by pure decision helpers; full UI parity is **unknown**.

## Evidence

- `packages/addon-pos-cashmatic/tests/cashmatic.test.ts`
- Odoo 20 source: `odoo-old/addons/pos_cashmatic/` at `67611077d3ee`
  (notably `models/pos_payment_method.py`, `static/src/cashmatic_service.js`,
  `static/src/app/payment_cashmatic.js`,
  `static/tests/cashmatic_service.test.js`)
