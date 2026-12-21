# POS sale

## Scope

Odoo 20 `pos_sale` is the link module between Point of Sale and Sales
(`depends: ['point_of_sale', 'sale_management']`). It links POS order lines to
sale orders and sale order lines, computes the sale order amounts and invoiced
quantities from POS payments and refunds, prepares invoices from POS orders,
feeds the POS frontend with sale orders, and extends the sales report and
receipt with POS data.

The rewrite adds `packages/addon-pos-sale`: one root entry point,
`packages/addon-pos-sale/index.ts`, with `lib/` private. Tests import only that
root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-pos-sale` sits in tier 5, above `addon-sale` (tier 4) and `addon-uom`
(tier 1). `addon-point-of-sale` is not present in this branch, so the generic
POS super computes and models are caller inputs or gaps here.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_sale/` unless stated otherwise). Line numbers are
that checkout's.

"Ported" means the pure body is in `addon-pos-sale` and unit-tested; it does
not mean the ORM wiring, views, data or DML around it is ported. ORM writes, the
OWL components and the mail/view wiring are out of scope.

## Method mapping

### `sale.order` (`models/sale_order.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `pos_order_line_ids`, `pos_order_count` fields | `8-13` | none | **Out of scope**: storage and access groups. |
| `_load_pos_data_domain` | `15-17` | `saleOrderPosLoadDomain` | **Ported**: `[['pos_order_line_ids.order_id.state', '=', 'draft']]`. Evidence: `tests/pos-load.test.ts`. |
| `_load_pos_data_fields` | `19-22` | `saleOrderPosLoadFields` | **Ported**: the 15 field names. Evidence: `tests/pos-load.test.ts`. |
| `load_sale_order_from_pos` | `24-44` | `assembleSaleOrderPosLoadData` | **Partially ported**: the model-keyed dictionary assembly is ported. Gaps: every `read`, the product load and the ORM records are the caller's. Evidence: `tests/pos-load.test.ts`. |
| `_count_pos_order` | `46-49` | `countLinkedPosOrders` | **Ported**: `mapped('order_id')` deduplicates. Evidence: `tests/sale-order-pos.test.ts`. |
| `action_view_pos_order` | `51-59` | `actionViewPosOrder` | **Ported**: the window action and its domain. The translated name is English. Evidence: `tests/sale-order-pos.test.ts`. |
| `_compute_amount_unpaid` | `62-72` | `computeAmountUnpaid` | **Ported** over the sale super value: a refund line is subtracted with the opposite sign and the result is clamped at zero. The super amount is an input. Evidence: `tests/sale-order-pos.test.ts`, Odoo `test_order_does_not_remain_in_list`, `test_amount_unpaid_with_refund_pos_order`. |
| `_compute_amount_to_invoice` | `74-85` | `computeAmountToInvoice` | **Ported** over the sale super value: subtotal-included POS lines are subtracted, except already invoiced down payment lines. The posted-invoice flag is resolved by the caller. Evidence: `tests/sale-order-pos.test.ts`, Odoo `test_downpayment_amount_to_invoice`. |
| `_compute_amount_invoiced` | `87-99` | `computeAmountInvoiced` | **Ported** over the sale super value: an `invoiced` order is skipped; down payment lines and their refunds with a paid/done/invoiced order add `price_subtotal_incl * qty`. The refund relation is resolved by the caller. Evidence: `tests/sale-order-pos.test.ts`, Odoo `test_downpayment_refund`. |
| `_prepare_down_payment_line_values_from_base_line` | `101-118` | `prepareDownPaymentLineValues` | **Partially ported**: the product id, the name template and the POS line ids when the base-line record is a POS line. Gaps: the record guard and the super values are the caller's, `format_date` is an input, and `Command.set` is the caller's. Evidence: `tests/sale-order-pos.test.ts`. |

