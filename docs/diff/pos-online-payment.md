# POS online payment

## Scope

Odoo 20 `pos_online_payment` lets a Point of Sale order be paid through a
payment provider: the cashier requests an amount, the customer pays on the
`/pos/pay` portal, the transaction creates an `account.payment` and a
`pos.payment` line, and the POS browser is notified to refresh the order. It is
an auto-install addon depending on `point_of_sale` and `account_payment`.

The rewrite lives in `packages/addon-pos-online-payment`: one root entry point,
`index.ts`, with the implementation private in `lib/` (`pos-payment`,
`pos-order`, `pos-payment-method`, `pos-payment-values`, `pos-config`,
`payment-transaction`, `actions`, `payment-portal`, `payment-portal-transaction`, `payment-status`, `pos-models`,
`payment-screen`, `pos-store`, `order-validation`). Tests import only the root
file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_online_payment/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body or decision is in `addon-pos-online-payment` and
unit-tested; it does not mean the recordset, the controller, the bus, the QWeb
rendering or the translation around it is ported. Recordsets become plain
objects, Odoo `False` becomes `null` (or `false` where the original JavaScript
uses it), and a user-facing Odoo exception becomes the English message, either
returned or thrown as `PosOnlinePaymentError`.

## Method mapping

### `pos.payment` (`models/pos_payment.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `online_account_payment_id` | `14` | none | **Out of scope**: Many2one storage. The value is an input of the validation and of the write guard. |
| `create` | `16-42` | `validatePosPaymentCreation` | **Ported, verified**: values grouped by method, an online method needs an accounting payment on every line, a non-online method may not carry one, every referenced accounting payment must exist. Evidence `tests/pos-payment.test.ts`; Odoo `test_refuse_online_payment_without_accounting_payment` asserts the same message. The `search_read`, `search_count` and `super().create` stay with the caller. |
| `write` | `44-47` | `validatePosPaymentWrite` | **Ported, verified**: an essential key present in the values (even with a false value) on an online payment raises. Evidence `tests/pos-payment.test.ts`. `super().write` stays with the caller. |
| `_check_payment_method_id` | `49-56` | `planPosPaymentMethodIdCheck` | **Ported, verified** as the decision: online payments are split out and an unexpected online method is flagged for the warning; the base constraint runs on the other payments. Evidence `tests/pos-payment.test.ts`. The warning log and the `super()` call are the caller's. |

### `pos.order` (`models/pos_order.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `online_payment_method_id`, `next_online_payment_amount` | `9-10` | none | **Out of scope**: field storage. The method id is `firstOnlinePaymentMethod`'s result, the amount is an input and output of `getAndSetOnlinePaymentsData`. |
| `_compute_online_payment_method_id` | `12-15` | `firstOnlinePaymentMethod` (`pos-config`) | **Ported, verified** as the selection helper. Evidence `tests/pos-config.test.ts`. The ORM compute loop is the caller's. |
| `get_amount_unpaid` | `17-22` | `getAmountUnpaid` | **Ported, verified**: with cash rounding limited to cash the exact residual is returned, otherwise the rounded total minus paid, both at the currency rounding. Evidence `tests/pos-order.test.ts` and Odoo `test_online_payment_with_cash_rounding_only_cash_method` (15.28 total, 10 cash, 5.28 online). `_get_rounded_amount` from `point_of_sale` is an input. |
| `_clean_payment_lines` | `24-27` | `onlinePaymentLinesToCleanDomain` | **Ported, verified** as the search domain (order, no accounting payment, online method). Evidence `tests/pos-order.test.ts`. The unlink is the caller's. |
| `get_and_set_online_payments_data` | `29-61` | `getAndSetOnlinePaymentsData` | **Ported, verified**: a paid order returns the paid payload; otherwise the unpaid amount plus a provided next amount either marks the order for deletion (zero, no online payment, draft, no restaurant, no trusted config) or is stored when valid. Evidence `tests/pos-order.test.ts`. The search, read, unlink and field write are the caller's. |
| `_check_next_online_payment_amount` | `63-65` | `checkNextOnlinePaymentAmount` | **Ported, verified**: inclusive zero and unpaid bounds at the currency rounding. Evidence `tests/pos-order.test.ts`. |
| `_get_checked_next_online_payment_amount` | `67-70` | `getCheckedNextOnlinePaymentAmount` | **Ported, verified**: the amount or null. Evidence `tests/pos-order.test.ts`. |
| `_process_order` | `72-82` | `shouldFilterDraftOrderPayments`, `filterDraftOrderPaymentCommands` | **Ported, verified**: a draft order with an online method drops create/update payment commands of that method. Evidence `tests/pos-order.test.ts`. The session/config recordsets and `super()._process_order` are the caller's. |

