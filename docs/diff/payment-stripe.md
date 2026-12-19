# Payment Stripe

## Scope

Odoo 20 `payment_stripe` is the Stripe payment provider: the provider feature
flags, onboarding and webhook actions, the Stripe Connect payloads, the
PaymentIntent/SetupIntent/customer/refund payloads, the transaction data plans,
the webhook routing and signature check, and the shipping address payload.

The rewrite adds `packages/addon-payment-stripe`: one root entry point,
`packages/addon-payment-stripe/index.ts`, with `lib/` private. Tests import
only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-payment-stripe` sits in the last tier
(tier 7), as a leaf provider addon that may import any addon below it and that
no other addon imports.

`addon-payment` is not present on this checkout's `main` branch, so this
package does not import it; its `toMinorCurrencyUnits`/`toMajorCurrencyUnits`
compatibility helpers are re-implemented here over
`@odoo/pkg-currency/float-round`. When `addon-payment` lands, those helpers
(and the access-token and signature helpers it owns) are the intended
integration points. That is recorded as a gap, not as parity.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/payment_stripe/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-payment-stripe` and unit-tested; it
does not mean the ORM wiring, views, data, controllers or DML around it are
ported. Network calls, ORM writes, controllers and views are out of scope or
caller-supplied.

## Method mapping

### `const.py`

| Odoo 20 constant | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `SENSITIVE_KEYS`, `API_VERSION`, `PROXY_URL`, `DEFAULT_PAYMENT_METHOD_CODES`, `PAYMENT_METHODS_MAPPING`, `INDIAN_MANDATES_SUPPORTED_CURRENCIES`, `STATUS_MAPPING`, `HANDLED_WEBHOOK_EVENTS`, `SUPPORTED_COUNTRIES`, `COUNTRY_MAPPING`, `CURRENCY_DECIMALS` | `5-145` | every constant is exported from `lib/const.ts` | **Ported**: all values are transcribed and covered by `tests/const.test.ts`. |

### `payment.provider` (`models/payment_provider.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `code`, `stripe_publishable_key`, `stripe_secret_key`, `stripe_webhook_secret` fields | `24-44` | none | **Out of scope**: storage and provider key reads. |
| `_compute_feature_support_fields` | `46-56` | `applyStripeFeatureSupport` | **Ported**: express checkout, full-only manual capture, partial refunds and tokenization are enabled on top of the base compute. |
| `_check_connected_account_is_live` | `59-79` | `checkConnectedAccountIsLive` | **Ported** for the decision: a connected account cannot be in test mode; the `ValidationError` is returned as its message. |
| `_stripe_has_connected_account` | `82-91` | none | **Out of scope**: Stripe Connect hook that returns False; there is no Connect account state in the port. |
| `_check_onboarding_of_live_provider_is_completed` | `95-111` | `checkOnboardingOfLiveProviderIsCompleted` | **Ported** for the decision: a live provider cannot have an ongoing onboarding. |
| `_stripe_onboarding_is_ongoing` | `115-125` | none | **Out of scope**: Connect hook that returns False. |
| `_get_default_payment_method_codes` | `129-135` | `getStripeDefaultPaymentMethodCodes` | **Ported**: the Stripe default is `card`; the non-Stripe fallback is the caller's. |
| `action_start_onboarding` | `138-195` | `planOnboardingAction` | **Ported** as the branch decision: unsupported country warning, close window when live, otherwise start the account-link flow. The account creation, link generation and window actions are caller-supplied. Odoo case: `test_stripe.py` `test_onboarding_action_redirect_to_url`, `test_country_mapping_stripe_connect`. |
| `action_stripe_create_webhook` | `198-238` | `planWebhookCreation`, `buildWebhookCreationPayload` | **Ported** for the decision and payload: an existing secret warns, a missing secret key errors, otherwise the endpoint payload is built. The API request, the secret write and the notification action are caller-supplied. Odoo cases: `test_only_create_webhook_if_not_already_done`, `test_do_not_create_webhook_if_already_done`. |
| `action_stripe_verify_apple_pay_domain` | `241-270` | none | **Out of scope**: HTTP request and client action. |
| `_get_stripe_webhook_url` | `273-275` | `getStripeWebhookUrl` | **Ported**: the webhook route under the base URL. |
| `_stripe_acss_get_client_secret` | `278-300` | none | **Out of scope**: virtual transaction and API request. |
| `_stripe_get_publishable_key` | `303-314` | none | **Out of scope**: Connect hook and provider field read. |
| `_stripe_get_inline_form_values` | `317-382` | `buildInlineFormValues` | **Ported** for the values: currency name, minor amount, capture method, billing details, tokenization requirement and the payment method mapping. The JSON serialization and the ACSS access-token generation (a database secret) are caller-supplied. |
| `_stripe_get_country` | `385-396` | `getStripeCountry` | **Ported**: outlying territories map to their parent territory. Odoo case: `test_country_mapping_stripe_connect`. |
| `_stripe_fetch_or_create_connected_account` | `399-413` | none | **Out of scope**: API request. |
| `_stripe_prepare_connect_account_payload` | `416-439` | `buildConnectAccountPayload` | **Ported**: the Stripe Connect account payload, including the mapped country. Null values stay null for the HTTP client to drop. |
| `_stripe_create_account_link` | `442-477` | `buildAccountLinkPayload` | **Ported** for the payload: the return and refresh URLs carry the provider, menu and account ids. The API request is caller-supplied. Odoo case: `test_create_account_link_pass_required_parameters`. |
| `_stripe_prepare_proxy_data` | `480-493` | none | **Out of scope**: Connect hook that returns `{}`. |
| `_build_request_url` | `496-500` | `buildStripeRequestUrl` | **Ported** for the Stripe branch: proxy requests use `PROXY_URL`, others the Stripe API origin. The non-Stripe branch is the caller's. |
| `_build_request_headers` | `503-524` | `buildStripeRequestHeaders` | **Ported**: bearer secret, pinned Stripe version, extra headers, and the idempotency key on POST. |
| `_parse_response_error` | `527-529` | `parseStripeResponseError` | **Ported**: the nested `error.message`, or an empty string. |
| `_get_stripe_extra_request_headers` | `532-540` | none | **Out of scope**: Connect hook that returns `{}`. |