### `sale.order.line` (`models/sale_order.py:121-253`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `pos_order_line_ids` field | `124-125` | none | **Out of scope**: storage. |
| `_load_pos_data_domain` | `127-129` | `saleOrderLinePosLoadDomain` | **Ported**. Evidence: `tests/pos-load.test.ts`. |
| `_load_pos_data_dependencies` | `131-133` | `saleOrderLinePosLoadDependencies` | **Ported**: `['sale.order']`. Evidence: `tests/pos-load.test.ts`. |
| `_load_pos_data_fields` | `135-140` | `saleOrderLinePosLoadFields` | **Ported**: the 18 field names. Evidence: `tests/pos-load.test.ts`. |
| `_compute_qty_invoiced` | `142-144` | `prepareQtyInvoiced` | **Ported** through its whole body `_prepare_qty_invoiced` (below); the super map is an input. |
| `_prepare_qty_invoiced` | `146-164` | `prepareQtyInvoiced` | **Ported**: the down payment override, the signed invoice quantity, and the conversion of POS and refund lines from the product UoM back to the sale line UoM, ignoring cancel/draft orders. The base map and the invoice line list are inputs. Evidence: `tests/sale-order-line.test.ts`. |
| `_get_sale_order_fields` | `166-167` | `getSaleOrderFields` | **Ported**: the 11 field names in Odoo order. Evidence: `tests/sale-order-line.test.ts`. |
| `read_converted` | `169-201` | `readConvertedSaleLines` | **Ported**: product lines are converted to the product UoM (quantities `s2p`, price with `_compute_price`) unless the UoMs match, and `line_note` lines append to the previous `customer_note` with `--`. Gaps: the `read` itself and `_get_read_converted_extra_items` (returning `{}` in this module) are the caller's. Evidence: `tests/sale-order-line.test.ts`, Odoo `test_settle_order_with_different_uom`. |
| `_convert_qty` | `206-218` | `convertSaleLineQty` | **Ported** through `@odoo/addon-uom` `computeQuantity` with `round: false`. Evidence: `tests/sale-order-line.test.ts`. |
| `unlink` | `220-223` | `planSaleLineUnlink` | **Ported** as the decision: down payment lines with POS lines are protected; the unlink is the caller's. Evidence: `tests/sale-order-pos.test.ts`. |
| `_compute_untaxed_amount_invoiced` | `225-229` | `computeUntaxedAmountInvoiced` | **Ported** over the sale super value. Evidence: `tests/sale-order-pos.test.ts`, Odoo `test_untaxed_invoiced_amount`. |
| `_get_downpayment_line_price_unit` | `231-234` | `computeDownpaymentPriceUnit` | **Ported** over the sale super value. Evidence: `tests/sale-order-pos.test.ts`. |
| `_compute_name` | `236-244` | `planCancelledDownpaymentNames` | **Partially ported**: the `(Cancelled)` rename plan of refunded down payment sale lines. Gaps: the super name compute and the writes are the caller's. Evidence: `tests/sale-order-pos.test.ts`. |
| `_prepare_invoice_line` | `246-253` | `prepareInvoiceLineAccountId` | **Partially ported**: the down payment account selection from the first down payment invoice line. Gaps: the super values and the invoice relations are the caller's. Evidence: `tests/sale-order-pos.test.ts`. |