### `pos.payment.method` (`models/pos_payment_method.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `online_payment_provider_ids`, `has_an_online_payment_provider` | `10-11` | none | **Out of scope**: field storage and domain. The provider ids are inputs of `getOnlinePaymentProviders`. |
| `type` selection | `12-15` | `ONLINE_PAYMENT_METHOD_TYPE`, `ONLINE_PAYMENT_TYPE_SELECTION` | **Ported, verified** as the selection entry (`online: Online`). The `ondelete` cascade is ORM. Evidence `tests/pos-payment-method.test.ts`. |
| `_load_pos_data_read` | `17-28` | `isCustomerRequiredForOnlinePayment` | **Ported, verified**: `_customer_required` is true when a provider code is `aps` or `flutterwave`. Evidence `tests/pos-payment-method.test.ts`; Odoo `test_payment_method_customer_required` patches the code list to `none` and asserts the loaded record. The read and the record mutation are the caller's. |
| `_get_online_payment_providers` | `30-43` | `getOnlinePaymentProviders`, `filterOnlinePaymentProvidersForConfig` | **Ported, verified**: configured providers win over all published ones; without a config the set is returned; otherwise a provider fits when it has no journal currency or the config currency, and one invalid provider raises when `error_if_invalid`. Evidence `tests/pos-payment-method.test.ts`. The searches are the caller's. |
| `_compute_has_an_online_payment_provider` | `45-51` | `computeHasAnOnlinePaymentProvider` | **Ported, verified**: only an online method with at least one provider. Evidence `tests/pos-payment-method.test.ts`. |
| `_check_pos_config_online_payment` | `53-60` | `findDuplicateOnlinePaymentConfigs`, `duplicateOnlinePaymentMessage` | **Ported, verified**: every config linked to an online method may have no other online method. Evidence `tests/pos-payment-method.test.ts`. Odoo raises on the first duplicate; the plan returns all. |
| `create` | `62-67` | `forceOnlinePaymentValues` | **Ported, verified** as the values transform. Evidence `tests/pos-payment-method.test.ts`. The create itself is the caller's. |
| `write` | `69-85` | `forceOnlinePaymentValues(vals, true)` | **Ported, verified** as the values transform and the if-present variant. Evidence `tests/pos-payment-method.test.ts`. The online/not-online recordset split and the `super()` calls are the caller's. |
| `_force_online_payment_values` | `87-102` | `forceOnlinePaymentValues` | **Ported, verified**: type online when present, the five disabled fields false, payment method type none; if-present touches only existing keys. Evidence `tests/pos-payment-method.test.ts`. Returns a copy instead of mutating. |
| `_get_provider_selection` | `104-107` | `getProviderSelection` | **Ported, verified**: empty only for a single online method, null delegates to the base. Evidence `tests/pos-payment-method.test.ts`. |
| `_get_or_create_online_payment_method` | `109-132` | `planOnlinePaymentMethod`, `onlinePaymentMethodDefaults` | **Ported, verified** as the selection: config-compatible method, else company method, else the create defaults (name Online Payment, type online, sequence 3). Evidence `tests/pos-payment-method.test.ts`. The searches, `.exists()` and create are the caller's. |
| `_onchange_type` | `134-137` | `paymentMethodTypeAfterTypeChange` | **Ported, verified**: the provider widget is always hidden. Evidence `tests/pos-payment-method.test.ts`. |
| `_get_customer_required_providers_code` | `139-140` | `CUSTOMER_REQUIRED_PROVIDER_CODES` | **Ported, verified**: `aps`, `flutterwave`. Evidence `tests/pos-payment-method.test.ts`. |
| `_create_online_payment_line_transfer` | `142-194` | `onlinePaymentTransferTotal`, `onlinePaymentTransferReference`, `buildOnlinePaymentTransferMove` | **Ported, verified** as the values: the payment total, the reference naming both accounts, and the entry crediting the POS receivable and debiting the provider receivable. Evidence `tests/pos-payment-method.test.ts`. The order filtering, `account.move` create and post, and the returned lines are the caller's. |
| `_create_payment_line` | `196-199` | `shouldUseOnlineTransfer` | **Ported, verified**: an online method creates the transfer instead of the normal line. Evidence `tests/pos-payment-method.test.ts`. The transfer and the base line are the caller's. |

