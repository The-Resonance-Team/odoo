# Sale stock bridges

## Scope

Odoo 20 `sale_stock` links `sale.order` and `sale.order.line` to the stock
moves, pickings, procurement and returns of `stock`, and extends
`account.move`, `account.move.line`, `product.template`, `res.company`,
`res.config.settings`, `res.users`, `return.reason` and `stock.reference`.

The rewrite's pure behavior lives in `packages/addon-sale-stock` with `lib/`
private. It has one entry point, the root `index.ts`; the tests import it.
The package declares and imports `@odoo/addon-product` (product UoM access),
`@odoo/addon-sale` (the sale invoice status type), `@odoo/addon-stock` (move
quantity conversion), `@odoo/addon-stock-account` (the COGS move compute) and
`@odoo/addon-uom` (rounding comparisons).

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-sale-stock` sits in tier 5, above `addon-sale` and
`addon-stock-account` (tier 4) and `addon-stock` (tier 3).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/sale_stock/` unless stated otherwise). Line numbers
are that checkout's.

`stock_rule.py` is named by the ticket but does not exist at the pin: the
`StockRule` extension lives in `stock.py:258-265` and is recorded there.

"Ported" means the pure body is in `addon-sale-stock` and unit-tested; it does
not mean the ORM wiring, views, data or DML around it are ported. "Storage
only" means the field has no behavior of its own.

## Method mapping

### `sale.order` (`models/sale_order.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `picking_policy`, `picking_ids`, `stock_reference_ids`, `expected_date`, `json_popover`, `show_json_popover` | `19-46` | none | **Out of scope**: stored fields and their defaults; the popover JSON feeds the web client. |
| `warehouse_id` | `23-28` | `computeWarehouseId` | **Ported** for the compute; **out of scope** for the column initialization. |
| `delivery_count` | `31` | none | **Out of scope**: `len(picking_ids)`, a trivial field count. |
| `late_availability` | `32-37` | `computeLateAvailability`, `searchLateAvailability` | **Ported**: compute and search decision. |
| `effective_date` | `39` | `computeEffectiveDate` | **Ported**: the earliest done customer delivery date. |
| `_init_column_warehouse_id` | `48-68` | none | **Out of scope**: a SQL column initialization. |
| `_compute_effective_date` | `70-75` | `computeEffectiveDate` in `lib/sale-order.ts` | **Ported**: done pickings whose destination is a customer, earliest `date_done` or null. Evidence: `tests/sale-order.test.ts`. |
| `_compute_delivery_status` | `77-96` | `computeDeliveryStatus` in `lib/sale-order.ts` | **Ported**: false without picking or when everything finished undelivered, full, partial, started, pending. Odoo cases: `test_delivery_status` (`tests/test_sale_stock.py:2031-2068`), `test_multistep_cancel_delivery_status` (`:2864-2887`). Evidence: `tests/sale-order.test.ts`, 7 tests. |
| `_compute_expected_date` | `98-100` | none | **Out of scope**: only calls super(); the policy selection is ported in `_select_expected_date`. |
| `_compute_late_availability` | `102-107` | `computeLateAvailability` | **Ported**: any picking in the late availability state. Evidence: `tests/sale-order.test.ts`. |
| `_compute_delivery_date` | `109-112` | `computeDeliveryDate` | **Ported**: the effective date replaces the sale date when set. Evidence: `tests/sale-order-decisions.test.ts`. |
| `_search_late_availability` | `114-121` | `searchLateAvailability` | **Ported** for the decision and domain: only a boolean with `=`/`!=` (null is NotImplemented), then `[('picking_ids', 'in', ids)]` over pickings with a sale. Odoo's sub-search is the caller's. Evidence: `tests/sale-order.test.ts`. |
| `_select_expected_date` | `123-126` | `selectExpectedDate` | **Ported**: direct keeps super's minimum, any other policy takes the maximum. Evidence: `tests/sale-order-decisions.test.ts`. |
| `_check_warehouse` | `129-150` | `checkWarehouse` in `lib/sale-order-warehouse.ts` | **Ported** for the decisions: confirmed orders without warehouse, consu lines only, route company of another company, required warehouse error and redirect warning, final other-company warehouse check. The UserError and the redirect warning itself are the caller's. Odoo case: `test_warehouse_redirect_warnings` (`tests/test_sale_stock.py:2121-2158`). Evidence: `tests/sale-order-decisions.test.ts`, 4 tests. |
| `write` | `152-188` | none | **Out of scope**: ORM writes, activity documents and the decrease logging. |
| `_compute_json_popover` | `190-202` | none | **Out of scope**: the popover widget payload. |
| `_action_confirm`, `_action_cancel` | `204-208`, `244-259` | none | **Out of scope**: ORM writes, picking cancellation and activity logging. |
| `_compute_picking_ids` | `210-213` | none | **Out of scope**: trivial length. |
| `_compute_warehouse_id` | `215-225` | `computeWarehouseId` | **Ported**: only a draft/sent order or a new record takes a warehouse, the model default first then the user default; otherwise the value is untouched. Evidence: `tests/sale-order-decisions.test.ts`, 3 tests. |
| `_onchange_partner_shipping_id` | `227-239` | `computePartnerShippingWarning` | **Ported** for the selection: open pickings whose partner differs. The translated warning is the caller's. Evidence: `tests/sale-order-decisions.test.ts`. |
| `action_view_delivery`, `_get_action_view_picking` | `241-242`, `283-310` | none | **Out of scope**: window actions and views. |
| `_update_delivery_partner_company` | `261-269` | `shouldClearDeliveryPartnerCompany` | **Ported**: a delivery partner bound to another company than the warehouse must lose its company. The write is the caller's. Evidence: `tests/sale-order-decisions.test.ts`. |
| `_is_portal_return_allowed` | `271-281` | `isPortalReturnAllowed` | **Ported**: company flag, confirmed state, effective date and validity window. Odoo case: the portal return flow (`tests/test_return_order.py`). Evidence: `tests/sale-order-decisions.test.ts`, 2 tests. |
| `_prepare_invoice` | `312-315` | `computeInvoiceDeliveryDate` | **Ported** for the value: the invoice delivery date is the effective date. Odoo's `context_timestamp` conversion is the caller's. Odoo cases: `test_invoice_delivery_date` (`tests/test_sale_order_dates.py:159-224`), `test_so_invoice_delivery_date` (`:225-262`). Evidence: `tests/sale-order-decisions.test.ts`. |
| `_log_decrease_ordered_quantity` | `317-334` | none | **Out of scope**: qweb rendering and activity posting. |
| `_get_action_add_from_catalog_extra_context`, `_get_product_catalog_product_data` | `336-347` | none | **Out of scope**: product catalog UI data. |
| `_add_reference`, `_remove_reference` | `349-356` | none | **Out of scope**: ORM command writes. |