### `payment.token` (`models/payment_token.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `stripe_payment_method`, `stripe_mandate` fields | `14-15` | none | **Out of scope**: storage. |
| `_stripe_sca_migrate_customer` | `17-48` | `planLegacyTokenMigration` | **Ported** for the response decision: the first card payment method becomes the token's Stripe payment method, and none raises `Unable to convert payment token to new API.`. The API request and the write are caller-supplied. |

### `payment.transaction` (`models/payment_transaction.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_specific_processing_values` | `21-40` | `buildSpecificProcessingValues` | **Ported**: the intent client secret and the return URL with the encoded reference. Intent creation is caller-supplied. Odoo case: `test_stripe.py` `test_processing_values`. |
| `_send_payment_request` | `43-57` | none | **Out of scope**: API request and `_record`; its data inclusion is ported in the controller section. |
| `_stripe_create_intent` | `60-88` | `planStripeIntentCreation` | **Ported** as the request plan: validation creates a SetupIntent, other operations a PaymentIntent (offline flagged, idempotency key scoped to `payment_intents`). Error handling and the transaction write are caller-supplied. |
| `_stripe_get_currency_name` | `91-101` | none | **Gap**: `_get_validation_currency` belongs to `payment`/`addon-payment`; the port exposes the currency name inputs of the mandate options. |
| `_stripe_prepare_setup_intent_payload` | `104-121` | `buildSetupIntentPayload` | **Ported**: the customer, reference, mapped payment method type and Indian mandate options. |
| `_stripe_prepare_payment_intent_payload` | `124-178` | `buildPaymentIntentPayload` | **Ported**: amount in minor units, currency, reference, capture method, mapped payment method type, expanded payment method, shipping address, ACSS mandate options, token confirmation fields, customer, future usage and Indian mandate options. Odoo case: `test_validate_amount_succeeds_for_special_currencies`. |
| `_stripe_create_customer` | `181-200` | `buildCustomerPayload` | **Ported**: the partner identity and address payload, with the phone truncated to 20 characters. The API request is caller-supplied. |
| `_stripe_prepare_mandate_options` | `203-237` | `buildMandateOptions` | **Ported**: reference, maximum amount (default 15,000 major units), start/end dates, sporadic interval, supported India type, recurrence overrides, and the validation currency. |
| `_send_refund_request` | `240-266` | `buildRefundPayload` | **Ported** for the payload: the source payment intent and the inverted refund amount in minor units. The request, provider-reference write and `_record` are caller-supplied. Odoo cases: `test_refund_flows.py` `test_send_refund_request_saves_refund_id`, `test_refund_id_is_set_as_provider_reference`. |
| `_send_capture_request` | `269-281` | none | **Out of scope**: endpoint and `_record`; the status handling is `planTransactionUpdate`. |
| `_send_void_request` | `284-297` | none | **Out of scope**: endpoint and `_record`; the status handling is `planTransactionUpdate`. |
| `_search_by_reference` | `300-329` | `planTransactionLookup` | **Ported**: by merchant reference, or by provider reference for `charge.refund.updated`, or nothing. The search itself is caller-supplied. |
| `_apply_updates` | `332-392` | `planTransactionUpdate` | **Ported**: payment method resolution, provider reference, status group and state target, missing/invalid status errors, the last-payment-error message and the refund error with `done` as an extra allowed state. The state writes are caller-supplied. Odoo cases: `test_stripe.py` `test_tx_state_after_send_capture_request`, `test_tx_state_after_send_void_request`, `test_webhook_notification_confirms_transaction`. |
| `_extract_amount_data` | `395-413` | `extractAmountData` | **Ported**: the refund or payment intent amount in major units, the upper-cased currency code and the Stripe precision digits. |
| `_extract_token_values` | `416-466` | `extractTokenValues` | **Ported** as a plan: the token values (last4, customer, payment method, mandate) or the payment-method fetch Odoo would make. The API request is caller-supplied. Odoo case: `test_stripe.py` `test_extract_token_values_maps_fields_correctly`. |