### `pos.config` (`models/pos_config.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_check_online_payment_methods` | `11-22` | `checkOnlinePaymentMethods` | **Ported, verified**: at most one online method and at least one provider supporting the config currency. Evidence `tests/pos-config.test.ts`. The recordset loop is the caller's. |
| `_get_cashier_online_payment_method` | `24-26` | `firstOnlinePaymentMethod` | **Ported, verified**: first online method or null. Evidence `tests/pos-config.test.ts`. |
| `_create_online_payment_demo` | `28-37` | none | **Gap**: demo data creation, module install and the demo provider xmlid are ORM and database setup. |
| `_create_journal_and_payment_methods` | `39-45` | none | **Gap**: journal and payment method creation through the ORM. |

### `payment.transaction` and `account.payment` (`models/payment_transaction.py`, `models/account_payment.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `payment.transaction.pos_order_id`, `account.payment.pos_order_id` | `payment_transaction.py:11`, `account_payment.py:10` | none | **Out of scope**: field storage. |
| `_compute_reference_prefix` | `payment_transaction.py:13-25` | `computeReferencePrefix` | **Ported, verified**: the POS order reference when known, null delegates to the base. Evidence `tests/payment-transaction.test.ts`. The browse and exists are the caller's. |
| `_post_process` | `payment_transaction.py:27-30` | none | **Gap**: the hook that chains the POS processing after the payment post-processing. |
| `_process_pos_online_payment` | `payment_transaction.py:32-70` | `shouldProcessPosOnlinePayment`, `isNonPositiveOnlinePaymentAmount`, `negativeOnlinePaymentAmountMessage`, `missingOnlinePaymentMessage`, `missingOnlinePaymentMethodMessage`, `buildPosOnlinePaymentValues`, `buildTransactionPaymentUpdateValues`, `shouldProcessSavedOrder`, `onlinePaymentsNotification` | **Ported, verified** as the guard, the amount check, the messages and the values. Evidence `tests/payment-transaction.test.ts`. `_create_payment`, `add_payment`, the record updates, `_process_saved_order` and the bus notify are the caller's. |
| `action_view_pos_order` | `payment_transaction.py:71-84`, `account_payment.py:12-25` | `posOrderAction` | **Ported, verified**: the same window action in both models. Evidence `tests/payment-transaction.test.ts`. |