### `sale.order.line` (`models/sale_order_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `qty_delivered_method`, `route_ids`, `move_ids`, `forecast_expected_date`, `free_qty_today`, `warehouse_id`, `qty_to_deliver`, `is_mto`, `display_qty_widget`, `customer_lead` | `15-25` | none | **Out of scope**: stored fields and their computes (ported below where pure). |
| `_compute_warehouse_id` | `27-47` | `computeLineWarehouseId` | **Ported**: order warehouse by default; with routes, the first rule in route/sequence order, preferring rules from the order warehouse or no warehouse. The rule search and domain are the caller's. Odoo case: `test_sale_line_route_overrides_product_routes` (`tests/test_sale_stock.py:2549`). Evidence: `tests/sale-order-line.test.ts`, 4 tests. |
| `_compute_qty_to_deliver` | `49-59` | `computeQtyToDeliver` | **Ported**: remaining quantity and widget visibility. Evidence: `tests/sale-order-line.test.ts`, 4 tests. |
| `_read_qties` | `61-71` | none | **Out of scope**: a sudo ORM read of product quantities. |
| `_compute_qty_at_date`, confirmed branch | `88-112` | `computeSaleLineForecast` in `lib/sale-order-line-forecast.ts` | **Ported**: non-done non-cancelled moves of the line product, latest forecast expected date, available quantity converted move UoM to line UoM, free quantity converted from the product UoM only when the UoMs differ. Odoo case: `test_sale_order_line_quantity_forecast_widget_display` (`tests/test_sale_stock.py:2405`). Evidence: `tests/sale-order-line.test.ts`, 3 tests. |
| `_compute_qty_at_date`, draft/sent branch | `114-143` | none | **Unknown**: the branch reads product quantities through `_read_qties` and groups lines by warehouse and schedule date; the remaining reset (`:145-150`) is field assignment only. |
| `_compute_is_mto` | `152-176` | `computeIsMto` | **Ported**: line routes, else product plus category routes, contain the warehouse MTO route. Finding the global MTO route is the caller's. Evidence: `tests/sale-order-line.test.ts`, 3 tests. |
| `_get_consu_qty_delivered_method` | `178-179` | `CONSU_QTY_DELIVERED_METHOD` | **Ported**: the constant `stock_move`, used by `computeQtyDelivered` and `computeDeliveryStatus`. Evidence: `tests/sale-order-line.test.ts` and `tests/sale-order.test.ts`. |
| `_compute_qty_delivered` | `182-183` | none | **Out of scope**: only calls super(); the arithmetic is `_prepare_qty_delivered`. |
| `_prepare_qty_delivered` | `185-210` | `computeQtyDelivered` | **Ported**: done outgoing moves add their quantity in the line UoM (HALF-UP), done incoming moves subtract it, the unlinked non-return incoming skip is reproduced; the sudo only changes access. Odoo cases: `test_13_delivered_qty` (`tests/test_sale_stock.py:741-837`), `test_18_deliver_more_and_multi_uom` (`:1120`). Evidence: `tests/sale-order-line.test.ts`, 4 tests. |
| `_compute_invoice_status` | `212-238` | `computeSaleLineInvoiceStatus` | **Ported**: a settled (all done/cancel, one done) delivery-policy consu/product line with a non-zero delivered quantity becomes invoiced. Odoo case: `test_03_sale_stock_delivery_partial` (`tests/test_sale_stock.py:243-289`). Evidence: `tests/sale-order-line.test.ts`, 3 tests. |
| `create` | `240-245` | none | **Out of scope**: ORM create and the procurement launch. |
| `write` | `247-257` | none | **Out of scope**: ORM write and the procurement launch. |
| `_compute_product_updatable` | `259-263` | `computeProductUpdatable` | **Ported**: a non-cancelled move freezes the product. Evidence: `tests/sale-order-line.test.ts`. |
| `_inverse_customer_lead` | `265-269` | `computeCustomerLeadDeadline` | **Ported**: order date plus lead days; the state and commitment guards and the write are the caller's. Evidence `tests/sale-order-line-moves.test.ts`. |
| `_prepare_procurement_values` | `271-299` | `computeProcurementDates` | **Ported** for the deadline and planned date: commitment date first, then the order expected date for a "one" policy or the line expected date, minus the security lead. The other keys are record fields copied by the caller. Evidence: `tests/sale-order-line-moves.test.ts`, 4 tests. |
| `_get_location_final` | `301-304` | none | **Out of scope**: an ORM field read. |
| `_get_qty_procurement` | `306-316` | `computeQtyProcurement` | **Ported**: done moves use the moved quantity, others the demand, converted HALF-UP to the line UoM; outgoing add, incoming subtract. Evidence: `tests/sale-order-line-moves.test.ts`, 2 tests. |
| `_get_outgoing_incoming_moves` | `318-362` | `classifyOutgoingIncomingMoves` in `lib/sale-order-line-moves.ts` | **Ported** for the classification: inventory destinations and other products ignored, triggering rule per warehouse chain in non-strict mode, cancelled and post-accrual moves ignored, dropship return, returned move refund, refund incoming branch and intercompany transit. The move gather, rollups and dropship helpers are the caller's. Odoo cases: `test_11_return_with_refund` (`tests/test_sale_stock.py:654-684`), `test_return_with_mto_and_multisteps` (`:1277`). Evidence: `tests/sale-order-line-moves.test.ts`, 9 tests. |
| `_prepare_reference_vals`, `_create_procurements` | `364-377` | none | **Out of scope**: ORM creates and procurement values. |
| `_action_launch_stock_rule` | `379-418` | none | **Out of scope**: the procurement run and picking confirmation. |
| `_update_line_quantity` | `420-427` | `isLineQuantityBelowDelivered` | **Ported**: consu lines cannot go below the maximum delivered quantity. The UserError is the caller's. Evidence: `tests/sale-order-line-moves.test.ts`. |
| `_get_product_catalog_lines_data` | `429-440` | none | **Out of scope**: product catalog UI data. |
| `_is_returnable` | `442-450` | `isReturnable` | **Ported**: consumable product line, valued moves, no combo item. Odoo case: `test_return_data_returnable_line_structure` (`tests/test_return_order.py:65-79`). Evidence: `tests/sale-order-line-moves.test.ts`. |
| `has_valued_move_ids` | `452-453` | `hasValuedMoveIds` | **Ported**: any move past draft or cancel. Evidence: `tests/sale-order-line-moves.test.ts`. |
| `_get_accrual_domain` | `455-468` | none | **Out of scope**: an ORM search domain built with `Domain`. |