### `utils.py`

| Odoo 20 function | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `get_publishable_key` | `4-14` | none | **Out of scope**: Connect hook over a provider field. |
| `get_secret_key` | `17-27` | none | **Out of scope**: Connect hook over a provider field. |
| `get_webhook_secret` | `30-40` | none | **Out of scope**: Connect hook over a provider field; the webhook signature check takes the secret as an input. |
| `include_shipping_address` | `43-61` | `includeShippingAddress`, `selectShippingPartner` | **Ported**: the first sales order's shipping partner when the field exists and is set, otherwise the first invoice's, otherwise nothing. Recordset access becomes caller-supplied values. |
| `format_shipping_address` | `64-84` | `formatShippingAddress` | **Ported**: the Stripe shipping payload with empty-string fallbacks and the parent name fallback. |

### Controllers

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_return_url`, `_webhook_url`, `_apple_pay_domain_association_url` | `controllers/main.py:24-26` | `STRIPE_RETURN_URL`, `STRIPE_WEBHOOK_URL`, `STRIPE_APPLE_PAY_DOMAIN_ASSOCIATION_URL` | **Ported** as constants. |
| `WEBHOOK_AGE_TOLERANCE` | `controllers/main.py:28` | `WEBHOOK_AGE_TOLERANCE` | **Ported**: 10 minutes. |
| `stripe_return` | `controllers/main.py:30-67` | none | **Out of scope**: HTTP route, API fetch and redirect. Its reference check is the lookup plan; its return URL is ported in `buildSpecificProcessingValues`. |
| `stripe_acss_client_secret_route` | `controllers/main.py:70-92` | none | **Out of scope**: HTTP route, access-token check (owned by `addon-payment`) and API request. |
| `stripe_webhook` | `controllers/main.py:95-180` | `planWebhookEvent`, `shouldProcessRefundEvent`, `unprocessedRefunds`, `nextRefundPageRequest`, `collectProcessedRefundIds`, `refundTransactionAmount` | **Ported** for the routing, the void skip, the refund pagination and filtering, and the refund amount; the signature check is ported below. The API fetches, the refund transaction creation and the `_record` writes are caller-supplied. Odoo cases: `test_processing_flows.py` webhook cases, `test_refund_flows.py` refund cases. |
| `_include_payment_intent_in_payment_data` | `controllers/main.py:183-188` | `includePaymentIntentInPaymentData` | **Ported**. |
| `_include_setup_intent_in_payment_data` | `controllers/main.py:190-195` | `includeSetupIntentInPaymentData` | **Ported**. |
| `_include_refund_in_payment_data` | `controllers/main.py:197-199` | `includeRefundInPaymentData` | **Ported**. |
| `_create_refund_tx_from_refund` | `controllers/main.py:201-215` | `refundTransactionAmount` | **Ported** for the amount conversion; the child transaction creation is caller-supplied. |
| `_verify_signature` | `controllers/main.py:218-260` | `verifyWebhookSignature`, `parseSignatureHeader` | **Ported**: the webhook secret, timestamp age, `v1` presence and the constant-time HMAC-SHA256 comparison of `timestamp.payload`. The `Forbidden` exception is returned as a failure reason. Odoo cases: `test_processing_flows.py` signature cases (the valid case uses the same Odoo test vector). |
| `stripe_apple_pay_get_domain_association_file` | `controllers/main.py:263-...` | none | **Out of scope**: file read. |
| `_onboarding_return_url`, `_onboarding_refresh_url` | `controllers/onboarding.py:8-9` | `STRIPE_ONBOARDING_RETURN_URL`, `STRIPE_ONBOARDING_REFRESH_URL` | **Ported** as constants. |
| Onboarding redirects | `controllers/onboarding.py:11-45` | none | **Out of scope**: HTTP routes and redirects; the account-link payload is ported in `buildAccountLinkPayload`. |

### Packaging

| Odoo 20 file | Status |
| --- | --- |
| `__manifest__.py` | **Out of scope**: module metadata; the package manifest declares the same Stripe dependency role through the tier list. |
| `data/`, `views/`, `static/`, `i18n/` | **Out of scope**: XML data, views, assets, SDK interaction and translations. |

## Verification

- `packages/addon-payment-stripe`: `bun check` (no type errors) and `bun test`
  (all tests pass).
- The webhook signature test uses the Odoo test vector: empty payload,
  timestamp `1770995241`, secret `whsec_vG1fL6CMUouQ7cObF2VJprLVXT5jBLxB`
  and signature `784393e0…478a26`.