### Payment portal (`controllers/payment_portal.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_check_order_access` | `14-24` | `orderAccessError` | **Ported, verified** as the state decision: a cancelled order is refused. Evidence `tests/payment-portal.test.ts`. `_document_check_access` and the AccessError for a bad token are ORM. |
| `_ensure_session_open` | `26-29` | `sessionOpenError` | **Ported, verified**: a closed session is refused. Evidence `tests/payment-portal.test.ts`. |
| `_get_partner_sudo` | `31-32` | none | **Out of scope**: a one-line record accessor (`user.partner_id`). |
| `_redirect_login` | `34-35` | none | **Gap**: HTTP redirect to the login page. |
| `_get_amount_to_pay` | `37-53` | `getAmountToPay` | **Ported, verified**: zero for a paid order, the unpaid amount minus transactions being processed, capped by the cashier's valid next amount. Evidence `tests/payment-portal.test.ts`. The transaction search and reads are the caller's. |
| `_is_valid_amount` | `55-57` | `isValidAmount` | **Ported, verified**: a positive amount at the currency rounding. Evidence `tests/payment-portal.test.ts`. Odoo also checks the Python float type; JS numbers are all floats, so finiteness is checked instead. |
| `_get_allowed_providers_sudo` | `59-67` | `intersectAllowedProviders`, `NO_ONLINE_PAYMENT_METHOD` | **Ported, verified** as the intersection of available and configured providers, keeping the available order. Evidence `tests/payment-portal.test.ts`. The UserError when no method exists, `_find_available_providers` and the provider resolution are the caller's. |
| `_new_url_params` | `69-75` | `newUrlParams` | **Ported, verified**: access token, then the exit route when set. Evidence `tests/payment-portal.test.ts`. |
| `_get_pay_route` | `78-80` | `payRoute` | **Ported, verified**. Evidence `tests/payment-portal.test.ts`. |
| `_get_landing_route` | `82-87` | `landingRoute` | **Ported, verified**: the transaction id is added last. Evidence `tests/payment-portal.test.ts`. |
| `pos_order_pay` | `90-164` | `orderAccessError`, `sessionOpenError`, `effectiveExitRoute`, `getAmountToPay`, `isValidAmount`, `decidePayPage`, `intersectAllowedProviders` | **Ported, verified** as the decisions: kiosk drops the exit route, an inactive currency renders without it, an invalid amount redirects to the exit route when present or renders without an amount, a valid one is rendered. Evidence `tests/payment-portal.test.ts`. The HTTP route, the rendering, the public user, the token search and the provider search are the caller's. |
| `_render_pay` | `166-167` | none | **Gap**: QWeb rendering. |
| `pos_order_pay_transaction` | `170-283` | `checkOnlinePaymentTransaction`, `prepareTransactionKwargs`, `transactionLandingRoute` | **Ported, verified** as the ordered checks and the kwargs values. Evidence `tests/payment-portal-transaction.test.ts`. `_validate_transaction_kwargs`, the `FOR UPDATE` lock, `_create_transaction` and `_get_processing_values` are the caller's. |
| `pos_order_pay_confirmation` | `285-334` | `initialPayConfirmationContext`, `confirmationMatchesOrder`, `confirmationTransactionValues`, `confirmationState` | **Ported, verified** as the decisions and context values: initial error context, transaction/order match, order and transaction values, tx_error or success state. Evidence `tests/payment-portal-transaction.test.ts`. The reads, the `_process_pos_online_payment` call and the redirect are the caller's. |
| `_render_pay_confirmation` | `336-337` | none | **Gap**: QWeb rendering. |

### Payment status (`controllers/payment_status.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `get_payment_status_template_xmlid` | `8-11` | `paymentStatusTemplateXmlid` | **Ported, verified**: the POS template for a POS order transaction, null for the base one. Evidence `tests/payment-status.test.ts`. |
| `_get_payment_status_values` | `13-20` | `updatePaymentStatusValues` | **Ported, verified** as the guard and the value update: the POS values are added when the transaction has a POS order. Evidence `tests/payment-status.test.ts`. The recordsets are the caller's. |
| `_update_payment_status_values` | `22-28` | `updatePaymentStatusValues` | **Ported, verified** as the field mapping (tracking number, restaurant, logo, company name). Evidence `tests/payment-status.test.ts`. `image_data_uri` (image encoding and mimetype detection) is a gap; the rendered logo is an input. |