### `stock.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `stock.route.sale_selectable` | `10-12` | none | **Out of scope**: a stored field. |
| `stock.move.sale_line_id` | `17-18` | none | **Out of scope**: a stored relation. |
| `_compute_cogs_aml_ids` | `20-37` | none | **Unknown**: it searches COGS account move lines and groups them per sale line and per move; the aml identity and the many2many assignment are ORM, and no pure decision is isolated. |
| `_compute_origin_company_id` | `39-45` | `computeOriginCompanyId` in `lib/stock-move.ts` | **Ported**: a sale line from another company becomes the origin company. Evidence: `tests/stock-move.test.ts`. |
| `_compute_order_partner_id` | `46-50` | `computeOrderPartnerId` | **Ported**: a sale line from another company brings its company partner as order partner. Evidence: `tests/stock-move.test.ts`. |
| `_compute_sql_order_partner_id` | `52-74` | none | **Out of scope**: SQL joins. |
| `_compute_packaging_uom_id` | `76-82` | `computePackagingUomId` | **Ported**: the sale line UoM. Evidence: `tests/stock-move.test.ts`. |
| `_compute_description_picking` | `83-91` | `computeDescriptionPicking` | **Ported**: prefix the multiline sale description, dropping the product display-name placeholder first. Odoo cases: `test_move_description` (`tests/test_sale_stock.py:2272-2306`), `test_move_description_uses_custom_attribute_values` (`:2307`). Evidence: `tests/stock-move.test.ts`, 3 tests. |
| `_action_synch_order` | `93-147` | `prepareSaleLineFromMove` in `lib/sale-line-from-move.ts` | **Ported** for the line values: skip without order, with an existing product line (linked instead), unpicked or no delivery/return; signed quantity; existing-line price for delivery policy, zero for order policy; new-line sequence. The create is the caller's. Odoo case: `test_validate_picking_creates_sale_line_for_so_with_no_sol` (`tests/test_sale_stock.py:2835`). Evidence: `tests/stock-move.test.ts`, 6 tests. |
| `_prepare_merge_moves_distinct_fields` | `148-151` | `computeMergeMovesDistinctFields` | **Ported**: `sale_line_id` is appended. Evidence: `tests/stock-move.test.ts`. |
| `_get_moves_by_invoice` | `153-160` | none | **Out of scope**: recordset grouping by posted invoice for the COGS lines. |
| `_get_origin_company_domains` | `162-174` | none | **Out of scope**: a search domain with a custom SQL term. |
| `_get_source_document` | `176-179` | none | **Out of scope**: an ORM access-checked read. |
| `_get_sale_order_lines` | `180-183` | none | **Out of scope**: ORM rollup of origin and destination moves. |
| `_assign_picking_post_process` | `185-195` | none | **Out of scope**: a message post. |
| `write` | `197-203` | `shouldClearSaleLineOnProductChange` | **Ported** for the decision: a product change after draft clears the sale line. The write is the caller's. Evidence: `tests/stock-move.test.ts`. |
| `_prepare_procurement_values` | `205-212` | `selectMoveProcurementSaleValues` | **Ported**: the sale line and a non-empty analytic distribution are carried to the procurement. Evidence: `tests/stock-move.test.ts`. |
| `_reassign_sale_lines` | `214-233` | `planSaleLineReassignment` | **Ported** for the plan: only a single current order different from the target; each move takes the first line of its product or is cleared; all cleared without a target. The `_read_group` is the caller's. Odoo case: `test_update_picking_sale_order` (`tests/test_sale_stock.py:2478`). Evidence: `tests/stock-move.test.ts`, 3 tests. |
| `_prepare_return_data` | `235-249` | `computeReturnData` | **Ported**: remaining delivered quantity and joined lot names. Odoo cases: `test_partial_return_remaining_delivered_qty` (`tests/test_return_order.py:97-101`), `test_multiple_pickings_are_returnable_separately` (`:109`). Evidence: `tests/stock-move-return.test.ts`. |
| `stock.move.line._should_show_lot_in_invoice` | `251-256` | `shouldShowLotInInvoice` in `lib/stock-picking.ts` | **Ported**: a customer location on either side or the intercompany location. Odoo case: `test_intercompany_show_lot_on_invoice` (`tests/test_sale_stock_multicompany.py:150-181`). Evidence: `tests/stock-picking.test.ts`. |
| `stock.rule._get_custom_move_fields` | `258-265` | `computeCustomMoveFields` | **Ported**: the sale fields are appended. Evidence: `tests/stock-picking.test.ts`. |
| `stock.picking.allow_spontaneous_returns`, `sale_id`, `return_reason_id` | `270-274` | none | **Out of scope**: related/stored fields. |
| `_compute_sale_id` | `276-282` | `computeSaleId` | **Ported**: the first sale order of the moves' sale lines, or none. Evidence: `tests/stock-picking.test.ts`. |
| `_compute_move_type` | `284-292` | `computePickingMoveType` | **Ported**: any direct sale policy makes it direct, else all at once; no sale keeps the super value. Odoo case: `test_so_delivery_ignores_shipping_policy_from_picking_type` (`tests/test_sale_stock.py:2070-2080`). Evidence: `tests/stock-picking.test.ts`. |
| `_set_sale_id` | `294-308` | none | **Out of scope**: reference create/link/unlink and the move reassignment (whose plan is ported separately). |
| `_action_done` | `310-355` | `prepareSaleLineFromMove` | **Ported** for the line values: the same block as `_action_synch_order` with the product display name and the reference-based order, but an existing product line does not skip the creation - its price is reused. The create is the caller's. Evidence: `tests/stock-move.test.ts`. |
| `_create_return` | `357-367` | `parseReturnReasonId` | **Ported** for the context reason: only a digit string naming an existing reason is kept. The return picking creation is the caller's. Evidence: `tests/stock-picking.test.ts`. |
| `_log_less_quantities_than_expected` | `369-405` | none | **Out of scope**: activity posting and qweb rendering. |
| `_prepare_return_move_default_values` | `407-411` | `prepareReturnMoveDefaultValues` | **Ported**: the sale line of the returned move is carried. Evidence: `tests/stock-picking.test.ts`. |
| `_prepare_return_picking_default_values` | `413-418` | `prepareReturnPickingDefaultValues` | **Ported**: the sale of the picking is carried. Evidence: `tests/stock-picking.test.ts`. |
| `stock.lot.sale_order_ids`, `sale_order_count` | `422-425` | none | **Unknown**: computed from done customer move lines with an access check; the search, the user access and the command set are ORM. |
| `_compute_sale_order_ids` | `427-442` | none | **Unknown**: as above, no pure decision is isolated. |
| `action_view_so` | `444-449` | none | **Out of scope**: a window action. |

