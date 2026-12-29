# payment_demo

Pure `payment_demo` behavior lives in `packages/addon-payment-demo/lib/` and is
exported from `@odoo/addon-payment-demo`. Models, tables, controllers, views,
assets and translations stay with the caller. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`.

"Verified" means the unit tests assert the behavior derived from the cited
source; it is not a differential claim against a running Odoo.

## Scope

`addons/payment_demo/` at the pin: `const.py`, the three models
(`payment_provider.py`, `payment_token.py`, `payment_transaction.py`), the two
controllers (`main.py`, `portal.py`) and the three frontend interactions
(`payment_form.js`, `payment_demo_mixin.js`, `express_checkout.js`). The
manifest, data, views, images and translations are not ported.

The addon depends on Odoo's `payment` addon, which is not ported in this
repository. `addon-payment-demo` imports no rewrite package, so it sits in
tier 1 of `.dependency-cruiser.cjs`; when `addon-payment` lands it becomes a
lower-tier dependency.

## Method mapping

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `post_init_hook` / `uninstall_hook` | `__init__.py:7-12` | none | **Out of scope**: provider setup and reset services over storage. |
| `DEFAULT_PAYMENT_METHOD_CODES` | `const.py:4` | `DEFAULT_PAYMENT_METHOD_CODES` | **Ported, verified**: the `{'demo'}` set. Evidence: `tests/provider.test.ts`. |
| `payment.provider.code` selection entry | `models/payment_provider.py:12` | `DEMO_PROVIDER_CODE`, `DEMO_PROVIDER_LABEL` | **Ported, verified** for the `('demo', 'Demo')` pair. `selection_add` and `ondelete={'demo': 'set default'}` are ORM field wiring, out of scope. |
| `_compute_feature_support_fields` | `:16-24` | `demoFeatureSupport`, `DEMO_PROVIDER_FEATURE_SUPPORT` | **Ported, verified**: express checkout and tokenization true, manual capture and refund `'partial'`. The `filtered(...).update(...)` write is out of scope. |
| `_check_demo_is_not_live` | `:28-31` | `demoProviderMustNotBeLive`, `DEMO_PROVIDER_LIVE_ERROR` | **Ported, verified**: the raise decision and the message; raising `UserError` is the caller's. |
| `_get_default_payment_method_codes` | `:35-40` | `defaultPaymentMethodCodes` | **Ported, verified**: `null` means "delegate to `super()`". |
| `payment.token.demo_simulated_state` selection | `models/payment_token.py:9-18` | `DEMO_SIMULATED_STATES`, `DEMO_SIMULATED_STATE_SELECTION` | **Ported, verified**: the four values and labels. The field, `string` and `help` are out of scope. |
| `_build_display_name` | `:20-33` | `tokenDisplayNameShouldPad` | **Ported, verified** for the `should_pad` decision (false for Demo). The base name builder and the QWeb arguments are a Gap. |
| `action_demo_set_done` | `:15-32` | `planDemoAction('setDone')`, `DEMO_ACTION_SIMULATED_STATES` | **Ported, verified**: the payment data, the `payment_safe_write` context and the immediate post-process. `_process` and `_try_post_process` are out of scope. |
| `action_demo_set_canceled` | `:34-51` | `planDemoAction('setCanceled')` | **Ported, verified**, as above, with simulated state `'cancel'`. |
| `action_demo_set_error` | `:53-70` | `planDemoAction('setError')` | **Ported, verified**, as above, with simulated state `'error'`. |
| `_send_payment_request` | `:74-81` | `paymentRequestData` | **Ported, verified**: the token simulated state becomes the payment state. `_record` is out of scope. |
| `_send_capture_request` | `:83-93` | `captureRequestData` | **Ported, verified**: `'done'` plus `manual_capture`. `_record` is out of scope. |
| `_send_void_request` | `:95-101` | `voidRequestData` | **Ported, verified**: simulated state `'cancel'`. |
| `_send_refund_request` | `:103-109` | `refundRequestData` | **Ported, verified**: simulated state `'done'`. |
| `_apply_updates` | `:111-143` | `planApplyUpdates`, `stateAfterSimulatedState`, `demoPaymentErrorMessage` | **Ported, verified**: the `demo-<reference>` provider reference, the tokenize flag, the state branch and the error message, after `test_apply_updates_sets_transaction_pending`, `..._authorizes_transaction`, `..._confirms_transaction`, `..._cancels_transaction`, `..._sets_transaction_in_error` and `..._tokenizes_transaction` (`tests/test_payment_transaction.py:12-67`). The writes and the `_set_*` calls are out of scope. |
| `_extract_amount_data` | `:145-149` | `skipsAmountValidation` | **Ported, verified**: true means return `None`, false delegates. |
| `_extract_token_values` | `:151-165` | `extractTokenValues`, `FAKE_PROVIDER_REFERENCE` | **Ported, verified** after `test_apply_updates_propagates_simulated_state_to_token` (`tests:69-82`). Merging the values into the token is the caller's. |
| `PaymentDemoController._simulation_url` | `controllers/main.py:7` | `DEMO_SIMULATION_URL` | **Ported, verified**. |
| `demo_simulate_payment` | `:9-17` | `buildSimulationPayload` | **Ported** for the payload the form sends (`payment_demo_mixin.js:17-21`). The route, `auth="public"`, `_search_by_reference` and `_record` are out of scope. Evidence: `tests/portal.test.ts`. |
| `PaymentPortal._create_transaction` guard | `controllers/portal.py:20-26` | `demoProviderIsUnavailable`, `providerConfigurationError` | **Ported, verified**: the Demo-and-unavailable decision and the message. `_find_available_providers` and the transaction creation are out of scope. |
| `PaymentForm._prepareInlineForm` | `static/src/interactions/payment_form.js:22-30` | `prepareInlineFormFlow` | **Ported, verified**: delegate / token no-op / direct. |
| `PaymentForm._processDirectFlow` | `:45-51` | `runsDemoDirectFlow` | **Ported, verified** for the provider decision; the mixin call is out of scope. |
| `paymentDemoMixin.processDemoPayment` | `payment_demo_mixin.js:13-32` | `buildSimulationPayload` | **Ported** for the payload. The DOM reads, RPC, redirect and error dialog are out of scope. |
| `ExpressCheckout.setup` | `express_checkout.js:10-20` | none | **Out of scope**: DOM patching. |
| `ExpressCheckout.initiateExpressPayment` | `:28-81` | `buildExpressDeliveryAddress`, `DEMO_BILLING_ADDRESS`, `firstDeliveryMethodId`, `NO_DELIVERY_METHOD_ERROR`, `VALIDATION_ERROR_TITLE`, `shouldProcessExpressPayment` | **Ported, verified** for the address values, the first delivery method selection, the dialog texts and the error-state skip. The DOM reads, RPC waits and redirect are out of scope. |
| Views | `views/*.xml` | none | **Out of scope**: QWeb views and their templates. |
| Data records | `data/*.xml` | none | **Out of scope**: payment method and provider records. |
| Manifest, assets, translations | `__manifest__.py`, `static/src`, `i18n/` | none | **Out of scope**. |

## Gaps

- Odoo's `payment` addon is not ported in this repository. Every method that
  falls back to `super()` for other providers is captured only for its Demo
  branch; the base behavior cannot be compared end to end.
- `_search_by_reference` and `_find_available_providers` are not ported. The
  controller helpers take their results as plain values.
- The JavaScript DOM interactions, RPC calls, dialogs and redirects are not
  ported; only their decisions are.
- The `payment_safe_write` replay semantics are represented by the context
  flag in the action plan, not enforced.
- Odoo translates its messages with `env._`; the port returns the English
  text only.
- The token inline form warning texts and the payment details option list are
  QWeb view content, left to the caller.

## Intentional differences

- Functions take plain values; there is no recordset, `env` or ORM field.
- The provider feature support uses camelCase property names, while the
  Odoo field names are snake_case.
- `firstDeliveryMethodId` reproduces JavaScript `parseInt` on the first
  method id and returns `null` when the list is empty, where the source shows
  a dialog and returns early.
