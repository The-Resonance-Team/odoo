# POS Mollie

## Scope

Odoo 20 `pos_mollie` integrates Mollie point-of-sale terminals with the POS
payment flow. The addon extends `pos.payment.method` with Mollie terminal
fields and API calls, adds a public webhook controller, and ships an OWL
payment interface that creates/cancels/polls Mollie payments.

The rewrite ports the pure decisions and request/notification shapes into
`packages/addon-pos-mollie`. ORM models, Mollie HTTP transport, the webhook
HTTP route, bus delivery, and the OWL frontend are out of scope.

## Evidence

- Odoo source (pinned): `/home/xiro/workspace/odoo-rewrite/odoo-old/addons/pos_mollie`
  (commit `67611077d3ee`), plus `addons/payment_mollie/const.py` for
  `SUPPORTED_LOCALES`.
- Rewrite: `packages/addon-pos-mollie/lib/` and `index.ts`.
- Tests: `packages/addon-pos-mollie/tests/pos-mollie.test.ts` (bun test).

## Ported (pure)

| Odoo source | Rewrite | Status / evidence |
| --- | --- | --- |
| `pos.payment.method._get_terminal_provider_selection` appends `("mollie", "Mollie")` | `appendMollieTerminalProvider`, `MOLLIE_PROVIDER_CODE` | **Ported**. The provider code `mollie` is preserved; the UI label is presentation and not ported. |
| `pos.payment.method._allowed_actions_in_self_order` adds 4 Mollie actions | `appendMollieSelfOrderActions`, `MOLLIE_SELF_ORDER_ACTIONS` | **Ported**. Action names match Odoo exactly. |
| `pos.payment.method._check_mollie_access_right` (superuser or `point_of_sale.group_pos_user`) | `canAccessMolliePayment` | **Ported** as a decision; AccessError raising is ORM/caller responsibility. |
| `mollie_create_payment` API key guard | `hasMollieApiKey` | **Ported** as a decision; ValidationError is caller responsibility. |
| `mollie_create_payment` payload (amount formatting, locale fallback, description, redirect/webhook URL, method, terminalId) | `buildMolliePaymentRequest`, `formatMollieAmount`, `resolveMollieLocale`, `buildMollieDescription`, `buildMollieWebhookUrl`, `buildMollieWebhookPayloadToSign`, `MOLLIE_WEBHOOK_SIGNATURE` | **Ported**. Mirrors Odoo test `test_payment` (amount `5.00`, description `pos_session_id=1,payment_uuid=uuid`, method `pointofsale`, terminal id). Locale falls back to `en_US` when not in `payment_mollie.const.SUPPORTED_LOCALES`. Webhook payload scope/expiry (`pos_mollie`, 27h) preserved. |
| `mollie_create_refund` payload | `buildMollieRefundRequest` | **Ported**. Mirrors Odoo test `test_refund` (amount/description). |
| `payment_mollie.const.SUPPORTED_LOCALES` used by pos_mollie | `MOLLIE_SUPPORTED_LOCALES`, `MOLLIE_DEFAULT_LOCALE` | **Ported** as data copied from the pinned dependency addon (21 locales). |
| `PosMollie.mollie_webhook` notification building | `buildMollieWebhookNotification`, `canProcessMollieWebhook`, `MOLLIE_WEBHOOK_ROUTE` | **Ported** for the pure decision/shape. Paid status copies card fields from `details`; expired/failed/canceled copy `statusReason`; other statuses emit the base message. Invalid/missing payload/method/session is modeled as `canProcessMollieWebhook`. |
| JS `sendPaymentRequest` / polling status decisions | `isMolliePaymentInitiated`, `isMollieRefundInitiated`, `isMollieTerminalFailureStatus`, `isMolliePaymentSettled`, `shouldTreatMollieCancelAsSuccess`, `isMolliePaidStatus/Failed/Expired` | **Ported**. Matches Odoo JS: payment initiated on open/pending; refund initiated on queued/pending; cancel fallback accepts canceled/failed/expired; polling treats non-open/pending as settled. |
| JS `handleMollieStatusResponse` | `interpretMolliePaymentStatus` | **Ported** as a pure outcome (success + card fields, or failed/expired error kind/message). UI strings ("The payment has timed out." / unknown-reason fallback) remain caller/UI responsibility. |
| JS `_findOriginalPaymentId` | `findMollieOriginalPaymentId` | **Ported** for the matching decision: first Mollie payment on refunded order with `amount <= abs(remainingDue)`. The POS model navigation to locate the refunded order is caller responsibility. |
| JS `_extractErrorMessage` | `extractMollieErrorMessage` | **Ported**. Handles string, RPC_ERROR (`data.message`) and generic `message`. |

## Gaps / intentional differences

| Odoo source | Status | Notes |
| --- | --- | --- |
| `pos.payment.method` fields (`mollie_terminal_id`, `mollie_payment_provider_id`) and ORM model inheritance | **Out of scope** | DB/ORM schema; no Bun-side model. |
| `mollie_create_payment/refund/cancel/get_payment` HTTP calls via `payment.provider._send_api_request` | **Out of scope** | External Mollie API transport and provider credentials; request bodies are ported. |
| `PosMollie.mollie_webhook` HTTP route, `verify_hash_signed`, DB lookups, bus `_notify` | **Out of scope** | HTTP/controller/ORM/bus runtime. Notification shape and guard decision are ported. |
| `payment_mollie` JS payment interface (websocket, dialogs, IndexedDB sync, polling loop, browser popup, notifications) | **Out of scope** | OWL/browser runtime. Pure status/matching/error decisions are ported. |
| `pos.payment.method.views.xml` and static assets | **Out of scope** | UI/view/assets. |
| Dependency on `addon-payment-mollie` package | **Intentional difference / unknown in this repo** | Odoo manifest depends on `payment_mollie`; this repo has no `packages/addon-payment-mollie` package, so no workspace dependency is declared. `SUPPORTED_LOCALES` is copied with provenance. Revisit when addon-payment-mollie is ported. |
| Odoo Python/JS tests | **Not ported as runtime tests** | Python HTTP/controller tests are not runnable here; their observable request shapes are asserted by pure unit tests. JS Hoot tests are not ported. |

## Unknowns

- The exact `hash_sign`/URL-encoding behavior for signed webhook payloads in
  all cases is not re-verified here (we URL-encode the payload parameter; Odoo
  interpolates the signed string). Marked **unknown** pending integration.
- Mollie API response/error shapes beyond what the pinned source reads are
  **unknown** (only `status`, `id`, `_links.changePaymentState`,
  `details.cardNumber/cardFunding/cardLabel`, `statusReason` are observed).