### POS front-end (`static/src/**`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PosOrder.serializeForORM` | `app/models/pos_order.js:6-19` | `unsyncedOnlinePaymentUuids`, `filterSerializedPaymentCommands` | **Ported, verified**: unsynced online lines are selected by uuid and their serialized commands dropped. Evidence `tests/pos-models.test.ts`. The model and the serialization are the caller's. |
| `PosOrder.isCustomerRequired` | `app/models/pos_order.js:20-23` | `isCustomerRequired` | **Ported, verified**. Evidence `tests/pos-models.test.ts`. |
| `PosOrder.paymentsRequireCustomer` | `app/models/pos_order.js:24-30` | `paymentsRequireCustomer` | **Ported, verified**: an online line whose method requires a customer. Evidence `tests/pos-models.test.ts`. |
| `PosPayment.canBeAdjusted` | `app/models/pos_payment.js:6-11` | `canBeAdjusted` | **Ported, verified**: never for an online line. Evidence `tests/pos-models.test.ts`. |
| `PosPayment.currency` | `app/models/pos_payment.js:13-19` | `paymentCurrency` | **Ported, verified**: the config currency for an online line. Evidence `tests/pos-models.test.ts`. |
| payment lines delete button | `screens/payment_screen/payment_lines/payment_lines.xml` | `canDeletePaymentLine` | **Ported, verified**: hidden when the line has an online accounting payment. Evidence `tests/pos-models.test.ts`, mirroring the addon's `payment_lines.test.js` (count 0 with an online accounting payment, 1 without). |
| `PaymentScreen.configPaymentMethods` | `app/screens/payment_screen/payment_screen.js:5-12` | `configPaymentMethods` | **Ported, verified**: no online method once the order is paid. Evidence `tests/payment-screen.test.ts`. |
| `PaymentScreen.updateSelectedPaymentline` | `app/screens/payment_screen/payment_screen.js:13-21` | `shouldUpdateSelectedPaymentLine` | **Ported, verified** as the guard: a selected online line of a paid order is frozen. Evidence `tests/payment-screen.test.ts`. The base update is the caller's. |
| `PosStore.setup` bus handler | `app/services/pos_store.js:6-23` | none | **Gap**: websocket, server order reload and the RPC; the state reconciliation it triggers is `planOnlinePaymentsSync`. |
| `PosStore.updateOnlinePaymentsDataWithServer` | `app/services/pos_store.js:24-44` | none | **Gap**: the RPC and the console logging. The result processing is `planOnlinePaymentsSync`. |
| `PosStore.processOnlinePaymentsDataFromServer` | `app/services/pos_store.js:45-137` | `planOnlinePaymentsSync` | **Ported, verified** as a plan: placeholders deleted, paid order resolved, deleted order cleared, matching lines updated, missing payments created, done lines missing on the server removed from the view, resolvers and `modified_payment_lines` decided. Evidence `tests/pos-store.test.ts`. The model mutations are the caller's. |
| `OrderPaymentValidation.getRemainingOnlinePaymentLines` | `app/utils/order_payment_validation.js:10-14` | `getRemainingOnlinePaymentLines` | **Ported, verified**. Evidence `tests/order-validation.test.ts`. |
| `OrderPaymentValidation.checkRemainingOnlinePaymentLines` | `app/utils/order_payment_validation.js:15-47` | `checkRemainingOnlinePaymentLines`, `invalidOnlinePaymentBody`, `invalidOnlinePaymentsBody` | **Ported, verified**: a non-positive remaining line is refused first, then the total must be the unpaid amount at the currency rounding. Evidence `tests/order-validation.test.ts`. The dialogs and the currency formatting are the caller's. |
| `OrderPaymentValidation.isOrderValid` | `app/utils/order_payment_validation.js:48-188` | `onlinePaymentsRequireCustomerEmail` | **Gap** (partially expressed): the customer with email requirement is ported and tested, the rest is async orchestration over RPC, dialogs, the QR popup and navigation. |
| `OrderPaymentValidation.cancelOnlinePayment` | `app/utils/order_payment_validation.js:189-192` | none | **Gap**: the RPC with amount 0. The server decision is `getAndSetOnlinePaymentsData`. |
| `OrderPaymentValidation.afterPaidOrderSavedOnServer` | `app/utils/order_payment_validation.js:193-260` | `decideAfterPaidOrderSaved` | **Ported, verified** as the decisions: missing payload is a server error, an empty or other order is a saving issue, then the paid mark, the cash drawer and the invoice download or its failure. Evidence `tests/order-validation.test.ts`. The dialogs, the download, the push resolution, `afterOrderValidation` and the navigation are the caller's. |
| `CustomerDisplayTerminalPlugin._buildDisplayPayload` | `overrides/pos_overrides/services/customer_display_plugin.js:5-10` | `buildCustomerDisplayPayload` | **Ported, verified**: the online payment data, always a fresh object. Evidence `tests/payment-screen.test.ts`. The plugin is the caller's. |
| `PosStore.validateOrder` | `overrides/pos_overrides/services/pos_store.js:6-20` | `shouldSyncOrderBeforeValidation` | **Ported, verified** as the decision: an unsynced order with an online fast method or line is synchronized first. Evidence `tests/pos-store.test.ts`. The date serialization, `addPendingOrder`, `syncAllOrders` and `super().validateOrder` are the caller's. |
| `PaymentStatus.setup` | `portal/js/payment_status_dwell.js:5-8` | none | **Out of scope**: component lifecycle; the start time is an input. |
| `PaymentStatus.redirectToLandingPage` | `portal/js/payment_status_dwell.js:9-21` | `remainingDwellMs` | **Ported, verified** as the wait computation, never negative. Evidence `tests/payment-screen.test.ts`. The timeout and the redirect are the caller's. |

