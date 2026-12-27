# POS Razorpay

## Scope

Odoo 20 `pos_razorpay` integrates Point of Sale with a Razorpay payment
terminal (`depends: ['point_of_sale']`). It extends `pos.payment.method` with
Razorpay credentials/mode fields and RPC methods that call the Razorpay POS
(ezetap) API, extends `pos.payment` with Razorpay transaction reference fields,
and adds frontend payment-interface/payment-screen/store logic for payment,
polling, cancellation and refunds.

The rewrite adds `packages/addon-pos-razorpay`: one root entry point,
`packages/addon-pos-razorpay/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-pos-razorpay` sits in tier 5, above `addon-point-of-sale` (tier 4),
matching the Odoo dependency.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_razorpay/` unless stated otherwise).

"Ported" means the pure body is in `addon-pos-razorpay` and unit-tested; it
does not mean ORM wiring, HTTP transport, views, data or the OWL frontend is
ported. Unknown behavior is marked unknown.

## Method mapping

### `pos.payment.method` (`models/pos_payment_method.py`)

| Odoo 20 method/field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `razorpay_tid`, `razorpay_allowed_payment_modes`, `razorpay_username`, `razorpay_api_key`, `razorpay_test_mode` fields | `10-14` | `RazorpayPaymentMethodConfig`, `toRazorpayConfig`, `normalizeAllowedPaymentMode` | **Ported as pure config shape**: field values are normalized into a config DTO (default allowed mode falls back to `all`, test mode coerced to boolean). ORM field definitions/storage are out of scope. Evidence: `tests/pos_razorpay.test.ts`. |
| `_get_terminal_provider_selection` | `18-19` | `addRazorpayProviderSelection` | **Ported**: appends `('razorpay', 'Razorpay')`. Evidence: `tests/pos_razorpay.test.ts`. |
| `_check_razorpay_terminal` | `121-124` | `isRazorpayCurrencyAllowed`, `checkRazorpayTerminalCurrency` | **Ported**: Razorpay methods are valid only when company currency is INR. The caller raises the `UserError`. Evidence: `tests/pos_razorpay.test.ts`. |
| `razorpay_make_payment_request` | `64-84` | `buildRazorpayPaymentRequestBody`, `normalizeRazorpayPaymentResponse` | **Partially ported**: request body composition and response normalization are ported. Gap: the RPC/ORM method and HTTP call are out of scope. Evidence: `tests/pos_razorpay.test.ts`. |
| `razorpay_fetch_payment_status` | `86-128` | `normalizeRazorpayStatusResponse` | **Partially ported**: the status/messageCode decision tree is ported (AUTHORIZED done payload, VOIDED/AUTHORIZED_REFUNDED, FAILED/CANCELED, queued/received/sent pending states, default error). Gap: request dispatch is out of scope. Evidence: `tests/pos_razorpay.test.ts`. |
| `razorpay_cancel_payment_request` | `130-139` | `normalizeRazorpayCancelResponse` | **Partially ported**: the Odoo quirk is preserved — a successful cancel returns an `error` payload carrying "Razorpay POS transaction canceled successfully", while API failures return `errorMessage`. Gap: request dispatch is out of scope. Evidence: `tests/pos_razorpay.test.ts`. |
| `razorpay_make_refund_request` | `24-62` | `normalizeRazorpayRefundResponse` | **Partially ported**: success payload field mapping and default error are ported. Gap: endpoint selection (`unified/refund` vs `void`) is exposed by `getRazorpayBaseUrl` but the RPC request dispatch is out of scope. Evidence: `tests/pos_razorpay.test.ts`. |

### `razorpay.pos.request` (`models/razorpay_pos_request.py`)

| Odoo 20 method/field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `__init__` / request timeout | `11-20` | `toRazorpayConfig` | **Partially ported**: config capture is represented by the config DTO. Gap: `requests.Session`, sudo API key access and `REQUEST_TIMEOUT = 10` transport behavior are out of scope. |
| `_razorpay_get_endpoint` | `21-29` | `getRazorpayBaseUrl`, `getRazorpayEndpointUrl` | **Ported**: v2 payment base for `unified/refund`/`void`, v3 p2padapter for others; demo vs production by test mode. Evidence: `tests/pos_razorpay.test.ts`. |
| `_call_razorpay` | `31-50` | `mapRazorpayTransportError` | **Gap**: HTTP POST, status raising, JSON decode and logging are not ported. The pure error-shape mapping for request/decode failures is ported. Evidence: `tests/pos_razorpay.test.ts`. |
| `_razorpay_get_payment_request_body` | `52-61` | `buildRazorpayPaymentRequestBody`, `razorpayDeviceId` | **Ported**: `pushTo.deviceId` is `<tid>|ezetap_android`; payment mode is uppercased only when requested; username/appKey are merged. Evidence: `tests/pos_razorpay.test.ts`. |
| `_razorpay_get_request_parameters` | `63-67` | `buildRazorpayRequestParameters` | **Ported**. Evidence: `tests/pos_razorpay.test.ts`. |

### `pos.payment` (`models/pos_payment.py`)

| Odoo 20 field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `razorpay_reverse_ref_no`, `razorpay_p2p_request_id` | `6-8` | none (documented DTO fields only where needed) | **Gap**: ORM storage fields are not modeled as a DB schema in this package. Their values are carried through response normalization/refund selection inputs where relevant. |

### Frontend (`static/src/**`)

| Odoo 20 source | Rewrite entry point | Status and evidence |
| --- | --- | --- |
| `payment_razorpay.js` reference composition, negative-amount guard, refund action decision, reference mismatch, queue/inactivity constants, GMT+5:30 time conversion | `buildRazorpayReferenceHashInput`, `buildRazorpayReferenceId`, `hashRazorpayReference`, `canProcessRazorpayPayment`, `decideRazorpayRefundAction`, `razorpayRefundErrorMessage`, `isRazorpayReferenceMatch`, `razorpayCreatedTimeToUtcMs`, `formatRazorpayUtcIso`, timeout/message constants | **Partially ported**: pure decisions/constants are ported. The SHA1 is computed with Bun's `CryptoHasher('sha1')` over the same input composition as Odoo's `Sha1.hash`. Gaps: OWL service lifecycle, polling loop, dialogs, router screen checks, ORM calls, and UI status mutation are out of scope. Evidence: `tests/pos_razorpay.test.ts`. |
| `payment_screen.js` refund line selection/blocking and amount | `selectRazorpayRefundOriginalLine`, `shouldBlockNewRazorpayRefundLine`, `computeRazorpayRefundLineAmount` | **Partially ported**: selection/blocking/amount decisions are ported. Gap: OWL screen mutation and notifications are out of scope. Evidence: `tests/pos_razorpay.test.ts`. |
| `pos_store.js` auto refund line planning | `planRazorpayAutoRefundLines` | **Partially ported**: exact-total copy and partial razorpay-then-other fill plan is ported. Gap: store/order mutation is out of scope. Evidence: `tests/pos_razorpay.test.ts`. |
| `overrides/models/pos_payment.js` | none | **Gap**: POS frontend model uiState override is out of scope. |

### Data, views, tests

| Odoo 20 source | Status |
| --- | --- |
| `views/pos_payment_method_views.xml` | **Out of scope**: view/form wiring. |
| `data/neutralize.sql` | **Out of scope**: DB neutralization SQL. |
| `static/tests/tours/razorpay_tour.js`, `tests/test_basic.py` | **Out of scope**: browser tours / Odoo HTTP-case tests. The pure decisions they exercise (payment/refund/cancel flows) are covered by unit tests where representable. |
| i18n `.po`/`.pot` | **Out of scope**: translations. |

## Evidence

- Odoo 20 source: `odoo-old/addons/pos_razorpay` at `67611077d3ee`.
- Rewrite code: `packages/addon-pos-razorpay/index.ts`, `packages/addon-pos-razorpay/lib/*.ts`.
- Tests: `packages/addon-pos-razorpay/tests/pos_razorpay.test.ts` (run with `bun test` in the package).

## Unknown / intentionally unported

- **Unknown**: live Razorpay/ezeTap device protocol behavior beyond the request/response shapes present in source (real terminal timing, undocumented error codes, settlement edge cases not encoded in source). Evidence: no live terminal in this environment; only source-observed behavior was ported.
- **Gap**: HTTP transport, credentials-in-transit handling, ORM model/storage, and OWL UI flow are not ported.
- **Gap**: `pos.payment` schema columns (`razorpay_reverse_ref_no`, `razorpay_p2p_request_id`) are not added to `pkg-db` in this change.
