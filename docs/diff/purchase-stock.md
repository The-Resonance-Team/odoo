# Purchase stock

Pure `purchase_stock` behavior lives in
`packages/addon-purchase-stock/lib/` and is exported from
`@odoo/addon-purchase-stock`. The functions take plain values: no ORM,
recordset, database or translation. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/purchase_stock/models/` unless stated otherwise); the line
ranges below were read from that checkout.

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo. Each test file names the Odoo method and line range it covers, and the
Odoo test module where one exists.

## Scope

In scope: the pure computes, decisions and helpers of `purchase_order.py`,
`purchase_order_line.py`, `stock_move.py`, `stock.py`, `stock_rule.py`,
`stock_replenish_mixin.py`, `stock_reference.py`, `account_move_line.py`,
`product.py`, `res_company.py`, `res_config_settings.py` and
`res_partner.py`.

Out of scope everywhere: views, data, report SQL, controllers, wizards, the
ORM and DML (create/write/unlink/search/read), mail activities, QWeb rendering,
translated labels and actions. Stored fields are storage, not behavior.

## purchase_order.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Default picking type | `_default_picking_type` (:17-19) | `selectPickingType` in `lib/purchase-order.ts` | **Ported** for the operation-type choice: the context company read is the caller's. Evidence: `tests/purchase-order-location.test.ts`. |
| Receipt ids and count | `_compute_picking_ids` (:38-41), `_compute_incoming_picking_count` (:43-46) | - | **Out of scope**: one2many assignment and `len()`, no pure logic. |
| Effective (arrival) date | `_compute_effective_date` (:48-52) | `computeEffectiveDate` | **Ported**: the latest done receipt date that does not return to a supplier. Evidence: `tests/purchase-order.test.ts`. |
| Shipped flag | `_compute_is_shipped` (:54-60) | `computeIsShipped` | **Ported**: at least one receipt and all done or cancelled. Evidence: `tests/purchase-order.test.ts`. |
| Receipt status | `_compute_receipt_status` (:62-71) | `computeReceiptStatus` | **Ported**: false, full, partial or pending from the picking states. Evidence: `tests/purchase-order.test.ts`. |
| Receive button | `_compute_show_receive_button` (:73-75) | - | **Out of scope**: a constant false for the UI. |
| Delivery address | `_compute_dest_address_id` (:77-79) | `computeDestAddressId` | **Ported**: cleared unless the operation type delivers to a customer. Evidence: `tests/purchase-order.test.ts`. |
| Promised date | `_compute_date_promised` (:81-88) | `computeDatePromised` | **Ported**: the earliest product-line promise on a confirmed or cancelled order. Evidence: `tests/purchase-order.test.ts`. |
| Promised date onchange | `_onchange_date_promised` (:90-93) | `applyDatePromisedOnchange` | **Ported**: a set order promise is copied to the product lines. Evidence: `tests/purchase-order.test.ts`. |
| Company onchange | `_onchange_company_id` (:95-98) | `shouldResetPickingType` | **Ported**: the decision to reset the operation type. Evidence: `tests/purchase-order.test.ts`. |
| Onchange result cleanup | `onchange` (:100-114) | - | **Out of scope**: ORM onchange specification and command dicts. |
| Write | `write` (:116-135) | - | **Out of scope** (DML): decreased-quantity logging and priority propagation are ORM writes. |
| Catalog | `action_add_from_catalog` (:137-142), `_get_action_add_from_catalog_extra_context` (:144-154) | - | **Out of scope**: actions, views and context. |
| Suggested products | `action_purchase_order_suggest` (:156-209) | - | **Out of scope**: ORM commands and writes; the suggestion arithmetic itself lives in `product.py` and is ported there. |
| Approve | `button_approve` (:211-215) | - | **Out of scope**: state machine and picking creation. |
| Grouping key | `_prepare_grouped_data` (:217-219) | - | **Out of scope**: a tuple of record ids. |
| Cancel | `button_cancel` (:221-268) | - | **Out of scope** (DML): move cancellation, procure-method writes and picking cancel. |
| View picking | `action_view_picking` (:270-272), `_get_action_view_picking` (:305-324) | - | **Out of scope**: actions and view selection. |
| Dashboard OTD | `retrieve_dashboard` (:274-297) | `computeDashboardOtd` | **Ported** for the on-time arithmetic and `float_repr(..., 0)` formatting; the purchase search and the translated wrapper are the caller's. Evidence: `tests/purchase-order.test.ts`. |
| Is late domain | `_get_domain_is_late` (:299-303) | - | **Out of scope**: search-domain composition with the parent domain. |
| Decreased quantity note | `_log_decrease_ordered_quantity` (:326-353) | - | **Out of scope**: mail activity and QWeb. |
| Destination location | `_get_destination_location` (:355-359) | `getDestinationLocation` | **Ported**: the dropship customer location, else the operation type destination. Evidence: `tests/purchase-order-location.test.ts`. |
| Final location | `_get_final_location_record` (:361-372) | `selectFinalLocation` | **Ported**: dropship address location, else a destination inside the warehouse stock location, else that stock location. Evidence: `tests/purchase-order-location.test.ts`. |
| Allowed picking code | `_get_allowed_picking_code` (:374-376) | - | **Out of scope**: constant list, applied by `selectPickingType`. |
| Picking type | `_get_picking_type` (:378-384) | `selectPickingType` | **Ported**: company type, then shared, then shared archived. Evidence: `tests/purchase-order-location.test.ts`. |
| Reference values | `_prepare_reference_vals` (:386-390) | - | **Out of scope**: a dict of record ids. |
| Create picking | `_create_picking` (:392-415) | `computeMoveSequences` | **Ported** for the move sequencing (sorted by date, 5 by 5); confirm, assign, push and mail are ORM. Evidence: `tests/purchase-order-location.test.ts`. |
| Picking info on activity | `_add_picking_info` (:417-428), `_update_update_date_activity` (:434-441) | - | **Out of scope**: mail activities and markup. |
| Update date activity | `_create_update_date_activity` (:430-432) | - | **Out of scope**: mail activity. |
| Orders to remind | `_get_orders_to_remind` (:443-446) | - | **Out of scope**: recordset filtering on stored fields. |
| Catalog line info/data | `_get_product_catalog_order_line_info` (:448-456), `_get_product_catalog_product_data` (:458-461) | - | **Out of scope**: context and ORM values. |
| References | `_add_reference` (:463-466), `_remove_reference` (:468-471), `_merge_po_post_process` (:473-475) | - | **Out of scope** (DML): commands and many2many unions. |

## purchase_order_line.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Delete-moves hook | `_ondelete_stock_moves` (:14-37) | - | **Out of scope**: SQL update and invalidation. |
| Received method | `_compute_qty_received_method` (:39-43) | `computeQtyReceivedMethod` | **Ported**: a consumable product line receives through stock moves. Evidence: `tests/purchase-order-line-received.test.ts`. |
| Line moves | `_get_po_line_moves` (:45-51) | `selectPoLineMoves` | **Ported**: product match and accrual-date filter; the user timezone is a `contextToday` callback. Evidence: `tests/purchase-order-line-received.test.ts`. |
| Set promised date | `_set_date_promised` (:53-56) | - | **Out of scope** (DML). |
| Received compute hook | `_compute_qty_received` (:58-59) | - | **Out of scope**: a depends-only extension; the logic is in `_prepare_qty_received`. |
| Received quantity | `_prepare_qty_received` (:61-87) | `computeQtyReceived` | **Ported**: done moves summed in the line UoM with the purchase-return, dropship-return and no-count branches. Gap: `_track_qty_received` (chatter) is not ported. Evidence: `tests/purchase-order-line-received.test.ts`, after `test_create_picking.py:68-925` and `test_purchase_order_process.py:132-152`. |
| Forecasted issue | `_compute_forecasted_issue` (:89-99) | `computeForecastedIssue` | **Ported**: a negative projection, with the draft quantity added; `virtual_available` is caller-supplied. Evidence: `tests/purchase-order-line-received.test.ts`. |
| Create | `create` (:101-107) | - | **Out of scope** (DML): picking creation and promised dates on create. |
| Write | `write` (:109-133) | - | **Out of scope** (DML): move price, picking and valuation writes. The date and picking decisions it calls are ported separately. |
| Forecast report | `action_product_forecast_report` (:135-147) | - | **Out of scope**: action and context. |
| Unlink | `unlink` (:149-169) | - | **Out of scope** (DML): cancellation and procure-method writes. |
| Move dates | `_update_move_dates` (:171-185) | `updateMoveDates` | **Ported**: incoming receipts take the planned date as schedule date, others as deadline; the promise only sets the incoming deadline. Evidence: `tests/purchase-order-line-received.test.ts` (updateMoveDates). |
| Picking choice | `_create_or_update_picking` (:187-225) | `selectPickingForLine` in `lib/purchase-order-line-picking.ts` | **Ported** for the picking selection, the negative-difference fallback and the skip rule; activity scheduling and move creation are ORM. Evidence: `tests/purchase-order-line-picking.test.ts`. |
| Destination demand | `_get_move_dests_initial_demand` (:227-230) | `computeMoveDestsInitialDemand` | **Ported**: non-cancelled, non-supplier destination demand converted to the line UoM. Evidence: `tests/purchase-order-line-moves.test.ts`. |
| Prepare moves | `_prepare_stock_moves` (:232-263) | `prepareStockMoves` and `adjustUomQuantities` | **Ported**: the consumable guard, attach and push quantities and the UoM adjustment (`stock/models/product.py:1383-1394`). Gap: `_prepare_stock_move_vals` record references. Evidence: `tests/purchase-order-line-moves.test.ts`. |
| Move price unit | `_get_stock_move_price_unit` (:265-288) | `computeStockMovePriceUnit` | **Ported**: discounted price, untaxed per unit with `round_globally`, line-to-product UoM, currency conversion callback. Evidence: `tests/purchase-order-line-moves.test.ts`, after `test_create_picking.py:725-736`. |
| Procured quantity | `_get_qty_procurement` (:290-300) | `computeQtyProcurement` | **Ported**: done moves count their quantity, open moves their demand; outgoing subtract, incoming add. Evidence: `tests/purchase-order-line-moves.test.ts`. |
| Orderpoint picking type | `_check_orderpoint_picking_type` (:302-307) | `checkOrderpointPickingType` | **Ported** as a boolean (Odoo raises a UserError): the warehouse view path must contain the destination path. Evidence: `tests/purchase-order-line-values.test.ts`. |
| Move values | `_prepare_stock_move_vals` (:309-352) | - | **Out of scope**: an ORM values dict of record ids; its final location choice is ported as `selectFinalLocation`. |
| Bill line balance | `_prepare_account_move_line` (:354-369) | `computeAccountMoveLineBalance` | **Ported**: the untaxed total converted to the company currency when no balance exists. Gap: Odoo computes with `round=False, round_base=False`; pkg-tax rounds per line. Evidence: `tests/purchase-order-line-values.test.ts`. |
| Procurement line values | `_prepare_purchase_order_line_from_procurement` (:371-401) | `adjustDatePlannedForGroupRfq` | **Ported** for the week-grouping date shift (and the order date shift); the rest is an ORM values dict. Evidence: `tests/purchase-order-line-values.test.ts`, after `test_purchase_lead_time.py:152`. |
| Create moves | `_create_stock_moves` (:403-416) | - | **Out of scope** (DML). |
| Merge candidate | `_find_candidate` (:418-451) | `selectCandidateLine` | **Ported**: propagate-cancel, reordering-rule, forced-UoM and variant-description filters, then the lowest rule first. Gap: the partner-language product name is caller-supplied. Evidence: `tests/purchase-order-line-values.test.ts`. |
| Outgoing/incoming moves | `_get_outgoing_incoming_moves` (:453-464) | `classifyOutgoingIncomingMoves` | **Ported**: purchase returns leave; moves not going to a supplier enter when unreturned or refunded. Evidence: `tests/purchase-order-line-moves.test.ts`. |
| Date planned update | `_update_date_planned` (:466-472) | `decideDatePlannedUpdate` | **Ported**: the line updates without moves or with an open one; the moves only with an open one. Evidence: `tests/purchase-order-line-received.test.ts`. |
| Received method migration | `_update_qty_received_method` (:474-476) | - | **Out of scope** (DML/search). |
| Merge PO line | `_merge_po_line` (:478-480) | - | **Out of scope** (DML): many2many union. |
| Accrual domain | `_get_accrual_domain` (:482-495) | - | **Out of scope**: search-domain composition. |

## stock_move.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Merge distinct fields | `_prepare_merge_moves_distinct_fields` (:21-25), `_prepare_merge_negative_moves_excluded_distinct_fields` (:27-29) | - | **Out of scope**: move-merge internals. |
| Origin company | `_compute_origin_company_id` (:31-36) | `computeOriginCompanyId` | **Ported** for the purchase-line override; the parent origin-move compute is a gap. Evidence: `tests/stock-move.test.ts`. |
| Packaging UoM | `_compute_packaging_uom_id` (:38-42) | `computePackagingUomId` | **Ported**: the purchase line UoM wins. Evidence: `tests/stock-move.test.ts`. |
| Partner compute guard | `_compute_partner_id` (:44-48) | `shouldComputePartnerId` | **Ported**: dropshipped moves are excluded. Evidence: `tests/stock-move.test.ts`. |
| Description picking | `_compute_description_picking` (:50-65) | `computeDescriptionPicking` | **Ported**: no-variant attributes (only with a receipt description), vendor reference and current description. Gap: product language and `_get_picking_description` are caller-supplied. Evidence: `tests/stock-move.test.ts`. |
| Write | `write` (:67-71) | `selectPurchaseLinesForDate` for the date propagation | **Out of scope** (DML): the write itself; the date decision is ported. |
| Description | `_get_description` (:73-74) | - | **Out of scope**: trivial field read. |
| Synchronise order | `_action_synch_order` (:76-108) | `buildSynchOrderLineValues` in `lib/stock-move.ts` | **Ported** for one move: the skip conditions, the line link, the created values and the negative outgoing quantity. Gap: the actual create/link. Evidence: `tests/stock-move.test.ts`, after `test_create_picking.py:725-736`. |
| Ignore PO price | `_should_ignore_pol_price` (:110-112) | `shouldIgnorePolPrice` | **Ported**. Evidence: `tests/stock-move.test.ts`. |
| Split values | `_prepare_move_split_vals` (:114-120) | `prepareMoveSplitVals` | **Ported**: the created purchase lines are kept for a make-to-order backorder, the purchase line always. Evidence: `tests/stock-move.test.ts`, after `test_purchase_order.py:568-597`. |
| Clean merged | `_clean_merged` (:122-124) | - | **Out of scope** (DML). |
| Upstream documents | `_get_upstream_documents_and_responsibles` (:126-133) | `selectUpstreamDocuments` in `lib/stock-move-chain.ts` | **Ported**: created lines (not cancelled, draft only if asked), then a non-cancelled purchase line, else the generic behavior. Evidence: `tests/stock-move-chain.test.ts`. |
| Origin company domains | `_get_origin_company_domains` (:135-147) | - | **Out of scope**: domains and SQL. |
| Source document | `_get_source_document` (:149-151) | `getSourceDocument` | **Ported**: the purchase order wins. Evidence: `tests/stock-move-chain.test.ts`. |
| Purchase return | `_is_purchase_return` (:153-159) | `isPurchaseReturn` | **Ported**: a supplier destination, or a return to the inter-company location or from a supplier. Gap: the inter-company location is resolved by the caller. Evidence: `tests/stock-move-chain.test.ts`. |
| Purchase chain | `_get_purchase_line_and_partner_from_chain` (:161-172) | `findPurchaseLineAndPartner` | **Ported**: breadth-first over origin moves, first purchase line and its picking partner. Evidence: `tests/stock-move-chain.test.ts`. |
| Date planned | `_set_date_planned` (:174-184) | `selectPurchaseLinesForDate` | **Ported**: incoming open moves set each line once. Evidence: `tests/stock-move-chain.test.ts`. |
| Bill valuation | `_get_value_from_account_move` (:186-238) | `computeValueFromAccountMove` in `lib/stock-move-valuation.ts` | **Ported**: posted bills and refunds, earlier-move quantity, proportional value. Gaps: `_get_valued_qty` is caller-supplied, the description callback and the parent valuation. Evidence: `tests/stock-move-valuation.test.ts`. |
| Bill value | `_get_value_from_bill` (:240-252) | `computeValueFromBill` | **Ported**: subtotal or `total_void` of the discounted price, divided by the currency rate and rounded. Evidence: `tests/stock-move-valuation.test.ts`. |
| Bill quantity | `_get_quantity_from_bill` (:254-256) | `computeQuantityFromBill` | **Ported**: product UoM conversion, rounded UP. Evidence: `tests/stock-move-valuation.test.ts`. |
| Cost ratio | `_get_cost_ratio` (:258-260) | inline identity in `computeValueFromQuotation` | **Ported**: the base implementation returns the quantity unchanged. Evidence: `tests/stock-move-valuation.test.ts`. |
| Quotation value | `_get_value_from_quotation` (:262-276) | `computeValueFromQuotation` | **Ported**: quotation price times the requested quantity, capped by the moved quantity in the product UoM. Gap: the description. Evidence: `tests/stock-move-valuation.test.ts`. |

## stock.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Days to arrive | `StockPicking._compute_effective_date` (:21-26) | `computeDaysToArrive` in `lib/stock-picking.ts` | **Ported**: a done non-supplier receipt arrives at its completion date. Evidence: `tests/stock-picking.test.ts`. |
| Delay pass | `_compute_date_order` (:28-31) | `computeDelayPass` | **Ported**: the purchase order date, else now. Evidence: `tests/stock-picking.test.ts`. |
| Days to arrive search | `_search_days_to_arrive` (:33-35) | `mapDaysToArriveSearch` | **Ported**: the done date condition. Evidence: `tests/stock-picking.test.ts`. |
| Delay pass search | `_search_delay_pass` (:37-40) | `mapDelayPassSearch` | **Ported**: the order date condition; negative operators are not implemented (null). Evidence: `tests/stock-picking.test.ts`. |
| Return partner | `_create_return` (:42-46) | `propagateReturnPartner` | **Ported**: a single move partner replaces the picking one. Evidence: `tests/stock-picking.test.ts`. |
| Return move values | `_prepare_return_move_default_values` (:48-52) | `prepareReturnMoveValues` | **Ported**: a supplier return copies the chain line and partner. Evidence: `tests/stock-picking.test.ts`. |
| Done | `_action_done` (:54-56) | - | **Out of scope**: state machine and acknowledge. |
| Less quantities log | `_log_less_quantities_than_expected` (:58-71) | - | **Out of scope**: activity and QWeb. |
| Buy to resupply | `StockWarehouse._compute_buy_to_resupply` (:83-86) | `computeBuyToResupply` in `lib/stock-warehouse.ts` | **Ported**: on the route, or selectable with no warehouse. Evidence: `tests/stock-warehouse.test.ts`. |
| Buy route inverse | `_inverse_buy_to_resupply` (:88-98) | `computeBuyRouteWarehouseIds` | **Ported**: link or unlink the warehouse. Evidence: `tests/stock-warehouse.test.ts`. |
| Create route | `_create_or_update_route` (:100-105) | - | **Out of scope** (DML). |
| Buy rule values | `_generate_global_route_rules_values` (:107-129) | `buildBuyRuleValues` | **Ported**: create and update values, cancellation propagation unless one-step receipt. Evidence: `tests/stock-warehouse.test.ts`. |
| All routes | `_get_all_routes` (:130-133) | `computeAllRouteIds` | **Ported**: the buy route of resupplying warehouses. Evidence: `tests/stock-warehouse.test.ts`. |
| Rules dict / routes values | `get_rules_dict` (:135-139), `_get_routes_values` (:141-144) | - | **Out of scope**: ORM value dictionaries. |
| Rename buy rule | `_update_name_and_code` (:146-153) | `renameBuyRule` | **Ported** for the buy rule rename (first warehouse name occurrence). Evidence: `tests/stock-warehouse.test.ts`. |
| Orderpoint route inverse | `StockWarehouseOrderpoint._inverse_route_id` (:172-177) | - | **Out of scope** (DML). |
| Orderpoint depends hooks | `_compute_deadline_date` (:179-182), `_compute_qty_to_order_computed` (:184-189), `_compute_lead_days` (:191-192) | - | **Out of scope**: depends-only extensions. |
| Days to order | `_compute_days_to_order` (:194-205) | `computeDaysToOrder` in `lib/stock-orderpoint.ts` | **Ported**: a buy rule uses the company days to purchase. Evidence: `tests/stock-orderpoint.test.ts`. |
| Show supplier | `_compute_show_supplier` (:207-212) | `computeShowSupplier` | **Ported**: the effective route is a buy route. Evidence: `tests/stock-orderpoint.test.ts`. |
| Supplier inverse | `_inverse_supplier_id` (:214-218) | `computeSupplierRoute` | **Ported**: a vendor without route gets the default buy route. Evidence: `tests/stock-orderpoint.test.ts`. |
| Supplier placeholder | `_compute_supplier_id_placeholder` (:220-224) | - | **Out of scope**: seller display-name formatting from addon-product (a gap there). |
| Effective vendor | `_compute_effective_vendor_id` (:226-228) | `computeEffectiveVendor` | **Ported**: the set vendor, else the picked one. Evidence: `tests/stock-orderpoint.test.ts`. |
| Effective vendor search | `_search_effective_vendor_id` (:230-241) | `filterEffectiveVendorOrderpoints` | **Ported**: vendor or product-history prefilter, then effective vendor match. Evidence: `tests/stock-orderpoint.test.ts`. |
| Available vendor search | `_search_available_vendor` (:243-249) | `filterAvailableVendorOrderpoints` | **Ported**: a product seller or the effective vendor matches. Evidence: `tests/stock-orderpoint.test.ts`. |
| PO history products | `_get_po_history_product_ids` (:251-257) | `getPoHistoryProductIds` | **Ported**: confirmed approved lines of the partners (child_of callback) in the companies. Evidence: `tests/stock-orderpoint.test.ts`. |
| Supply warning | `_compute_show_supply_warning` (:259-265) | `computeShowSupplyWarning` | **Ported**: a buy orderpoint without warning warns without vendor or confirmed purchase; otherwise the generic value. Evidence: `tests/stock-orderpoint.test.ts`. |
| Purchase action | `action_view_purchase` (:267-280) | - | **Out of scope**: action. |
| Default route | `_get_default_route` (:282-291) | `selectDefaultRoute` | **Ported**: first buy route with a seller or confirmed purchase; forced action with none gives an empty route; else the generic route. Evidence: `tests/stock-orderpoint.test.ts`. |
| Default supplier | `_get_default_supplier` (:293-300) | `supplierSearchPlan` in `lib/stock-rule.ts` | **Out of scope**: a forward to `stock.rule._pick_supplier`, ported there. |
| Lead days values | `_get_lead_days_values` (:302-306) | - | **Out of scope**: an ORM values dict. |
| Replenishment notification | `_get_replenishment_order_notification` (:308-329) | - | **Out of scope**: a client action and its translated payload. |
| Procurement values | `_prepare_procurement_values` (:331-334) | - | **Out of scope**: an ORM values dict. |
| Replenishment alternative | `_get_replenishment_multiple_alternative` (:336-352) | - | **Out of scope**: needs `_get_dates_info` and seller selection. |
| Quantity in progress | `_quantity_in_progress` (:354-362) | `accumulateOrderpointQuantityInProgress` | **Ported**: the product/location in-progress quantity converted to the orderpoint UoM without rounding. Evidence: `tests/stock-orderpoint.test.ts`. |
| Lot purchase orders | `StockLot._compute_purchase_order_ids` (:371-380) | `computeLotPurchaseOrders` | **Ported**: orders of received done move lines, deduplicated. Evidence: `tests/stock-orderpoint.test.ts`. |
| Lot purchase action | `action_view_po` (:381-386) | - | **Out of scope**: action. |

## stock_rule.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Rule messages | `_get_message_dict` (:22-32) | - | **Out of scope**: translated HTML messages. |
| Picking type domain | `_compute_picking_type_code_domain` (:34-39) | `computePickingTypeCodeDomain` in `lib/stock-rule.ts` | **Ported**: a buy rule uses the base domain or `['incoming']`, keeping a non-empty base like Python's `or`. Evidence: `tests/stock-rule.test.ts`. |
| Action onchange | `_onchange_action` (:41-44) | `onchangeActionLocationSrc` | **Ported**: a buy rule clears the source location. Evidence: `tests/stock-rule.test.ts`. |
| Run | `run` (:46-57) | `addReceptionRoute` | **Ported**: a buy-routed procurement also gets the reception route. Evidence: `tests/stock-rule.test.ts`. |
| Run buy | `_run_buy` (:59-163) | `supplierSearchPlan`, `groupProcurementsToMerge`, `mergeProcurements`, `updatePurchaseOrderLineValues`, `computePurchaseOrderDate` in `lib/stock-rule-buy.ts` | **Ported** for supplier criteria, procurement grouping and merging, line update values and the purchase date. **Out of scope**: the error/cancel branch decisions and the PO create/write around them (ORM). Evidence: `tests/stock-rule.test.ts`, `tests/stock-rule-buy.test.ts`. |
| Filter warehouse routes | `_filter_warehouse_routes` (:165-170) | `filterWarehouseRoutes` | **Ported**: a buy route needs a seller or confirmed purchase. Evidence: `tests/stock-rule.test.ts`. |
| Vendor notification | `_post_vendor_notification` (:172-175), `_notify_responsible` (:177-178) | - | **Out of scope**: mail posting and hooks. |
| Lead days | `_get_lead_days` (:180-208) | `computeLeadDays` | **Ported**: a year without seller, vendor lead time unless ignored, days to purchase, with structured description entries (labels are not translated). Gap: seller resolution is caller-supplied. Evidence: `tests/stock-rule.test.ts`. |
| Merge groupby | `_get_procurements_to_merge_groupby` (:210-219) | inside `groupProcurementsToMerge` | **Ported**: product, UoM, cancellation, variant description and applicable rule. Evidence: `tests/stock-rule-buy.test.ts`. |
| Merge groups | `_get_procurements_to_merge` (:221-229) | `groupProcurementsToMerge` | **Ported**: consecutive groups, like `itertools.groupby`. Evidence: `tests/stock-rule-buy.test.ts`. |
| Merge procurements | `_merge_procurements` (:231-264) | `mergeProcurements` | **Ported**: summed quantity, unioned destination moves, first rule and the last procurement's other fields (Odoo's leaked loop variable). Evidence: `tests/stock-rule-buy.test.ts`. |
| Update PO line | `_update_purchase_order_line` (:266-291) | `updatePurchaseOrderLineValues` | **Ported**: quantity conversion and addition, seller price fixing/conversion, seller UoM, destination moves and rule. Gap: seller selection. Evidence: `tests/stock-rule-buy.test.ts`. |
| Prepare PO | `_prepare_purchase_order` (:293-323) | `computePurchaseOrderDate` | **Ported** for the earliest purchase date; the values dict is ORM. Evidence: `tests/stock-rule-buy.test.ts`. |
| PO domain | `_make_po_get_domain` (:325-359) | `computePoDateRange` | **Ported** for the day/week date ranges; the partner, state, type, company, user, currency and reference conditions are **Out of scope** (ORM domain). Evidence: `tests/stock-rule-buy.test.ts`, after `test_purchase_lead_time.py:152`. |
| Push copy values | `_push_prepare_move_copy_values` (:361-366) | - | **Out of scope**: an ORM copy values dict; the chain lookup it calls is ported as `findPurchaseLineAndPartner`. |
| Find procurement supplier | `_find_procurement_supplier` (:368-391) | - | **Out of scope**: record selection over supplierinfo/orderpoint; the final seller chain is ported as `supplierSearchPlan`. |
| Pick supplier | `_pick_supplier` (:393-411) | `supplierSearchPlan` | **Ported**: the ordered criteria with the no-partner fallbacks; `_select_seller` itself is the caller's. Evidence: `tests/stock-rule.test.ts`. |
| Resupply route validity | `StockRoute._is_valid_resupply_route_for_product` (:416-419) | `isValidResupplyRoute` | **Ported**. Evidence: `tests/stock-rule.test.ts`. |
| Non push-pull actions | `_get_non_push_pull_rule_actions` (:421-424) | `getNonPushPullRuleActions` | **Ported**: `buy` is appended. Evidence: `tests/stock-rule.test.ts`. |

## product.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Buy route warning | `ProductTemplate._onchange_buy_route` (:17-32) | `getBuyRouteWarning` in `lib/product-suggest.ts` | **Ported**: the warning when a non-purchasable product has an active buy route; the route search is the caller's and the message is Odoo's English source text. Evidence: `tests/product.test.ts`, after `test_product_template.py`. |
| Suggested quantity | `_compute_suggested_quantity` (:44-60) | `computeSuggestedQuantity` | **Ported**: both the actual-demand and period branches, rounded UP. Evidence: `tests/product.test.ts`, after `test_purchase_order_suggest.py`. |
| Suggested search | `_search_suggested_quantity` (:62-73) | `filterProductsBySuggestedQuantity` | **Ported** for the operator filter (`in`/`not in` not implemented); the ORM search is out of scope. Evidence: `tests/product.test.ts`. |
| Estimated price | `_compute_suggest_estimated_price` (:75-90) | `computeSuggestEstimatedPrice` | **Ported**: seller discounted price or standard price times the suggestion. Gap: the two `_select_seller` calls. Evidence: `tests/product.test.ts`. |
| Quantities hook | `_compute_quantities` (:92-93) | - | **Out of scope**: depends-only. |
| Quantities dict | `_compute_quantities_dict` (:95-106) | `adjustToDateForSuggestion` | **Ported**: the forecast horizon moves to now plus the suggestion days. Evidence: `tests/product.test.ts`. |
| Monthly demand | `_compute_monthly_demand` (:108-135) | `computeMonthlyDemand` and `computeMonthlyDemandFactor` in `lib/product-demand.ts` | **Ported**: window, states, location demand and period factor. Evidence: `tests/product.test.ts`. |
| Demand location domain | `_get_monthly_demand_moves_location_domain` (:137-162) | `matchesMonthlyDemandLocation` | **Ported**: the warehouse and no-warehouse branches, including SQL `!=` matching NULL. Evidence: `tests/product.test.ts`. |
| Quantity in progress | `_get_quantity_in_progress` (:164-185) | `accumulatePurchaseLineQuantityInProgress` in `lib/product-supplier.ts` | **Ported**: the location choice and the unrounded product UoM quantity added to the location and warehouse maps. Evidence: `tests/product-supplier.test.ts`. |
| Lines domain | `_get_lines_domain` (:187-219) | - | **Out of scope**: search-domain composition. |
| Monthly demand range | `_get_monthly_demand_range` (:221-247) | `getMonthlyDemandRange` | **Ported**: the 30-day default, week, three months, one year and the named last-year month or quarter. Evidence: `tests/product.test.ts`. |
| Routes actions | `get_routes_actions` (:249-253) | `computeRoutesActions` | **Ported**: a seller adds `buy`. Evidence: `tests/product-demand.test.ts`. |
| Last purchase date | `ProductSupplierinfo._compute_last_purchase_date` (:263-279) | `computeLastPurchaseDate` | **Ported**: the most recent purchase of a template variant from the supplier's partner. Evidence: `tests/product-supplier.test.ts`. |
| Set-supplier button | `_compute_show_set_supplier_button` (:281-290) | `computeShowSetSupplierButton` | **Ported**: hidden on the orderpoint's chosen supplier. Evidence: `tests/product-supplier.test.ts`. |
| Supplier display name | `_compute_display_name` (:292-299) | `computeSupplierDisplayName` | **Ported**: "partner (min qty uom - price)" unless the simplified context. Evidence: `tests/product-supplier.test.ts`. |
| Seller info label | `_get_seller_info_display_name` (:301-305) | `formatSellerInfoDisplayName` | **Ported**: the same label for a seller dict, empty without one. Evidence: `tests/product-supplier.test.ts`. |
| Set supplier action | `action_set_supplier` (:307-336) | `planSetSupplier` | **Ported** for the route, supplier and quantity decisions and the replenish branch. **Out of scope**: the route search and returned actions. Evidence: `tests/product-supplier.test.ts`. |

## res_partner.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| On-time rate | `_compute_on_time_rate` (:41-78) | `computeOnTimeRate` in `lib/res-partner.ts` | **Ported**: the received/ordered ratio per partner, with -1 when there is no data. Gap: the ORM search filters (recent confirmed lines, non-service product) are the caller's. Evidence: `tests/res-partner.test.ts`, after `test_purchase_order_process.py:58-72`. |
| Vendor name search | `name_search` (:80-97) | `sortNameSearchVendors` | **Ported** for the vendor-first stable ordering and limit; the extra vendor search is the caller's. Evidence: `tests/res-partner.test.ts`. |
| Partner display name | `_compute_display_name` (:99-109) | `computeHighlightedDisplayName` | **Ported**: product vendors are bold in an expanded dropdown. Evidence: `tests/res-partner.test.ts`. |

## res_company.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Days to purchase | `days_to_purchase` field (:7-12) | - | **Out of scope**: a stored company field (storage). |

## res_config_settings.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Settings fields | `module_stock_dropshipping`, `days_to_purchase`, `is_installed_sale` (:7-14) | - | **Out of scope**: stored and related fields. |
| Settings values | `get_values` (:16-21) | `computeIsInstalledSale` in `lib/res-config-settings.ts` | **Ported**: the installed sale module id or null; the module search is the caller's. Evidence: `tests/misc.test.ts`. |

## stock_replenish_mixin.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Fields | `supplier_id`, `show_vendor` (:7-10) | - | **Out of scope**: stored and computed fields. |
| Show vendor | `_compute_show_vendor` (:13-15), `_get_show_vendor` (:17-18) | `computeShowVendor` in `lib/stock-replenish-mixin.ts` | **Ported**: the route has a buy rule. Evidence: `tests/misc.test.ts`. |

## stock_reference.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Purchase links | `purchase_ids` field (:4-9) | - | **Out of scope**: a stored many2many (storage). |

## account_move_line.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| COGS move ids | `_compute_cogs_move_ids` (:11-15) | `computeCogsMoveIds` in `lib/account-move-line.ts` | **Ported**: the valued moves of the purchase line, else the stock_account value. Evidence: `tests/misc.test.ts`. |

## Unknown

- `selectCandidateLine` ordering: Odoo sorts by a reordering-rule recordset. The port puts the empty rule first, then ascending id, from Python tuple comparison of record ids; no Odoo test pins this.
- `_get_monthly_demand_range`: Odoo uses `datetime.now()` in the server timezone and `relativedelta`. The port takes `now` as input and clamps month arithmetic; a daylight-saving or month-end edge is not covered by an Odoo test.
- `_compute_on_time_rate`: Odoo compares dates in the user timezone through `fields.Date.context_today` contexts elsewhere; the port compares stored dates.
- `_compute_origin_company_id`: the parent compute (origin move company) is not ported.
- `_get_value_from_account_move` and `_get_value_from_quotation`: Odoo's `_get_valued_qty` and the description rendering are caller-supplied or gaps.
- `_prepare_account_move_line`: Odoo computes taxes with `round=False, round_base=False`; pkg-tax always rounds per line.
- `_make_po_get_domain`: the reference, partner, state, currency and user conditions are not ported.

## Intentional differences

- Functions return plain values instead of writing ORM records: `checkOrderpointPickingType` returns a boolean where Odoo raises a `UserError`, and `selectCandidateLine` returns null instead of an empty recordset.
- Translated labels and HTML are not reproduced: the delay description is a structured key, and the buy warning keeps Odoo's English source text.
- Currency conversions, seller selection, context timezone conversion and product-language names are caller callbacks or inputs, because they are ORM or registry logic.