### Odoo tests (`tests/**`, `static/tests/**`)

| Odoo test | What it asserts | Rewrite evidence |
| --- | --- | --- |
| `test_refuse_online_payment_without_accounting_payment` | Creating a POS online payment without an accounting payment raises, and the session can still close | `tests/pos-payment.test.ts` (the message and the rejection); the session close is a gap |
| `test_online_payment_with_cash_rounding_only_cash_method` | The unpaid amount is the exact residual 5.28, not 5.30, and the next amount is stored | `tests/pos-order.test.ts` |
| `test_no_second_online_payment_before_post_processing` | A done transaction without a POS payment leaves nothing to pay | `tests/payment-portal.test.ts` (`getAmountToPay` with processing amounts) and `tests/payment-portal-transaction.test.ts` (nothing-to-pay response) |
| `test_payment_method_customer_required` | `_customer_required` is true for a requiring provider code | `tests/pos-payment-method.test.ts` |
| `payment_lines.test.js` | The delete button is hidden with an online accounting payment | `tests/pos-models.test.ts` |
| `customer_display.test.js` | The customer display shows the QR payment card | `tests/payment-screen.test.ts` (payload only; the DOM is a gap) |
| `online_payment_tour.js`, `test_errors_tour`, `test_selected_customer_after_adding_payment_sync`, `test_payment_method_customer_required` tour, `test_invalid_access_token` | UI flows, token access and tours | Gaps: they exercise controllers, bus and browser, not pure functions |

## Gaps

- `pos.payment.method._get_or_create_online_payment_method`'s post-create
  `if not payment_method_id: raise` cannot happen in the pure plan; the caller
  keeps that check around its create.
- `image_data_uri` for the payment status logo is not ported (image encoding
  and mimetype detection); `updatePaymentStatusValues` takes the rendered logo.
- The payment portal HTTP routes and QWeb rendering: `pos_order_pay`,
  `_render_pay`, `pos_order_pay_confirmation`, `_render_pay_confirmation`, the
  login redirect, the `FOR UPDATE` row lock, `_create_transaction` and
  `_validate_transaction_kwargs` from the `payment` base.
- The POS front-end services: websocket and bus (`ONLINE_PAYMENTS_NOTIFICATION`),
  the server order reload, the RPC wrappers, the model mutations and resolvers,
  the QR popup, the dialogs and navigation, and the `isOrderValid` orchestration.
- The recordset side of every model: fields and their storage, computes,
  searches, reads, creates, writes, unlinks, posts, the `_create_payment` and
  `add_payment` helpers, and the `super()` calls into `point_of_sale`,
  `account_payment` and `payment`.
- Demo data (`_create_online_payment_demo`), the journal and payment method
  creation, the data files, views, security CSV and translations.
- The session close and accounting reconciliation around the Odoo flow tests.

## Unknown

- No differential run against Odoo. The expected values come from the source,
  the addon's own tests and the payment base.
- The exact URL encoding of the portal routes: the port implements Python
  `quote_plus` (space as `+`, only `A-Za-z0-9_.-~` safe). Tokens are opaque, so
  exotic characters are not verified against Werkzeug.
- `getAmountUnpaid` takes `_get_rounded_amount(amount_total)` as an input; the
  `point_of_sale` rounding strategy itself is not ported here.
- `planOnlinePaymentsSync` keeps Odoo's asymmetry: a done line missing on the
  server is only removed from the payment-lines view, not deleted from the
  model. Whether that is intentional in Odoo is not established.
- Floating-point equality: the plan matches amounts with `currency.isZero` of
  the difference, exactly like Odoo's `isZero`.

## Intentional differences

- Recordsets and ORM fields are plain input objects; Odoo booleans are `null`
  (or `false` where the original JavaScript uses `false`); record ids are
  numbers.
- `forceOnlinePaymentValues` returns a copy instead of mutating the dict.
- `findDuplicateOnlinePaymentConfigs` returns all offending configs where Odoo
  raises on the first one, and `duplicateOnlinePaymentMessage` carries the
  message.
- `filterOnlinePaymentProvidersForConfig` and `checkOnlinePaymentMethods`
  throw `PosOnlinePaymentError` with the Odoo message and error kind instead of
  a UserError or ValidationError.
- Messages are returned in English, the source of Odoo's translated strings;
  translation happens in the caller.