### `account.move` and `account.move.line` (`models/account_move.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_invoiced_lot_values` | `12-96` | none | **Unknown**: it replays previous invoice lines, lot valuation filters, reversal states and product UoM comparisons, and formats quantities with `formatLang`; no pure core is isolated and the output is report data. Odoo case: `test_invoiced_lot_values_include_properties` (`tests/test_sale_stock.py:2659`). |
| `_compute_delivery_date` | `98-108` | `computeAccountMoveDeliveryDate` in `lib/account-move.ts` | **Ported**: only a draft move, latest effective date of its sale orders, converted to the user timezone. Odoo cases: `test_invoice_delivery_date` (`tests/test_sale_order_dates.py:159-224`), `test_so_invoice_delivery_date` (`:225-262`), `test_invoice_delivery_date_frozen_when_posted` (`:263-290`). Evidence: `tests/account-move.test.ts`, 3 tests. |
| `_get_protected_vals` | `110-119` | `protectedDeliveryDateTarget` | **Ported**: delivery_date is perma-protected on move writes and, through the move, on line writes. The tuple assembly is the caller's. Evidence: `tests/account-move.test.ts`. |
| `_compute_cogs_move_ids` | `127-139` | `selectSaleCogsMoveIds` | **Ported** for the selection: valued or consigned-valued moves touching customer or transit locations fill the field after the stock_account clear. The move resolution from COGS origin or sale lines is the caller's. Evidence: `tests/account-move.test.ts`, 3 tests; `test_invoice_zero_quantity_after_delivery_fifo` (`tests/test_sale_stock.py:2811`) exercises the COGS path. |
| `_sale_can_be_reinvoice` | `141-143` | `isSaleReinvoiceCandidate` | **Ported** for the extension: no journal entry and no COGS line; the sale super() decision is the caller's. Evidence: `tests/account-move.test.ts`. |

