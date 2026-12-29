# POS DPO Pay

## Scope

Odoo 20 `pos_dpopay` integrates DPO Pay POS payment terminals with Point of
Sale (`depends: ['point_of_sale']`). It adds DPO Pay configuration and
transaction fields on `pos.payment.method` and `pos.payment`, sends terminal
requests (token generation, start/get-status/get-result/cancel), and provides an
OWL POS payment interface plus a payment-screen patch for the DPO Pay flow.

The rewrite adds `packages/addon-pos-dpopay`: one root entry point,
`packages/addon-pos-dpopay/index.ts`, with `lib/` private. Tests import only
that root file. The package is registered in `.dependency-cruiser.cjs` tier 5,
respecting the Odoo dependency on `point_of_sale` (no `addon-point-of-sale`
package exists in this branch, so no package import is declared).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_dpopay/`). Line numbers are that checkout's.

"Ported" means the pure decision/body is in `addon-pos-dpopay` and unit-tested;
it does not mean ORM wiring, HTTP transport, views, assets or the OWL runtime is
ported.

## Method mapping

### `pos.payment.method` (`models/pos_payment_method.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `dpopay_client_id`, `dpopay_client_secret`, `dpopay_mid`, `dpopay_tid`, `dpopay_payment_mode`, `dpopay_chain_id`, `dpopay_test_mode`, `dpopay_bearer_token` fields | `20-31` | `DPOPAY_PAYMENT_METHOD_FIELDS` | **Out of scope**: ORM/storage/groups. Field names exported for mapping. |
| `DPOPAY_DEFAULT_TIMEOUT = 60` | `14` | `DPOPAY_DEFAULT_TIMEOUT_SECONDS` | **Ported**: constant. Evidence: `tests/payment-method.test.ts`. |
| `_get_terminal_provider_selection` | `33-34` | `DPOPAY_PROVIDER` | **Partially ported**: provider value `dpopay` exported; selection-label extension is a POS model concern. Evidence: `tests/payment-method.test.ts`. |
| `_get_dpopay_transaction_type` | `36-39` | `getDpopayTransactionType` | **Ported**: `momo` => `pushPaymentDpoMomoSale`, otherwise `pushPaymentSale`. Evidence: `tests/payment-method.test.ts` (mirrors Odoo `test_send_dpopay_request_sets_transaction_type`). |
| `send_dpopay_request` | `41-45` | `buildDpopayRequestPayload`, `isValidDpopayEndpoint` | **Partially ported**: start-transaction payload enrichment and endpoint validation are ported as pure decisions. Gaps: `ensure_one()`, RPC/HTTP execution and token persistence are runtime. Evidence: `tests/payment-method.test.ts`. |
| `_get_dpopay_base_url` | `47-53` | `getDpopayBaseUrl`, `buildDpopayPaymentUrl`, `buildDpopayTokenUrl` | **Ported**: sandbox/production host selection and token vs terminal URL shape. Evidence: `tests/payment-method.test.ts`. |
| `_dpopay_headers` | `55-61` | `buildDpopayHeaders` | **Partially ported**: header shape (`Authorization: Bearer ...`, `Chain-ID`). Gap: token refresh/sudo read is runtime. Evidence: `tests/payment-method.test.ts`. |
| `_generate_dpopay_token` | `63-79` | `resolveDpopayAccessToken`, `buildDpopayTokenUrl` | **Partially ported**: token URL and access-token extraction/error decision. Gaps: HTTP GET, basic auth, `raise_for_status`, sudo write of `dpopay_bearer_token`, logging and UserError raising are runtime/ORM. Evidence: `tests/payment-method.test.ts`. |
| `_execute_dpopay_api_request` | `81-127` | `isValidDpopayEndpoint`, `buildDpopayPaymentUrl`, `shouldRefreshDpopayToken`, `getDpopayErrorCode`, `extractDpopayErrorMessage` | **Partially ported**: endpoint guard, URL build, 401 expired/invalid-token retry decision (codes `999912`/`999913`), and HTTP error message mapping (`403 Terminal not ready`, `999911` invalid chain, fallbacks). Gaps: HTTP POST, logging, `raise_for_status`, retry execution, RequestException handling and returned error envelope are runtime. Evidence: `tests/payment-method.test.ts`. |

### `pos.payment` (`models/pos_payment.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `dpopay_rrn`, `dpopay_transaction_ref`, `dpopay_mobile_money_phone` fields | `9-11` | `DPOPAY_PAYMENT_FIELDS` | **Out of scope**: ORM/storage. Field names exported for mapping. |

### Frontend payment interface (`static/src/app/utils/payment/payment_dpopay.js`)

