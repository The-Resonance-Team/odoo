# POS Viva.com

## Scope

Odoo 20 `pos_viva_com` integrates Viva.com payment terminals with Point of
Sale: it extends `pos.payment.method` with Viva.com credentials and API calls,
extends `pos.payment` with the Viva.com session id and transaction
verification, and adds HTTP controllers for webhooks and app-to-app payment
callbacks. The frontend OWL payment interface, tour tests and data files are
part of the addon but are not Python model behavior.

The rewrite adds `packages/addon-pos-viva-com`: one root entry point,
`packages/addon-pos-viva-com/index.ts`, with `lib/` private. Tests import
only that root file. The package declares no workspace dependencies (the ported
logic is pure value decisions). It is placed in addon tier 5 in
`.dependency-cruiser.cjs`, above `addon-point-of-sale` (tier 4), which
matches the Odoo addon dependency on `point_of_sale`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_viva_com/`).

"Ported" means the pure body is in `addon-pos-viva-com` and unit-tested; it
does not mean the ORM wiring, HTTP transport, webhook routing, bus
notifications or frontend are ported. "Gap" is behavior that needs runtime
state, HTTP or ORM not represented here. "Out of scope" is intentionally left
to another layer.

## Method mapping

### `pos.payment.method` (`models/pos_payment_method.py`)

| Odoo 20 method/field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Viva.com credential fields (`viva_com_merchant_id`, `viva_com_api_key`, `viva_com_client_id`, `viva_com_client_secret`, `viva_com_terminal_id`, bearer/webhook/test fields) | `15-33` | `VIVA_COM_REQUIRED_CREDENTIALS` | **Ported** for the required-credential set only. Gap: field storage, groups, defaults and ORM metadata are not ported. Evidence: `tests/viva-com.test.ts`. |
| `_viva_com_account_get_endpoint`, `_viva_com_api_get_endpoint`, `_viva_com_webhook_get_endpoint` | `35-48` | `getVivaComEndpoints`, `getVivaComBearerTokenEndpoint`, `getVivaComApiEndpoint`, `getVivaComTransactionEndpoint` | **Ported**: demo vs live endpoint selection and the derived bearer/API/transaction URLs. Evidence: `tests/viva-com.test.ts`. |
| `_compute_viva_com_webhook_endpoint` | `50-57` | `computeVivaComWebhookEndpoint` | **Ported** as the URL formula (`/pos_viva_com/notification?company_id=...&token=...`). Gap: `get_base_url()` and record/company wiring are the caller's. Evidence: `tests/viva-com.test.ts`. |
| `_get_terminal_provider_selection` | `59-60` | `VIVA_COM_PROVIDER` | **Ported** for the provider code constant; the selection append is ORM. Evidence: `tests/viva-com.test.ts`. |
| `_allowed_actions_in_self_order` | `62-64` | none | **Out of scope**: POS self-order action registration. |
| `_bearer_token` | `66-91` | `getVivaComBearerAuthHeader` | **Gap**: HTTP token fetch, credential validation errors and bearer-token persistence are not ported. The `Bearer <token>` header shape is ported. Evidence: `tests/viva-com.test.ts`. |
| `_call_viva_com` | `93-122` | `getVivaComApiEndpoint` | **Gap**: HTTP request/retry/401 refresh/error handling is not ported; the API path builder is ported. |
| `_viva_com_get_transactions` | `124-141` | `getVivaComTransactionEndpoint` | **Gap**: HTTP fetch is not ported; the transaction lookup URL is ported. |
| `_viva_com_find_payment` | `143-166` | `parseMerchantTrns` (partial) | **Gap**: ORM payment/order lookup and fallback payment creation are not ported. The session-id parse used by the flow is ported. |
| `_retrieve_session_id` | `168-205` | `parseMerchantTrns`, `verifyVivaComTransactions`, `hasValidVivaComTransaction`, `findVivaComMismatch`, `buildVivaComMismatchNotification` | **Ported** for the pure decisions: MerchantTrns split, transaction verification, and mismatch notification shape. Gap: API polling, bus notification, payment write and error logging are not ported. Evidence: `tests/viva-com.test.ts`. |
| `_send_notification` | `207-225` | none | **Out of scope**: POS bus notification payload delivery. |
| `_load_pos_data_fields` | `227-228` | none | **Out of scope**: POS model field loading. |
| `viva_com_send_payment_request` / `viva_com_send_refund_request` / `viva_com_send_payment_cancel` / `viva_com_get_payment_status` | `230-283` | `verifyVivaComTransactions`, `buildVivaComMismatchNotification` | **Gap**: access checks, HTTP calls and endpoint selection by action are not ported. The status endpoint's transaction-verification/mismatch decisions are ported through the shared helpers. |
| `write` / `create` webhook verification-key fetch | `285-315` | none | **Gap**: verification key retrieval is HTTP-coupled (`get_verification_key`); not ported. |
| `_check_viva_com_credentials` | `317-331` | `hasVivaComCredentials` | **Ported** as the completeness predicate. Gap: the Odoo `UserError` raise is the caller's responsibility. Evidence: `tests/viva-com.test.ts`. |
| `get_viva_com_session`, `get_verification_key` | `334-365` | none | **Out of scope**: requests session/retry wiring and webhook key HTTP lookup. |

### `pos.payment` (`models/pos_payment.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `viva_com_session_id` field / `_get_additional_payment_fields` | `7-12` | none | **Gap**: ORM field and POS field loading are not ported. |
| `_viva_com_verify_transactions` | `14-77` | `verifyVivaComTransactions`, `hasValidVivaComTransaction`, `findVivaComMismatch` | **Ported**: not-final/valid/mismatch classification, session match (including refund with missing session), tip-tolerant amount compare (`>= expected`), and currency string comparison. Gap: transaction fetch and ORM field access are the caller's. Evidence: `tests/viva-com.test.ts`. |