### `product.template` (`models/product_template.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_reinvoice_policy` | `11-13` | `computeReinvoicePolicy` | **Ported** for the extension: a storable product is `no` whatever sale's super() decided. Evidence: `tests/product-template.test.ts`. |
| `_compute_service_type` | `16-18` | `computeServiceType` | **Ported** for the extension: a storable product is `manual`. Evidence: `tests/product-template.test.ts`. |

### `res.company`, `res.config.settings`, `res.users`, `return.reason` and `stock.reference`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `res.company.allow_spontaneous_returns`, `return_validity_days`, `security_lead` | `res_company.py:7-17` | none | **Out of scope**: stored fields with defaults; the behaviors reading them are ported on sale.order. |
| `res.config.settings` related fields | `res_config_settings.py:7-18` | none | **Out of scope**: related fields. |
| `_onchange_use_security_lead` | `res_config_settings.py:21-23` | `onchangeUseSecurityLead` | **Ported**: turning the option off zeroes the lead, turning it on keeps it. Evidence: `tests/res-config-settings.test.ts`. |
| `res.users.property_warehouse_id` | `res_users.py:8` | none | **Out of scope**: a company-dependent stored field. |
| `_get_default_warehouse_id` | `res_users.py:11-14` | `getDefaultWarehouseId` | **Ported**: the user property wins, otherwise the super default. Evidence: `tests/res-users.test.ts`. |
| `return.reason` fields | `return_reason.py:7-12` | none | **Out of scope**: model storage (`name`, `sequence`). |
| `stock.reference.sale_ids` | `stock_reference.py:3-9` | none | **Out of scope**: a many2many field. |