### `pos.order` (`models/pos_order.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `currency_rate`, `crm_team_id`, `sale_order_count` fields | `10-13` | none | **Out of scope**: storage and groups. |
| `_count_sale_order` | `15-17` | `countLinkedSaleOrders` | **Ported**: `mapped('sale_order_origin_id')` deduplicates. Evidence: `tests/pos-order.test.ts`. |
| `_complete_values_from_session` | `19-23` | `resolveCrmTeamId` | **Ported** for the fallback decision. Evidence: `tests/pos-order.test.ts`. |
| `_compute_currency_rate` | `25-29` | `computeCurrencyRate` | **Ported** through `@odoo/pkg-currency`: `_get_conversion_rate` is the unrounded conversion of 1 (`1 / (from.rate / to.rate)`), with the rate rows, root company and day as inputs. Evidence: `tests/pos-order.test.ts`. |
| `_prepare_invoice_vals` | `31-62` | `prepareInvoiceVals` | **Ported**: team, shipping address choice, payment term with the early-discount guard, invoice partner, unique references truncated to 2000, and the origin loop (sale orders, else POS reference, else order name). Gaps: the super dictionary and `address_get` are inputs. Evidence: `tests/pos-order.test.ts`, Odoo `test_payment_terms_with_early_discount`, `test_different_shipping_address`. |
| `action_pos_order_paid` | `64-70` | `saleOrdersToConfirmOnPaid` | **Ported** for the selection: only an `online` payment method confirms draft/sent linked sale orders. The confirmation calls are the caller's. Evidence: `tests/pos-order.test.ts`. |
| `sync_from_ui` | `72-119` | `collectUsedPosLineIds`, `splitDownpaymentLines`, `computeRefundedDownpaymentPriceUnit`, `planDownpaymentRefundWrites`, `groupDownpaymentLines`, `selectSaleOrdersToConfirm` | **Partially ported**: the used-line union, the down payment/refund split, the refund price rewrite, the ordered grouping and the confirmation selection. Gaps: the super sync, the tax details of the down payment base lines, `_create_down_payment_section_line_if_needed`, `_create_down_payment_lines_from_base_lines`, every write and the confirm calls are the caller's. Evidence: `tests/pos-order-sync.test.ts`, `tests/pos-order.test.ts`, Odoo `test_downpayment_refund`. |
| `action_view_sale_order` | `121-130` | `actionViewSaleOrder` | **Ported**: the window action and its domain. Evidence: `tests/pos-order.test.ts`. |
| `_prepare_account_move_line_data` | `132-163` | `prepareAccountMoveLineData` | **Partially ported**: aggregated lines are untouched; a sale order line renames the move line, appends ` of <n>%` for a down payment percentage and plans the analytic assignment; a down payment product line is flagged. Gaps: `ast.literal_eval` of `down_payment_details` is the caller's (details are accepted parsed), and `_set_analytic_distribution` is the caller's. Evidence: `tests/pos-order-lines.test.ts`. |
| `write` | `165-169` | `resolveCrmTeamId` | **Ported** for the team fallback decision; the write is the caller's. Evidence: `tests/pos-order.test.ts`. |

### `pos.order.line` (`models/pos_order_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields | `8-22` | none | **Out of scope**: storage and related fields. |
| `_compute_has_default_product` | `24-27` | `computeHasDefaultProduct` | **Ported**. Evidence: `tests/pos-order-lines.test.ts`. |
| `_compute_qty_delivered` | `29-35` | `computeQtyDelivered` | **Ported**: paid/done deliver the quantity, everything else zero. Evidence: `tests/pos-order-lines.test.ts`. |
| `_load_pos_data_fields` | `37-47` | `posOrderLineSaleLoadFields` | **Ported**: five fields appended to the base list. Evidence: `tests/pos-order-lines.test.ts`. |
| `_prepare_refund_data` | `49-55` | `prepareRefundData` | **Ported**: the sale order line id is cleared, other values kept. Evidence: `tests/pos-order-lines.test.ts`. |

### `pos.session` (`models/pos_session.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `crm_team_id` related field | `10` | none | **Out of scope**: storage. |
| `_load_pos_data_models` | `12-17` | `posSessionLoadModels` | **Ported**: sale orders and their lines are appended. Evidence: `tests/pos-load.test.ts`. |