### Controllers (`controllers/main.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `notification` | `14-49` | `VIVA_COM_TRANSACTION_PAYMENT_CREATED_EVENT`, `parseMerchantTrns` | **Gap**: route/auth/CSRF, webhook key comparison, JSON parsing, payment-method lookup and logging are not ported. The handled event id constant and MerchantTrns parsing are ported. Evidence: `tests/viva-com.test.ts`. |
| `viva_abort_callback` | `51-69` | `buildVivaComRedirectLink` | **Gap**: route, order lookup and redirect response are not ported; the redirect URL builder is ported. |
| `viva_payment_callback` | `71-155` | `decideVivaComCallbackOutcome`, `buildVivaComMismatchNotification`, `buildVivaComRedirectLink` | **Ported** for the decision tree: valid transaction => valid; mismatch => mismatch notification; success but unverifiable => unverified-success (left for backend polling); otherwise error. Gap: ORM writes/order state transitions, amount recomputation, redirect response and logging are not ported. Evidence: `tests/viva-com.test.ts`. |
| `_create_dynamic_link` | `157-166` | `buildVivaComRedirectLink` | **Ported**: builds the `redirect-url.email` wrapper with the encoded original link. Gap: `web.base.url` config lookup is the caller's. Evidence: `tests/viva-com.test.ts`. |

### Frontend, data and tests

| Odoo 20 asset | Source | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| `static/src/app/payment_viva_com.js` | frontend | none | **Out of scope**: OWL POS terminal interface, polling, bus handling, UI errors. |
| `static/src/app/utils/error_messages.js` | frontend | none | **Out of scope**: translated UI messages (decision shapes are represented by mismatch notification data). |
| `static/src/overrides/models/pos_payment.js` | frontend | none | **Out of scope**: POS payment model patch for refund parent session id. |
| `data/neutralize.sql` | data | none | **Out of scope**: neutralization SQL. |
| `tests/test_pos_payment_method.py`, `tests/test_frontend.py` | tests | `tests/viva-com.test.ts` | **Ported** as focused unit tests for the pure decisions extracted from the addon. Odoo's HTTP/frontend integration tours are not ported. |

## Evidence

- Focused package check: `bun check` in `packages/addon-pos-viva-com` (pass).
- Focused package tests: `bun test` in `packages/addon-pos-viva-com` (pass).
- No repo-wide checks, no DB, no Docker, no app tests were run.

## Unknowns / follow-ups

- Webhook signature/verification key handling is HTTP-coupled (`get_verification_key`, controller token comparison via `consteq`); only the endpoint URL shape is ported.
- The controller's ORM side effects (order/payment state transitions, amount_paid recomputation, bus notifications) are intentionally not modeled; the callback/verification decisions are ported as pure outcomes.
- Frontend Viva.com payment flow (polling, session id construction, refund parent-session linkage, UI messages) remains unported.