## Unknown

Recorded as unknown, not as parity:

- `account.move._get_invoiced_lot_values`: no pure core isolated; the
  report data depends on invoice history, lot valuation, reversal state and
  formatting.
- `stock.move._compute_cogs_aml_ids`: the COGS account move line search and
  grouping is ORM and not reproduced.
- `stock.lot._compute_sale_order_ids` (and the resulting
  `sale_order_ids`/`sale_order_count`): an ORM search with a user access
  check and a command set.
- The draft/sent branch of `sale.order.line._compute_qty_at_date`: it reads
  product quantities through `_read_qties`, an ORM read with a date and
  warehouse context.
- The UoM conversion of the sale line's product UoM in the confirmed branch is
  caller-resolved through the `productUom` factor; identity comes from
  `product.template.uom_id` through `@odoo/addon-product`.

## Intentional differences

- Odoo recordsets become plain values: ids are `bigint`, records are
  interfaces, and the caller resolves searches, reads, writes, access checks
  and context.
- Dates are JavaScript `Date` (UTC instants); Odoo's `context_timestamp`
  timezone conversion is an explicit caller callback.
- The search domain for late availability returns the matching picking ids,
  because the sub-search is the caller's.
- `parseReturnReasonId` accepts ASCII digits where Python's `str.isdigit`
  also accepts other Unicode digit characters; the difference is not claimed.
- `computeProcurementDates` returns null dates for a missing deadline where
  Odoo would raise on `False - timedelta`.
- Quantity sums follow the input order: Python sums a recordset and the port
  sums a JavaScript array, so a different order can differ in the last bit;
  exact bit parity is not claimed.
- The translated warning and error messages are not reproduced; the functions
  return the picking names, company ids or error kind the caller renders.
- `stock_rule.py` does not exist at the pin; its `StockRule` extension is
  recorded from `stock.py`.
