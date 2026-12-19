# Point of Sale

## Scope

Odoo 20 `point_of_sale` is the Point of Sale application: the `pos.config` /
`pos.session` / `pos.order` / `pos.order.line` / `pos.payment` /
`pos.payment.method` models, the cash control, the receipt rendering and the
OWL frontend. The rewrite ports the pure, DB-free decisions of the backend
models: line amounts, margins and discounts, order tax totals and prices, paid
checks, naming, refund values and plans, payment checks and aggregation,
session/config/payment-method decisions, receipt values and the POS category,
preset and product extensions.

The rewrite adds `packages/addon-point-of-sale`: one root entry point,
`packages/addon-point-of-sale/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-point-of-sale` sits in tier 4, above the `account`, `product` and
`stock` addons whose concepts it ports, and depends only on `pkg-tax` and
`pkg-currency` in code.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/point_of_sale/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-point-of-sale` and unit-tested; it
does not mean the ORM wiring, views, data, controllers or DML around it are
ported. The OWL frontend, hardware/IoT, printers and mail wiring are out of
scope.

## Method mapping

### `pos.order.line` (`models/pos_order_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_refund_qty` | `97-100` | `computeRefundedQty` | **Ported**: the negated sum of the quantities of the refund lines whose order is not cancelled. `tests/order-line.test.ts`. |
| `_prepare_refund_data` | `102-119` | `prepareRefundData` | **Ported** for the values: `name REFUND`, the negated outstanding quantity, `is_total_cost_computed` false and the refunded line id. The copy and the order link are the caller's. `tests/order-flow.test.ts`. |
| `_is_tip_line` | `121-125` | `isTipLine` | **Ported**: tips enabled, a tip product and the line on it. |
| `_compute_amount_line_all` | `164-182` | `computeAmountLineAll` | **Ported**: the discounted price, the quantity forced negative on a refund/negative order (`-abs`), then the absolute `compute_all` totals through pkg-tax. The fiscal-position mapping of the taxes is the caller's. |
| `_onchange_qty` | `195-211` | `computeOnchangeAmounts`, `checkRefundQuantity` | **Ported** for the amount branch (no product leaves the fields, no taxes gives price × qty, taxes give the raw totals) and the refund guard (never refund more than outstanding). The write and the raise are the caller's. |
| `_compute_margin` | `241-251` | `computeLineMargin` | **Ported**: combos have no margin; otherwise the signed subtotal minus cost and the margin over the signed subtotal, 0 at a zero subtotal. |
| `_get_discount_amount` | `253-258` | `getDiscountAmount` | **Ported**: the tax-included price without discount minus the stored tax-included subtotal, magnitudes with the line sign. |
| `_has_discount` | `267-268` | `hasDiscount` | **Ported**: a positive discount. |
| `_get_price_no_discount` | `270-284` | `getPriceNoDiscount` | **Ported**: the line total on the displayed field (tax included or excluded), summed over combo children at the parent quantity. |
| `create`, `write`, `_unlink_except_order_state`, `_onchange_amount_line_all`, `_onchange_product_id`, `_get_tax_ids_after_fiscal_position`, `_prepare_reference_vals`, `_compute_total_cost`, `_prepare_base_lines_for_taxes_computation` | `127-159`, `184-193`, `213-221`, `223-239`, `286-...` | none | **Out of scope**: ORM create/write/unlink, sequences, chatter, pricelist resolution and accounting data. The base-line quantity/refund values are `prepareOrderLineBaseLine`; partner, account, uom and extra tax data stay with the caller. |

### `pos.order` (`models/pos_order.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_amount_paid` | `238-240` | `computeAmountPaid` (`lib/payments.ts`) | **Ported**: payments without a status or with `done`. |
| `_process_payment_lines` (change payment) | `242-275` | `planChangePayment` | **Ported** for the plan: no change on a draft or a zero return, a missing cash method, otherwise the `return` payment values with the first payment's foreign-currency conversion. The creates and the recompute are the caller's. `tests/order-flow.test.ts`. |
| `is_refund_or_negative` | `412-413` | `isRefundOrNegative` | **Ported**. |
| `_compute_refund_related_fields` | `427-431` | `computeRefundRelatedFields` | **Ported**: distinct refunded order ids and the first refunded order. |
| `_compute_has_refundable_lines` | `433-437` | `computeHasRefundableLines` | **Ported**: compared at the `Product Unit` precision, with `isRefundableLine` for the simple ordering helper. |
| `_compute_is_invoiced` | `439-446` | `computeIsInvoiced` | **Ported**: a move outside the session moves is a single invoice, one inside them a global close; only the single invoice marks the order invoiced. |
| `_compute_currency_rate` | `448-451` | none | **Gap**: the rate selection is `pkg-currency`'s, but the order/company/date wiring is ORM; not part of this slice. |
| `_compute_contact_details` | `458-462` | none | **Gap**: mobile formatting needs the phone-validation addon, which is not a dependency here. |
| `_compute_margin` | `479-489` | `computeOrderMargin` | **Ported**: 0 until every line cost is computed, then the sum of line margins over the signed rounded untaxed total. |
| `_get_order_tax_totals` | `496-517` | `selectCashRounding`, `computeOrderTaxTotals` | **Ported**: cash rounding only with payments, restricted to cash when `only_round_cash_method`; the tax details and summary are pkg-tax's. Odoo case: `test_pos_cash_rounding.py` (skipped at the pin, semantics derived from the source). `tests/order-totals.test.ts`. |
| `_compute_prices` | `519-530` | `computeOrderPrices` | **Ported**: paid and returned amounts, refund factor on tax and total, difference against the un-signed total. |
| `_update_sequence_number` | `562-573` | `updateSequenceNumber` | **Ported**: prefix/suffix stripping of the next sequence value. `tests/order-flow.test.ts`. |
| `_get_refunded_orders` | `1031-1033` | `getRefundedOrderIds` | **Ported**: distinct orders of create/update line commands with a refunded line. |
| `_prepare_refund_values` | `1041-1053` | `prepareRefundValues` | **Ported** for the values; the date is the caller's. |
| `_refund` (line loop) | `1076-1104` | `planRefundLines` | **Ported** for the plan: refundable lines and combo-parent re-linking to the refund copies; the copies, recomputes and notifications are the caller's. |
| `_get_order_name_from_pos_reference` | `691-701` | `getOrderNameFromPosReference` | **Ported**: sequence prefix or config name, last reference part, sequence suffix. |
| `_compute_order_name` | `703-707` | `computeOrderName` | **Ported**: a refund is named after the refunded order. |
| `get_reference_last_part` | `709-710` | `getReferenceLastPart` | **Ported**. |
| `_is_pos_order_paid` | `788-794` | `isPosOrderPaid` | **Ported**: a total refund is checked against the original paid amount, then the rounded total against the paid amount. |
| `_get_rounded_amount` | `796-806` | `getRoundedAmount` | **Ported**: whole-total rounding, or only the cash residual when configured, then the currency rounding. |
| `action_pos_order_paid` | `831-855` | `checkOrderPaid` | **Ported** as a decision (paid / rounding tolerance / not paid, with the difference and max difference). Odoo's writes and raises are the caller's. |
| `_prepare_account_move_line_data_for_payments` | `1502-1575` | `aggregateMoveLinePayments` | **Ported** for the aggregation: per (method, real foreign currency, partner), first-seen order, pay-later named after the customer. The move-line values are the caller's. |
| `_process_order`, `_process_saved_order`, `_update_lines`, `_generate_order_invoice`, `_prepare_invoice_vals`, `_generate_pos_order_invoice`, `sync_from_ui`, `search_order_ids` (SQL and order info), `_prepare_account_move_line_data*`, `_prepare_account_move_line_data_for_rounding`, tracking number, mail and receipt actions | `71-235`, `284-318`, `556-...`, `630-682`, `736-786`, `861-1030`, `1106-1260`, `1294-1842` | none | **Out of scope**: ORM writes, transactions, sequence creation, invoice and session accounting, SQL searches, mail and actions. |

### `pos.payment` (`models/pos_payment.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_display_name` | `81-87` | `computePaymentDisplayName` | **Ported**: the label and the formatted amount, or the amount alone. The currency format is a callback. `tests/order-flow.test.ts`. |
| `_check_amount` | `89-93` | `isPaymentEditable` | **Ported** as the decision: a done order or an invoiced order is not editable. The raise is the caller's. |
| `_check_payment_method_id` | `95-104` | `checkPaymentMethodAllowed` | **Ported** as reasons: `not-allowed` when the method is not in the config, `customer-required` for pay later without a customer. |

### `pos.session` (`models/pos_session.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_closing_difference` | `143-145` | `computeClosingDifference` | **Ported**: closing balance minus opening balance. `tests/session.test.ts`. |
| `delete_opening_control_session` | `306-317` | `checkDeleteSession` | **Ported** as the decision: opening control only, no orders; the unlink is the caller's. |
| `_compute_is_in_company_currency` | `345-348` | `computeIsInCompanyCurrency` | **Ported**: same currency id. |
| `_compute_total_payments_amount` | `350-354` | `sumCapturedPayments` | **Ported** for the domain sum: payments of paid, invoiced or done orders. The read group is the caller's. |
| `get_order_count_by_preset` | `425-437` | `getOrderCountByPreset` | **Ported**: non-cancelled orders with a preset and a future pickup time, grouped in first-seen order. |
| `get_cash_in_out_list` | `554-574` | `getCashInOutList` | **Ported**: cash moves sorted by creation date, numbered per direction, named by their payment reference. The access check is the caller's. |
| `_check_if_no_draft_orders` | `759-768` | `checkNoDraftOrders` | **Ported**: the draft orders are returned; the raise is the caller's. |
| `_get_closed_orders` | `831-832` | `getClosedOrders` | **Ported**: neither draft nor cancelled. |
| `_handle_cash_statement_entries` | `909-951` | `computeCashStatementDifference` | **Ported** for the balance difference only (opening balance or statement end); the statement create, payment line and rounding are the caller's. |
| `_get_invoiced_and_non_invoiced_orders` | `1148-1155` | `splitInvoicedOrders` | **Ported**: the paid orders split on single or global invoicing. |
| `_check_invoiced_orders_are_posted` | `1156-1164` | `checkInvoicedOrdersPosted` | **Ported**: the unposted moves are returned; the raise is the caller's. |
| loading, cron (the closing-hour window domain is ported above), closing, accounting move creation, payment lines, reversal and reconciliation (the captured-payments domain is ported above) | `147-300`, `356-424`, `439-552`, `576-830`, `953-1331` | none | **Out of scope**: ORM searches and writes, crons, account move and payment creation, reconciliation. |

### `pos.config` (`models/pos_config.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_next_order_refs` | `236-239` | `getNextOrderRef` | **Ported**: `yy` + device + config + next number. The sequence call is the caller's. `tests/order-flow.test.ts`. |
| `_compute_fast_payment_method_ids` | `375-381` | `computeFastPaymentMethodIds` | **Ported**: keep allowed fast methods, disable the feature when none remain. `tests/config.test.ts`. |
| `_compute_cash_control` | `383-386` | `computeCashControl` | **Ported**: a cash payment method. |
| `_compute_currency` | `404-411` | `computeCurrencyId` | **Ported**: journal currency, its company currency, else the config company currency. |
| `_compute_current_session` | `413-424` | `computeCurrentSession` | **Ported**: the first non-closed session (records in id desc order) and whether one is past opening control. |
| `_check_payment_methods` | `565-571` | `checkSingleCashPaymentMethod` | **Ported**: at most one cash method; the raise is the caller's. |
| `_compute_current_session_user` | `582-598` | `computeCurrentSessionUser` | **Ported**: the running session's cashier, state and whole days open. |
| `_check_rounding_method_strategy` | `599-612` | `checkRoundingMethodStrategy` | **Ported**: cash rounding needs the add-invoice-line strategy. The translated label is the caller's. |
| `_check_currencies` | `620-634` | `checkConfigCurrencies` | **Ported** as reasons in Odoo's check order: default pricelist available, payment-method currency, available pricelist currency. |
| `_get_available_pricelists` | `1448-1451` | `getAvailablePricelistIds` | **Ported**: available plus default when pricelists are used, else the default only. |
| `_is_quantities_set` | `1467-1469` | `isQuantitiesSet` | **Ported**: closing entry per product. |
| `_get_rounding_method_for_invoice` | `1489-1502` | `computeRoundingMethodForInvoice` | **Ported**: cash rounding, a rounding method and a non-zero payment difference, cash lines only when configured. |
| defaults, loading, onboarding (the paid-orders domain is ported above), `create`/`write`, sequences, groups, modules, `open_ui`, statistics, demo data, graph and checks with only an ORM side | `28-234`, `241-374`, `388-403`, `431-564`, `573-581`, `614-619`, `636-710`, `711-1444`, `1453-1488` | none | **Out of scope**: ORM, settings view, sequences, module installation, onboarding, demo data, statistics, SQL and actions. |

### `pos.payment.method` (`models/pos_payment_method.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_hide_qr_code_method` | `154-158` | `computeHideQrCodeMethod` | **Ported**: hidden unless a bank QR method has several formats. `tests/payment-method.test.ts`. |
| `_check_currency_ids` | `190-195` | `checkPaymentMethodCurrencyIds` | **Ported**: only cash and bank may hold several currencies. |
| `_constraint_journal_payment_method_type` | `197-204` | `checkJournalPaymentMethodType` | **Ported**: a cash/bank method needs a journal of its type. |
| `_compute_type` | `205-212` | `computeType` | **Ported**: the journal type for cash/bank, else pay later. |
| `_compute_available_payment_method_types` | `213-224` | `computeAvailablePaymentMethodTypes` | **Ported**: cash is cash machine or none, bank anything but a cash machine, others nothing. |
| `_compute_available_payment_providers` | `226-242` | `computeAvailablePaymentProviders` | **Ported**: the providers of the selected integration. |
| `_is_write_forbidden` | `289-300` | `isWriteForbidden` | **Ported**: an open session locks the accounting fields, with Odoo's exemptions for a missing journal and outstanding account. |
| `_force_payment_method_type_values` | `359-373` | `forcePaymentMethodTypeValues` | **Ported**: clear the fields the integration does not use, in place in Odoo, on a copy here. |
| `_check_cash_method_single_shop` | `406-421` | `checkCashMethodSingleShop` | **Ported** as reasons: one shop per cash method, one cash method per shop. |
| provider selection helpers, onchanges, create/write/copy, QR, payment line creation | `15-102`, `104-189`, `250-288`, `302-358`, `375-405`, `423-626` | none | **Out of scope**: provider registry, ORM writes, account payment/statement creation and QR generation. |

### `pos.order` receipt (`receipt/pos_order_receipt.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_str_notes` | `16-30` | `getStrNotes` | **Ported**: strings, lists and JSON lists are joined; anything else is empty. `tests/receipt.test.ts`. |
| `_order_receipt_preset_datetime` | `44-54` | `presetDateTimeKind` | **Ported** as the format decision (`time` on the same shop day, else `datetime`), with the shop timezone dates. Odoo cases: `test_order_receipt.py` `test_change_receipt_preset_time_dates_the_pickup_only_when_needed`. The formatting is the caller's. |
| `_order_receipt_generate_taxe_data` | `96-114` | `computeReceiptTaxValues` | **Ported**: signed totals, rounding apart, discount shown negative, tax groups of the first subtotal. The currency format is a callback. |
| `_get_total_item_count` | `205-209` | `getTotalItemCount` | **Ported**: groupable units count their quantity, others one, combo parents skipped. Odoo case: `test_order_receipt.py` `test_total_item_count`. |
| `_order_receipt_generate_cashier_name` | `198-199` | `getCashierName` | **Ported**: the first word. |
| `order_receipt_generate_data` (conditions and tips) | `213-245` | `computeReceiptConditions`, `computeTipsConfiguration` | **Ported** for the conditions (QR needs a portal mode and a non-draft order, VAT for Europe, URL display, self invoicing, restaurant) and the tip configuration. The QWeb data assembly is the caller's. |
| `_prepare_preparation_grouped_data` | `345-359` | `preparePreparationGroupedData` | **Ported**: group by group name (first index wins) and sort groups by index. Odoo mutates; the port returns a copy. |
| `_split_receipts_per_product` | `361-411` | `splitReceiptsPerProduct` | **Ported**: one ticket per base-unit whole quantity with combo children on the parent's ticket, one ticket for weighted or non-base lines. Odoo case: `test_order_receipt.py` `test_split_per_product_preserves_combo_children`. |
| `_get_preset_customer_info` | `486-493` | `getPresetCustomerInfo` | **Ported**: email, phone and address, false when all are empty. |
| service fee display of `_order_receipt_generate_line_data` | `129-179` | `getServiceFeeDisplayInfo`, `computeReceiptLineDisplayPrice` | **Ported** for the fee amount/description and the displayed line total (line plus combo children on the displayed field). Odoo cases: `test_service_fee_receipt_description_percent` and `..._fixed`. |
| HTML/image/QR rendering, line and payment record reads, preparation output, raster and ePOS | `59-94`, `116-127`, `181-196`, `247-343`, `413-484`, `495-634` | none | **Out of scope**: QWeb, wkhtmltoimage, qrcode/PIL, record reads and printer raster encoding. |

### `pos.category` (`models/pos_category.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_complete_name` | `61-67` | `computeCompleteName` | **Ported**: parent path and name joined with ` / `. `tests/catalog.test.ts`. |
| `_get_descendants` | `103-108` | `getDescendantIds` | **Ported**: depth first in child order, unique ids. |
| `_get_parents` | `110-116` | `getParentIds` | **Ported**: the category and its parents to the root, in first-seen order. |
| `_check_hour` | `118-125` | `checkCategoryHour` | **Ported** as reasons: until range, after range, until before after. |
| `_compute_has_image`, `_compute_product_count`, archive/unlink checks, actions | `69-101`, `127-156` | none | **Out of scope**: the image flag is `bool(image_128)` and the rest is ORM/SQL/actions. |

### `pos.preset` (`models/pos_preset.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_check_service_fee` | `33-50` | `checkServiceFee` | **Ported** as reasons: missing product, percentage outside 0..1, negative amount. `tests/catalog.test.ts`. |
| `_check_slots` | `52-57` | `checkAttendanceSlots` | **Ported**: an attendance interval must start before it ends on the 24h clock. |
| `_compute_has_image` | `86-91` | none | **Out of scope**: `bool(image_512)` only. |
| loading, counts, slots usage, actions, unlink | `59-84`, `93-151` | none | **Out of scope**: ORM searches and writes, actions. |

### `product.template` (`models/product_template.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_color` | `70-74` | `computeColorFromCategories` | **Ported**: the first POS category color; Odoo keeps the old value without a category, so `undefined` is returned. `tests/catalog.test.ts`. |
| `_process_pos_ui_product_product` (tax filter) | `190-222` | `filterTaxesOnCompany` | **Ported**: the first company in the chain with a matching tax wins. Odoo's set order is arbitrary; the port sorts. |
| `_onchange_sale_ok` | `274-277` | `computeAvailableInPosOnSaleOk` | **Ported**. |
| `_onchange_available_in_pos` | `279-282` | `computeSaleOkOnAvailableInPos` | **Ported**. |
| `_check_combo_inclusions` | `284-289` | `checkComboInclusions` | **Ported**: an unavailable product cannot stay in a combo. |
| loading, SQL, metadata, archive/delete guards, `get_product_info_pos` | `16-68`, `76-188`, `224-272`, `291-374` | none | **Out of scope**: ORM searches, SQL, access, currency conversion of loaded data and the product info dictionary. |

### Domain builders

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `pos.config._get_paid_orders_config_domain` | `pos_config.py:288-291` | `getPaidOrdersConfigDomain` | **Ported**: the config id plus its trusted config ids as an `in` condition. `tests/session.test.ts`. |
| `pos.session._get_captured_payments_domain` | `pos_session.py:668-669` | `getCapturedPaymentsDomain` | **Ported**: payments of the sessions in the paid, invoiced or done orders. |
| `pos.order.search_order_ids` (state domain) | `pos_order.py:1208-1224` | `getSearchOrderStateDomain` | **Ported** for the state filter: cancelled, or the paid view's `state not in [cancel, draft] OR (state != draft AND is_refund)` tagged tree. The SQL order-info and read are out of scope. |
| `pos.session._cron_generate_invoice_period` (hour window) | `pos_session.py:459-487` | `getClosingHourWindowDomain` | **Ported**: the closing hour in `(start, end]`, wrapping midnight when the start is after the end. |

## Intentional differences

- Recordsets become ids or plain arrays; an Odoo `False` becomes `false` or
  `null` as in the source, never a Python object.
- Odoo raises `UserError`/`ValidationError`; the port returns a
  `CheckResult` with a reason, or a plan/decision, and the caller raises and
  renders the translated message.
- Translated labels become English strings or descriptors (the preset date
  format, the strategy reason); formatting is passed in as a callback so no
  locale or timezone is baked into the package.
- `preparePreparationGroupedData` returns a copy with `groupedData` where Odoo
  mutates the dictionary in place.

## Unknown

- The exact rendered receipt HTML, QR image and ePOS raster bytes.
- The complete accounting data of the closing entry and the invoice
  generation flows; only the aggregation and the pure decisions are ported.
- The hardware/IoT and printer paths, and the OWL frontend behavior.