### `pos.config` (`models/pos_config.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_default_down_payment_product` | `10-11` | `DOWN_PAYMENT_PRODUCT_XMLID` | **Gap**: `env.ref` is the caller's; the xmlid is exported. |
| `_get_default_sol_product` | `13-14` | `DEFAULT_SOL_PRODUCT_XMLID` | **Gap**: `env.ref` is the caller's; the xmlid is exported. |
| `crm_team_id`, `down_payment_product_id`, `default_product_id` fields | `16-32` | none | **Out of scope**: storage, defaults and help text. |
| `_get_special_products` | `34-38` | `collectSpecialProductIds` | **Ported**: the union of every config's two products. Evidence: `tests/pos-config.test.ts`. |
| `_init_column_default_products` | `40-96` | `planDefaultProducts` | **Partially ported**: the missing-product decision and the exact creation values are ported. Gaps: product creation, the xmlid update and the category/UoM lookups are the caller's. Evidence: `tests/pos-config.test.ts`. |

### `account.move` (`models/account_move.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `reflect_cancelled_sol` | `7-16` | `reflectCancelledSaleLineName`, `planReflectCancelledSaleLineNames` | **Ported** as a write plan guarded by the POS user group; the group check is an input. Evidence: `tests/account-move.test.ts`. |
| `button_cancel`, `action_post` | `18-26` | the plan above | **Out of scope**: the super calls and the plan application are the caller's. |
| `_is_downpayment` | `28-34` | `isDownpaymentMove` | **Partially ported**: the sale-line-ids branch and the every-line `down_payment` token check. Gap: `_get_rounded_base_and_tax_lines` and the sale super result are the caller's. Evidence: `tests/account-move.test.ts`. |

### `account.move.line` (`models/account_move_line.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_downpayment_lines` | `8-52` | `getDownpaymentLines` | **Partially ported**: the access guard, both matching branches (sale line ids, or the move's POS lines through their sale orders), the credit/debit and tax-id equality, the multiple-match pairing by sorted id, and the union with the super result. Gaps: the records and their relations are resolved by the caller in `DownpaymentWorld`; `_is_downpayment` is an input per move. Evidence: `tests/account-move.test.ts`, Odoo `test_downpayment_invoice_link`. |

### Other models

| Odoo 20 model and method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `crm.team.pos_config_ids` | `crm_team.py:4-7` | none | **Out of scope**: storage. |
| `product.template._load_pos_data_fields` | `product_template.py:7-11` | `productTemplatePosLoadFields` | **Ported**. Evidence: `tests/pos-load.test.ts`. |
| `res.config.settings` related fields | `res_config_settings.py:6-17` | none | **Out of scope**: storage and views. |
| `res.partner._load_pos_data_fields` | `res_partner.py:7-10` | `partnerPosLoadFields` | **Ported**. Evidence: `tests/pos-load.test.ts`. |

### `sale.report` (`report/sale_report.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_done_states` | `12-16` | `getDoneStates` | **Ported**: `paid`, `invoiced` and `done` are appended to the base states. Evidence: `tests/sale-report.test.ts`. |
| `state` selection, `order_reference` reference | `18-27` | none | **Out of scope**: storage. |
| `_table_sql` | `28-37` | `computePosReportRow` | **Partially ported**: the POS row values are ported. Gaps: the SQL query, the subselect and the UNION with the super table are the caller's. |
| `_pos_order_line_domain` | `39-40` | `posOrderLineDomain` | **Ported**. Evidence: `tests/sale-report.test.ts`. |
| `_select_pos_dict` | `42-82` | `computePosReportRow`, `caseValueOrOne` | **Partially ported**: every aggregate and CASE expression of one grouped row (SUM, AVG, COUNT, sign/abs price formulas, rate, weight/volume, discount amount). Gaps: the SQL expression objects and the group construction are the caller's. Evidence: `tests/sale-report.test.ts`, Odoo `test_weight_and_volume`, `test_refund_line_report_prices_sign`. |
| `_groupby_pos_list` | `84-102` | `posReportGroupByColumns` | **Ported** as the column list; the SQL table expressions are the caller's. Evidence: `tests/sale-report.test.ts`. |
| `_get_order_reference` | `104-109` | `resolveOrderReference` | **Partially ported**: the negative-id decision. Gap: browsing the POS line is the caller's; its order id is an input. Evidence: `tests/sale-report.test.ts`. |