| Odoo 20 behavior | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Timing constants (`POLLING_REQUEST_MS`, `CANCEL_REQUEST_TIME_LIMIT_MS`, `WAIT_BEFORE_RESULT_FETCH`) | `11-13` | `DPOPAY_POLLING_MS`, `DPOPAY_CANCEL_TIMEOUT_MS`, `DPOPAY_RESULT_DELAY_MS` | **Ported**: constant values. Evidence: `tests/payment-interface.test.ts`. |
| `toAlphanumeric` | `21` | `toDpopayAlphanumeric` | **Ported**. Evidence: `tests/payment-interface.test.ts`. |
| Amount validation (> 0) | `35-38` | `isDpopayTransactionAmountValid` | **Ported**. Evidence: `tests/payment-interface.test.ts`. |
| Smallest-unit amount conversion | `66-71` | `toDpopaySmallestUnitAmount` | **Ported**: `Math.round(amount * 10^decimal_places)` stringified. Evidence: `tests/payment-interface.test.ts`. |
| Source id construction | `57-64`, `72` | `buildDpopaySourceId` | **Ported**: 4-char config prefix + 5-char order UUID suffix + random alphanumeric suffix, total 15 chars. Gap: `crypto.randomUUID()` generation is the caller's input. Evidence: `tests/payment-interface.test.ts`. |
| Terminal readiness (`NO TXN / SYSTEM IDLE`) | `170-184` | `isDpopayTerminalIdle`, `DPOPAY_TERMINAL_IDLE_DISPLAY_TEXT` | **Ported**. Evidence: `tests/payment-interface.test.ts`. |
| Transaction recovery decisions | `141-168` | `interpretDpopayRecoveryStatus`, `interpretDpopayRecoveryResult` | **Partially ported**: "Transaction not found" / success / error classification. Gaps: RPC calls, UI error dialogs and line mutation are runtime. Evidence: `tests/payment-interface.test.ts`. |
| Payment status poll decision | `186-241` | `interpretDpopayPaymentStatus`, `shouldPollDpopayStatus` | **Partially ported**: offline/declined/unsuccessful/complete/poll/error classification and line-status decision. Gaps: polling timer, screen routing, cancel flow, result fetch delay, dialog and line mutation are runtime. Evidence: `tests/payment-interface.test.ts`. |
| Transaction result mapping | `243-269` | `buildDpopayTransactionResultUpdate` | **Partially ported**: field mapping, `MNO` => `<MNO> Mobile Money` else `CARD`, last-4 masking, mobile-money dataMap fields. Gap: line.update and runtime object shape are caller concerns. Evidence: `tests/payment-interface.test.ts`. |
| Payment date parsing/serialization | `314-318` | `formatDpopayPaymentDate` | **Partially ported**: parses DPO `dd/MM/yyyy` + `HH:mm[:ss]` into `yyyy-MM-dd HH:mm:ss` wall-clock format. Gap: Odoo 20 JS uses luxon `DateTime.fromFormat` + `serializeDateTime`, whose timezone normalization is runtime-dependent and not reproduced. Evidence: `tests/payment-interface.test.ts`. |
| Cancel response handling | `271-284` | `isDpopayCancelAccepted` | **Partially ported**: truthy `responseCode` means accepted. Gaps: RPC call, dialog and polling-state mutation are runtime. Evidence: `tests/payment-interface.test.ts`. |
| `sendPaymentRequest`, `_processPaymentRequest`, `_waitForPaymentToConfirm`, `_callDpoPayMakeRequest`, `_handleError`, `_showAlert`, `_stopPendingPayment`, `_removePaymentHandler` | `24-370` | none | **Out of scope**: OWL/POS runtime, RPC transport, timers, dialogs, line status mutation, router/screen state. |

### Frontend payment screen patch (`static/src/app/screens/payment_screen/payment_screen.js`)

| Odoo 20 behavior | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Mounted recovery of waiting DPO Pay line | `5-29` | none | **Out of scope**: OWL component lifecycle, POS order/payment line runtime, and UI status transitions. The underlying status/result decisions are covered by `interpretDpopayPaymentStatus` / `buildDpopayTransactionResultUpdate`. |

### Views, assets, manifest, i18n

| Odoo 20 artifact | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `views/pos_payment_method_views.xml`, `views/pos_payment_views.xml` | `views/` | none | **Out of scope**: UI/view wiring. |
| `__manifest__.py`, assets bundle `point_of_sale._assets_pos` | `__manifest__.py` | none | **Out of scope**: addon manifest/assets packaging. |
| `i18n/*` | `i18n/` | none | **Out of scope**: translations. |
| `tests/test_payment_method.py` | `tests/test_payment_method.py` | `tests/payment-method.test.ts` | **Ported (decision)**: transaction type selection for card/mobile money. The Odoo test's ORM/RPC patching is not ported. |

## Parity notes

- The package ports pure decisions only. No HTTP client, ORM model, session
  storage, or POS UI runtime is implemented.
- Error message strings for the mapped DPO Pay cases are kept in English to
  match the Odoo source strings that were visible in code.
- The Odoo JS uses luxon `serializeDateTime`; the rewrite returns a wall-clock
  `yyyy-MM-dd HH:mm:ss` string parsed from the DPO Pay payload and records the
  timezone-normalization gap above.
- `pos_dpopay` depends on `point_of_sale` in Odoo 20. This branch has no
  `addon-point-of-sale` package; the rewrite records the dependency through
  tier placement and this ledger rather than a code import.