### `receipt/pos_order_receipt.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_order_receipt_generate_line_data` | `9-16` | `generateReceiptLineData` | **Ported**: each line data gets its origin sale order name (Odoo `False` is null). The rendering is the caller's. Evidence: `tests/receipt.test.ts`. |

### POS frontend pure helpers (`static/src/app/`)

The OWL components, templates and styles are out of scope. Their pure model
functions are ported where they carry pos_sale behavior:

| Odoo 20 function | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_getIgnoredProductIdsTotalDiscount` | `models/pos_order.js` | `ignoredProductIdsForTotalDiscount` | **Ported**. Evidence: `tests/downpayment.test.ts`. |
| `orderDisplayProductName` | `models/pos_order_line.js` | `resolveOrderDisplayProductName` | **Ported** for the pos_sale branch; null means the super getter. Evidence: `tests/downpayment.test.ts`. |
| `saleDetails` | `models/pos_order_line.js` | `parseDownPaymentDetails`, `computeSaleDetails` | **Ported**: the JSON parse fallback, the array-only map and the formatted total (the formatter is the caller's). Evidence: `tests/downpayment.test.ts`. |
| `setUnitPrice` | `models/pos_order_line.js` | `computePosLineUnitPrice` | **Ported** for the sale order line branch (the full price, unrounded); the super price is an input. Evidence: `tests/downpayment.test.ts`. |
| `getBaseLine` | `models/pos_order_line.js` | none | **Gap**: the sign-flipped quantity depends on `accountTaxHelpers.reverse_quantity_base_line_extra_tax_data`, which `pkg-tax` does not export. |
| `getConvertedQuantityFromSaleOrderline` | `services/pos_store.js` | `getConvertedQuantityFromSaleOrderLine` | **Ported**: `product_uom_qty - qty_invoiced`. Evidence: `tests/downpayment.test.ts`. |
| `isSaleOrderLineNote` | `services/pos_store.js` | `isSaleOrderLineNote` | **Ported**. Evidence: `tests/downpayment.test.ts`. |
| `prepareSoBaseLineForTaxesComputationExtraValues` | `services/pos_store.js` | `prepareSaleLineExtraValuesForTaxes` | **Partially ported**: the quantity -1 for down payments, the extra values and the reversed extra tax data (the reverse function is a caller seam). Evidence: `tests/downpayment.test.ts`. |
| `getSaleOrderBaseLines`, `getDownPaymentBaseAmount` | `services/pos_store.js` | none | **Gap**: `dispatch_taxes_into_new_base_lines`, `can_be_discounted` and `aggregate_base_lines_aggregated_values` are not exported by `pkg-tax`. |
| `downPaymentSO`, `addDownPaymentProductOrderlineToOrder` | `services/pos_store.js` | `computeDownPaymentAmount`, `buildDownPaymentDetails` | **Partially ported**: the pure amount and detail decisions. Gaps: the dialogs, RPC, records and base-line preparation are the caller's. Evidence: `tests/downpayment.test.ts`. |
| `updateSOLines`, `splitSOLine` | `services/pos_store.js` | none | **Out of scope**: frontend record creation and UoM grouping. |
| `_getSaleOrder`, `settleSO`, `onClickSaleOrder`, `_processSaleOrder` | `services/pos_store.js` | none | **Out of scope**: RPC, dialogs and record mutations. The pure decisions they call are listed above. |
| `databaseTable` conditions | `models/data_service_options.js` | `keepPosSaleOrder`, `keepPosSaleOrderLine`, `posLineRecordIds` | **Ported**. Evidence: `tests/pos-load.test.ts`. |
| `afterOrderValidation` | `utils/order_payment_validation.js` | none | **Out of scope**: the read RPC. |
| `generateLineData` | `utils/printer/generate_printer_data.js` | `generateReceiptLineData` | **Ported** (the same data as the Python receipt). Evidence: `tests/receipt.test.ts`. |
| `control_buttons.js`, `orderline.xml`, `orderline.scss`, popups CSS | `static/src/` | none | **Out of scope**: OWL UI. |

## Seams

- **`addon-uom`** (`packages/addon-uom`): `_convert_qty` and the quantity
  conversions of `read_converted` are `computeQuantity` with
  `round: false`; the price unit is `computePrice`. UoM records are passed as
  `UnitOfMeasure` values.
- **`pkg-currency`** (`packages/pkg-currency`): the POS order currency rate is
  `convertUnrounded(1, ...)`, which is Odoo's `1 / (from.rate / to.rate)`.
- **`pkg-tax`** (`packages/pkg-tax`): the tax side of the down payment base
  lines (`reverse_quantity_base_line_extra_tax_data`,
  `dispatch_taxes_into_new_base_lines`, `aggregate_base_lines_aggregated_values`)
  is not exported, so those adapters are gaps and the already-prepared base
  lines are caller inputs.
- **`addon-point-of-sale`**: not in this branch. The generic POS super values
  (`_compute_amount_unpaid`, `_prepare_qty_invoiced`, `_prepare_invoice_vals`,
  `_get_downpayment_lines`, report columns) are inputs of the ported functions.

## Intentional differences

- Odoo's empty many2one `False` is `null`, and a recordset id is a plain
  `number | string`. Odoo `mapped`/`|` deduplication is a `Set` on ids.
- The functions return plans (values to write, ids to confirm, groups) instead
  of writing. The caller applies them in Odoo's order.
- Labels are English: the translated down payment and action names are fixed
  English strings. `format_date` and `formatCurrency` are caller functions.
- `down_payment_details` is accepted already parsed: Odoo's
  `ast.literal_eval` is not ported.
- The report row computes one grouped row's values; the SQL query, the group by
  and the union with the sale table are the caller's.
- `pos.order,` references and domain leaves keep Odoo's tuple/string shape.

## Verified versus unknown

**Verified** by `packages/addon-pos-sale/tests/` (159 tests, 216 expects across
11 files): sale order unpaid/to-invoice/invoiced/untaxed amounts and down
payment price unit, POS order counting and window actions, down payment line
values and cancellation names, POS line unlink protection and invoice line
account selection; sale line UoM conversion, `read_converted` and invoiced
quantities; POS order currency rate, CRM team fallback, sale order counting,
invoice values and paid/confirmation selections; POS line delivered quantity,
default product, refund data and load fields; move line renaming, down payment
percentage and analytic assignment plans; sync used lines, down payment split,
refund price and grouping; default product planning and special products;
load domains, fields, models and read assembly; report done states, domain,
row aggregates, order reference and group by; receipt line data; the frontend
down payment helpers; and down payment invoice line matching with
`account.move`.

**Unknown**: the ORM compute/store/depends wiring and recompute triggers, the
actual records, views, data and translations, the POS generic super behavior
(no `addon-point-of-sale` in this branch), the tax helper internals behind the
down payment base lines, the `ast.literal_eval` parsing, the SQL of the sales
report, and the values in an installed database. No differential run against a
live Odoo is included.

Evidence: `odoo-old/addons/pos_sale/models/`,
`odoo-old/addons/pos_sale/report/sale_report.py`,
`odoo-old/addons/pos_sale/receipt/pos_order_receipt.py`,
`odoo-old/addons/pos_sale/static/src/app/`,
`odoo-old/addons/pos_sale/tests/` and the tests under
`packages/addon-pos-sale/tests/`.
