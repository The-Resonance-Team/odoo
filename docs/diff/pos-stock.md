# PoS stock

## Scope

Odoo 20 `pos_stock` links the Point of Sale to stock: it creates pickings and
moves for PoS orders, handles lot/serial numbers in the PoS UI, plans refund
pickings, values stock at session closing and loads the stock models the PoS
needs. Its Python lives in `addons/pos_stock/models/` and its JavaScript in
`addons/pos_stock/static/src/app/`.

This slice adds `packages/addon-pos-stock`, a deep module with one root entry
point, `index.ts`, and `lib/` private. It sits in tier 1 of
`.dependency-cruiser.cjs`: it imports no other package. Tests import the
package through its root entry only.

Out of scope: views, data, security, i18n, assets, receipts/QWeb templates,
controllers, every ORM search/create/write/unlink, `Command` wrapping,
recordset unions, browser services, dialogs, notifications and translations.
Pure functions take those results as plain values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; line numbers are from that checkout.

"Ported" means the pure body is in `addon-pos-stock` and unit-tested; it does
not mean the ORM or browser wiring around it is ported. "Ported, verified"
means a test in this package asserts it.

## Method mapping

### `pos.config` (`models/pos_config.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_default_warehouse_id` | `7-8` | `computeWarehouseId` | **Gap**: the company warehouse search stays in the ORM; the selection it feeds is ported. |
| `_default_picking_type_id` | `10-14` | none | **Gap**: warehouse search, missing-type creation and default id. |
| `picking_type_id` field and its domain | `16-22` | `pickingTypeDomain` | **Ported, verified** for the domain (outgoing types of the company); the stored field is not. Evidence: `tests/common-config.test.ts`. |
| `ship_later`, `warehouse_id`, `route_id` fields | `23-25` | none | **Out of scope**: stored/related fields. |
| `picking_policy` selection and default | `26-32` | `PICKING_POLICY_SELECTION`, `DEFAULT_PICKING_POLICY` | **Ported, verified**. Evidence: `tests/common-config.test.ts`. |
| `create` | `33-41` | none | **Gap**: creates a warehouse when none exists. |
| `_compute_warehouse_id` | `43-47` | `computeWarehouseId` | **Ported, verified**: the operation type's warehouse wins, else the default. Evidence: `tests/common-config.test.ts`. |

### `pos.order` (`models/pos_order.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `picking_ids`, `picking_count`, `failed_pickings`, `picking_type_id`, `stock_reference_ids`, `shipping_date` fields | `7-12` | none | **Out of scope**: stored/related fields. |
| `_compute_picking_count` | `14-18` | `computePickingCounts` | **Ported, verified**: count every picking, flag any state other than done. Evidence: `tests/order.test.ts`. |
| `read_pos_data` | `20-23` | none | **Gap**: reads and serializes pack lots; the pack lot field list is `POS_PACK_OPERATION_LOT_FIELDS`. |
| `_create_order_picking` | `25-50` | `planOrderPicking` | **Ported, verified** for the decision tree (existing picking, shipping-date refund vs stock rule, real-time). The picking creation and backorder writes are a **Gap**. Evidence: `tests/order.test.ts`. |
| `_get_pos_anglo_saxon_price_unit` | `52-62` | `computePosAngloSaxonPriceUnit` | **Ported, verified** for the price selection (valued moves, standard/average, FIFO value per unit). The move search, sort and price-unit compute are a **Gap**. Evidence: `tests/order.test.ts`. |
| `process_saved_payments` | `64-69` | `planShippingDateUpdate` | **Ported, verified** for the shipping-date plan (order date plus the pickings not done or cancelled to reschedule); the writes and the `super()` call are a **Gap**. Evidence: `tests/order.test.ts`. |
| `_get_total_cost_in_real_time_lines` | `71-76` | `selectLinesForRealTimeCost` | **Ported, verified**. Evidence: `tests/order.test.ts`. |
| `_compute_total_cost_at_session_closing` | `78-85` | `selectLinesForClosingCost` | **Ported, verified** for the line selection; the cost compute itself is a **Gap**. Evidence: `tests/order.test.ts`. |
| `action_stock_picking` | `87-93` | `buildPickingActionOverrides` | **Ported, verified** for the name, context and domain overrides; `_for_xml_id` stays with the caller. Evidence: `tests/picking.test.ts`. |
| `_prepare_missing_invoice_moves` | `95-100` | `shouldCreateMissingInvoicePicking` | **Ported, verified** for the late-picking decision; the base move preparation is out of scope. Evidence: `tests/order.test.ts`. |
| `_should_create_picking_real_time` | `102-103` | `shouldCreatePickingRealTime` | **Ported, verified**. Evidence: `tests/order.test.ts`. |
| `_force_create_picking_real_time` | `105-106` | `forceCreatePickingRealTime` | **Ported, verified**: anglo-saxon invoiced orders and refunds of shipped orders. Evidence: `tests/order.test.ts`. |
| `_set_product_qty_available` | `108-111` | none | **Gap**: creates the picking after the base write. |
| `_should_update_quantity_on_product` | `113-115` | `SHOULD_UPDATE_QUANTITY_ON_PRODUCT` | **Ported, verified** as the constant `false`. Evidence: `tests/order.test.ts`. |
| `get_stock_reports_to_print` | `117-119` | none | **Gap**: returns the picking auto-print actions. |

### `pos.order.line` (`models/pos_order_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `pack_lot_ids` field | `10` | none | **Out of scope**: a One2many field. |
| `_get_qty_to_move` | `12-19` | none | **Gap**: an identity hook other addons override; there is no decision to port. |
| `write` pack lot commands | `21-27` | `normalizePackLotCommands` | **Ported, verified** for the `server_id` rewrite; the write is a **Gap**. Evidence: `tests/order-line.test.ts`. |
| `get_existing_lots` | `29-69` | `buildExistingLotsDomain`, `formatExistingLots` | **Ported, verified** for the domain and the grouped result rows; the access check, `_read_group` and config/warehouse reads are a **Gap**. Evidence: `tests/order-line.test.ts`. |
| `_load_pos_data_fields` | `71-75` | `POS_ORDER_LINE_EXTRA_FIELDS` | **Ported, verified**. Evidence: `tests/common-config.test.ts`. |
| `_prepare_procurement_values` | `77-103` | `computeProcurementDeadline`, `buildProcurementValues` | **Ported, verified**: shipping-date UTC conversion or order date, and the values dict. Route, warehouse and reference ids are inputs. Evidence: `tests/order-line.test.ts`. |
| `_launch_stock_rule_from_pos_order_lines` | `105-146` | `shouldProcureLine`, `groupTrackedLinesByProduct` | **Ported, verified** for the procurement filter and the tracked-lines grouping; procurement execution, picking confirmation and move-line creation are a **Gap**. Evidence: `tests/order-line.test.ts`. |
| `_is_product_storable_fifo_avco` | `148-150` | `isProductStorableFifoAvco` | **Ported, verified**. Evidence: `tests/order.test.ts`. |
| `_get_product_cost_with_moves` | `152-154` | none | **Gap**: reads the move price unit. |
| `_get_stock_moves_to_consider` | `156-158` | `selectMovesForProduct` | **Ported, verified**. Evidence: `tests/order-line.test.ts`. |
| `_prepare_refund_data` | `160-166` | `refundPackLotValues` | **Ported, verified** for the copied lot values; the record copies are a **Gap**. Evidence: `tests/order-line.test.ts`. |
| `_get_product_cost` | `168-183` | `computeProductCost` | **Ported, verified** for the storable FIFO/AVCO branch, the zero-cost fallback to the refunded line or standard price, and the delegation to the base; move selection is a **Gap**. Evidence: `tests/order-line.test.ts`. |

### `pos.pack.operation.lot` (`models/pos_pack_operation_lot.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| fields | `10-13` | none | **Out of scope**: stored/related fields. |
| `_load_pos_data_domain` | `16-18` | `posPackOperationLotDomain` | **Ported, verified**. Evidence: `tests/common-config.test.ts`. |
| `_load_pos_data_dependencies` | `20-21` | `POS_PACK_OPERATION_LOT_DEPENDENCIES` | **Ported, verified**. Evidence: `tests/common-config.test.ts`. |
| `_load_pos_data_fields` | `23-25` | `POS_PACK_OPERATION_LOT_FIELDS` | **Ported, verified**. Evidence: `tests/common-config.test.ts`. |

### `pos.session` (`models/pos_session.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `failed_pickings`, `picking_count`, `picking_ids`, `update_stock_at_closing` fields | `11-14` | none | **Out of scope**: stored/related fields. |
| `_compute_picking_count` | `16-20` | `computeSessionPickingCounts` | **Ported, verified**. Evidence: `tests/session.test.ts`. |
| `_compute_move_ids` | `22-26` | `mergeMoveIds` | **Ported, verified** for the ordered union; the picking/move traversal is a **Gap**. Evidence: `tests/session.test.ts`. |
| `action_stock_picking` | `28-34` | `buildPickingActionOverrides` | **Ported, verified** for the overrides. Evidence: `tests/picking.test.ts`. |
| `_load_pos_data_models` | `36-40` | `POS_SESSION_EXTRA_MODELS` | **Ported, verified**. Evidence: `tests/common-config.test.ts`. |
| `_load_pos_data_fields` | `42-46` | `POS_SESSION_EXTRA_FIELDS` | **Ported, verified**. Evidence: `tests/common-config.test.ts`. |
| `close_session_from_ui` | `48-54` | `selectOrdersForClosingCost` | **Ported, verified** for the "not computed yet" order filter; closing, the picking creation and the scheduler trigger are a **Gap**. Evidence: `tests/session.test.ts`. |
| `_create_picking_at_end_of_session` | `56-77` | `planSessionClosingPickings` | **Ported, verified**: skip forced/shipped orders, destination fallback, grouping and line union. Picking creation is a **Gap**. Evidence: `tests/session.test.ts`. |
| `_get_rounding_difference_vals` | `79-92` | `computeRoundingDifference` | **Ported, verified**: no cash rounding, loss debit, profit credit, zero rounds to nothing. The account ids and amount helper are a **Gap**. Evidence: `tests/session.test.ts`. |
| `_create_stock_valuation_lines` | `94-109` | none | **Gap**: creates move lines and groups by account. |
| `_get_stock_expense_vals` | `111-113` | none | **Gap**: account move line values through the amount helper. |
| `_get_stock_valuation_vals` | `115-117` | none | **Gap**: same for the stock valuation account. |
| `_get_related_account_moves` | `119-123` | `mergeMoveIds` | **Gap** for the recordset traversal; the union itself is ported. |
| `_get_default_session_vals` | `125-130` | `computeUpdateStockAtClosing` | **Ported, verified** for the company setting decision. Evidence: `tests/common-config.test.ts`. |
| `_prepare_session_closing_extra_line_commands` | `132-183` | `computeSignedProductQty`, `buildStockValuationLineVals` | **Ported, verified** for the incoming sign and the mirrored expense/stock line values. Move search, UoM conversion, account/fiscal-position mapping and batching are a **Gap**. Evidence: `tests/session.test.ts`. |
| `_create_partial_reversal_move_from_session_closing` | `185-224` | `buildPartialReversalLineVals` | **Ported, verified** for the reversal line arithmetic; the move search and write are a **Gap**. Evidence: `tests/session.test.ts`. |

### `product.category`, `product.removal`, `product.template`

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `ProductCategory._load_pos_data_fields` | `product_category.py:8-12` | `PRODUCT_CATEGORY_EXTRA_FIELDS` | **Ported, verified**. Evidence: `tests/common-config.test.ts`. |
| `ProductRemoval._load_pos_data_fields` | `product_removal.py:8-10` | `PRODUCT_REMOVAL_FIELDS` | **Ported, verified**. Evidence: `tests/common-config.test.ts`. |
| `ProductTemplate._load_pos_data_fields` | `product_template.py:8-12` | `PRODUCT_TEMPLATE_EXTRA_FIELDS` | **Ported, verified**. Evidence: `tests/common-config.test.ts`. |
| `ProductTemplate.get_product_info_pos` | `product_template.py:14-40` | `sortWarehousesForConfig` | **Ported, verified** for the warehouse ordering (config warehouse first, stable otherwise). The quantity/free-quantity gathers are a **Gap**. Evidence: `tests/common-config.test.ts`. |
| `ProductTemplate._get_load_product_template_sql` | `product_template.py:42-70` | `compareProductTemplateLoadPriority` | **Ported, verified** for the ORDER BY priority (favorite, service, latest stock move, write date, with SQL null ordering). The SQL query itself is a **Gap**. Evidence: `tests/common-config.test.ts`, transcribed from `test_pos_stock_basic_config.test_limited_products_loading_priority`. |

### `res.company` and `res.config.settings`

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `point_of_sale_update_stock_quantities` selection and default | `res_company.py:7-14` | `UPDATE_STOCK_QUANTITIES_SELECTION`, `DEFAULT_UPDATE_STOCK_QUANTITIES` | **Ported, verified**. Evidence: `tests/common-config.test.ts`. |
| related settings fields | `res_config_settings.py:7-12` | none | **Out of scope**: related fields on a transient model. |

### `stock.move` (`models/stock_move.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_new_picking_values` | `8-15` | `selectPickingOrder`, `buildNewPickingValues` | **Ported, verified**: a paid refund/negative order first, else the first, and the session/order values. Evidence: `tests/move.test.ts`. |
| `_key_assign_picking` | `17-19` | none | **Gap**: appends the PoS order recordset to the picking key. |
| `_prepare_lines_data_dict` | `21-26` | `prepareLinesDataDict` | **Ported, verified**. Evidence: `tests/move.test.ts`. |
| `_create_production_lots_for_pos_order` | `28-61` | `planProductionLots` | **Ported, verified** for the existing-lot matching and missing-lot values; the lot search and create are a **Gap**. Evidence: `tests/move.test.ts`. |
| `_add_mls_related_to_order` | `63-156` | `classifyMovesForLotAssignment`, `findUomConversionIssues` | **Ported, verified** for the plain-quantity move classification and the zero-conversion unit pairs. Move-line creation, reservation, lot creation and the user error are a **Gap**. Evidence: `tests/move.test.ts`. |
| `_get_lot_line_qty` | `158-159` | `lotLineQty` | **Ported, verified**. Evidence: `tests/move.test.ts`. |
| `_compute_description_picking` | `161-193` | `computeDescriptionPicking` | **Ported, verified**: first unseen matching line with no-variant/custom values, never values plus custom values, only when the description is the product name. The write and seen set are a **Gap**. Evidence: `tests/move.test.ts`. |

### `stock.picking` and `stock.picking.type` (`models/stock_picking.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `pos_session_id`, `pos_order_id` fields | `9-10` | none | **Out of scope**: stored fields. |
| `_prepare_picking_vals` | `12-21` | `preparePickingVals` | **Ported, verified**. Evidence: `tests/picking.test.ts`. |
| `_create_picking_from_pos_order_lines` | `23-115` | `classifyStockableLines`, `isFullRefund`, `planRefundPicking`, `planReturnPickingLocation`, `computeReducedMoveQty` | **Ported, verified** for the stockable split, the full-refund test, the cancel/reduce/return plan, the return operation type/location choice and the move reduction. Picking creation, savepoints, action done and reservation are a **Gap**. Evidence: `tests/picking.test.ts`. |
| `_prepare_stock_move_vals` | `117-128` | `prepareStockMoveVals` | **Ported, verified**: absolute summed demand and the no-variant attribute values. Evidence: `tests/picking.test.ts`. |
| `_create_move_from_pos_order_lines` | `130-144` | `groupOrderLinesForMoves` | **Ported, verified** for the grouping key. Move creation, confirmation, `_add_mls_related_to_order`, `picked` and owner linking are a **Gap**. Evidence: `tests/picking.test.ts`. |
| `_link_owner_on_return_picking` | `146-157` | `planOwnerAssignment` | **Ported, verified** for the owner/quantity walk (Odoo's overwrite means the last match wins). The writes are a **Gap**. Evidence: `tests/picking.test.ts`. |
| `_send_confirmation_email` | `159-165` | `shouldSendConfirmationEmail` | **Ported, verified**: no mail for the PoS operation type or counter sales. Evidence: `tests/picking.test.ts`. |
| `has_stock_reports_to_print` field | `172` | none | **Out of scope**: a computed stored field. |
| `_compute_has_stock_reports_to_print` | `174-185` | `hasStockReportsToPrint` | **Ported, verified**, including the optional CMR flag. Evidence: `tests/picking.test.ts`. |
| `_compute_hide_reservation_method` | `187-192` | `computeHideReservationMethod` | **Ported, verified**. Evidence: `tests/picking.test.ts`. |
| `_check_active` | `194-201` | `checkPickingTypeActive` | **Ported, verified** for the archive decision and its structured error; the config search and translation are a **Gap**. Evidence: `tests/picking.test.ts`. |
| `_load_pos_data_domain` | `203-205` | `posPickingTypeLoadDomain` | **Ported, verified**. Evidence: `tests/common-config.test.ts`. |
| `_load_pos_data_fields` | `207-209` | `POS_PICKING_TYPE_FIELDS` | **Ported, verified**. Evidence: `tests/common-config.test.ts`. |

### `stock.reference`, `stock.rule` and `stock.warehouse`

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `StockReference.pos_order_ids` | `stock_reference.py:7-10` | none | **Out of scope**: a Many2many field. |
| `StockRule._run_scheduler_tasks` | `stock_rule.py:7-12` | none | **Gap**: alerts old sessions and commits cron progress. |
| `StockRule._get_scheduler_tasks_to_do` | `stock_rule.py:14-16` | `countSchedulerTasks` | **Ported, verified**: one extra task. Evidence `tests/warehouse.test.ts`. |
| `StockWarehouse.pos_type_id` | `stock_warehouse.py:7` | none | **Out of scope**: a stored field. |
| `_get_sequence_values` | `stock_warehouse.py:9-19` | `computePosSequenceValues` | **Ported, verified**: name, `/POS/` prefix, padding 5, company. Evidence: `tests/warehouse.test.ts`. |
| `_get_picking_type_update_values` | `stock_warehouse.py:21-26` | `computePickingTypeUpdateValues` | **Ported, verified**. Evidence: `tests/warehouse.test.ts`. |
| `_get_picking_type_create_values` | `stock_warehouse.py:28-40` | `computePickingTypeCreateValues` | **Ported, verified**: the outgoing PoS type and the sequence reservation. Evidence: `tests/warehouse.test.ts`. |
| `_create_missing_pos_picking_types` | `stock_warehouse.py:42-47` | `planMissingPosPickingTypes` | **Ported, verified** for the warehouse selection; the create/update is a **Gap**. Evidence: `tests/warehouse.test.ts`. |

### `account.move` and `account.move.line`

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `AccountMove._get_invoiced_lot_values` | `account_move.py:7-30` | `buildInvoicedLotValues` | **Ported, verified** for the per-lot values (lot quantity vs one serial unit, stock lot id and extra values only when the lot exists). The order/line traversal is a **Gap**. Evidence: `tests/payment-receipt-account.test.ts`. |
| `AccountMove._get_stock_lot_from_pos_lot` | `account_move.py:32-45` | `buildStockLotDomain` | **Ported, verified** for the search domain; the search is a **Gap**. Evidence: `tests/payment-receipt-account.test.ts`. |
| `AccountMoveLine._get_cogs_value` | `account_move_line.py:7-15` | `computeCogsValue` | **Ported, verified**: no product keeps the price, a PoS order takes the PoS anglo-saxon price. The move/order traversal is a **Gap**. Evidence: `tests/payment-receipt-account.test.ts`. |
| `AccountMoveLine._compute_name` | `account_move_line.py:17-22` | `selectAmlsForNameCompute` | **Ported, verified** for the line filter; the base compute is a **Gap**. Evidence: `tests/payment-receipt-account.test.ts`. |

### JavaScript models (`static/src/app/models/`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `PosOrderline.pickingType` | `pos_order_line.js:7-9` | `computePickingTypeFirst` | **Ported, verified**. Evidence: `tests/lots.test.ts`. |
| `PosOrderline.getPackLotLinesToEdit` | `pos_order_line.js:11-27` | `getPackLotLinesToEdit` | **Ported, verified**: ceil of the missing units, at least one, first row only for single-lot products. Evidence: `tests/lots.test.ts`. |
| `PosOrderline.editPackLotLines` | `pos_order_line.js:29-35` | `planEditPackLotLines`, `planSetPackLotLines` | **Ported, verified** for the branch and the lot plan; selecting the order line is a **Gap**. Evidence: `tests/lots-merge.test.ts`. |
| `PosOrderline.setPackLotLines` | `pos_order_line.js:37-65` | `planSetPackLotLines` | **Ported, verified** for updates/removals/creations and the serial quantity flag; the model create/delete are a **Gap**. Evidence: `tests/lots-merge.test.ts`. |
| `PosOrderline.recomputeUnitPrice` | `pos_order_line.js:67-86` | `planLotTrackedPrice` | **Ported, verified** for the lot-tracked quantity; the price compute and `setUnitPrice` are a **Gap**. Evidence: `tests/lots-merge.test.ts`. |
| `PosOrderline.setQuantityByLot` | `pos_order_line.js:88-94` | `computeQuantityByLot` | **Ported, verified**. Evidence: `tests/lots.test.ts`. |
| `PosOrderline.hasValidProductLot` | `pos_order_line.js:96-100` | `hasValidProductLot` | **Ported, verified**, also from `test_serial_number_requirements` in `static/tests/unit/models/pos_order_line.test.js`. Evidence: `tests/lots.test.ts`. |
| `PosOrderline.canBeMergedWith` | `pos_order_line.js:102-108` | `canBeMergedWith` | **Ported, verified**, transcribed from `[canBeMergedWith]: Base test`. Evidence: `tests/lots.test.ts`. |
| `PosOrderline.isLotTracked` | `pos_order_line.js:110-115` | `isLotTracked` | **Ported, verified**. Evidence: `tests/lots.test.ts`. |
| `PosOrderline.merge` | `pos_order_line.js:117-127` | `mergePackLots` | **Ported, verified** for the unique-name filter; the link command is a **Gap**. Evidence: `tests/lots.test.ts`. |
| `PosOrderline.packLotLines` | `pos_order_line.js:129-134` | `formatPackLotLines` | **Ported, verified**. Evidence: `tests/lots.test.ts`. |
| `PosOrder.setup` | `pos_order.js:6-9` | none | **Gap**: stores the shipping date. |
| `PosOrder.pickingType` | `pos_order.js:11-13` | `computePickingTypeFirst` | **Ported, verified**. Evidence: `tests/lots-merge.test.ts`. |
| `PosOrder.setLinePriceFromPriceList` | `pos_order.js:15-33` | `planLotTrackedPrice` | **Ported, verified** for the lot-tracked quantity; the price compute is a **Gap**. Evidence: `tests/lots-merge.test.ts`. |
| `PosOrder.dataMaker` | `pos_order.js:35-45` | `formatPackLotLineData` | **Ported, verified** for the pack lot lines; the receipt structure is a **Gap**. Evidence: `tests/lots.test.ts`. |
| `ProductTemplate.isAllowOnlyOneLot` | `product_template.js:5-7` | `isAllowOnlyOneLot` | **Ported, verified**. Evidence: `tests/lots.test.ts`. |
| `ProductTemplate.isTracked` | `product_template.js:9-16` | `isTracked` | **Ported, verified**. Evidence: `tests/lots.test.ts`. |
| `ProductTemplateAccounting.getPrice` | `accounting/product_template_accounting.js:5-35` | `planLotTrackedPrice` | **Ported, verified** for the lot-tracked quantity and related lines; the base price is a **Gap**. Evidence: `tests/lots.test.ts`. |
| `DataServiceOptions.dynamicModels` / `cascadeDeleteModels` | `data_service_options.js:5-11` | `extendDataServiceOptions` | **Ported, verified**. Evidence: `tests/lots.test.ts`. |

### JavaScript store (`static/src/app/services/pos_store.js`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `processServerData` | `14-17` | none | **Gap**: caches the first picking type. |
| `handleOrderLineConfiguration` | `19-35` | `planHandleOrderLineConfiguration` | **Ported, verified** for the configure/base decision; the async configure call is a **Gap**. Evidence: `tests/lots-merge.test.ts`. |
| `processOrderlineConfiguration` | `37-63` | `selectOrderlineConfigurationBranch`, `planLotTrackedPrice`, `planSetPackLotLines` | **Ported, verified** for the lot/serial/base branch and the two decisions it applies; setting the price and pack lots on the selected line is a **Gap**. Evidence: `tests/lots-merge.test.ts`. |
| `configureNewOrderLine` | `65-102` | `getPackLotLinesToEdit`, `isAllowOnlyOneLot` | **Gap**: the async dialog flow around the ported row and single-lot decisions. |
| `createNewOrder` | `104-110` | none | **Gap**: injects the picking type into the order data. |
| `pay` | `112-137` | `needsMissingLotConfirmation` | **Ported, verified** for the missing-lot warning decision; the dialog and navigation are a **Gap**. Evidence: `tests/lots-merge.test.ts`. |
| `editLotsRefund` | `139-176` | `planEditLotsRefundOptions` | **Ported, verified** for the refundable lot options; the popup is a **Gap**. Evidence: `tests/edit-lots.test.ts`. |
| `showNotificationIfLotExpired` | `178-183` | `isLotExpired`, `planLotExpiryNotifications` | **Ported, verified** for the timestamp check; date deserialization and the notification service are a **Gap**. Evidence: `tests/edit-lots.test.ts`. |
| `editLots` | `185-280` | `computeUsedLotsQuantities`, `filterExistingLots`, `isLotNameUsed`, `planAutomaticLotSelection` | **Ported, verified** for the used-quantity aggregation, the existing-lot filter, the availability predicate, and the single/FIFO/LIFO automatic pick. The RPC, dialogs and payload mapping are a **Gap**. Evidence: `tests/edit-lots.test.ts`. |

### JavaScript components, screens and utilities

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `Orderline.infoListClasses` | `components/orderline/orderline.js:5-10` | `computeInfoListClasses` | **Ported, verified**. Evidence: `tests/lots.test.ts`. |
| `Orderline.lineScreenValues` | `components/orderline/orderline.js:12-23` | `computeLineScreenValues` | **Ported, verified**. Evidence: `tests/lots.test.ts`. |
| `DatePickerPopup.onDateChange` | `components/popups/date_picker_popup/date_picker_popup.js:33-43` | `normalizeDatePickerShippingDate` | **Ported, verified**: a past date warns and resets to today. The dialog is a **Gap**. Evidence: `tests/edit-lots.test.ts`. |
| `DatePickerPopup.confirm` | `components/popups/date_picker_popup/date_picker_popup.js:45-48` | none | **Gap**: passes the payload and closes. |
| `SelectLotPopup.setup` | `components/popups/select_lot_popup/select_lot_popup.js:48-62` | `buildSelectLotState` | **Ported, verified** for the state. Focus and services are a **Gap**. Evidence: `tests/select-lot.test.ts`. |
| `SelectLotPopup.getSources` | `components/popups/select_lot_popup/select_lot_popup.js:67-111` | `getLotSourceOptions` | **Ported, verified**: unused matching options, create fallback, no-match entry. Evidence: `tests/select-lot.test.ts`. |
| `SelectLotPopup.onSelect` | `components/popups/select_lot_popup/select_lot_popup.js:116-134` | `applyLotSelection` | **Ported, verified**: duplicate and invalid notifications, append/replace values. Evidence: `tests/select-lot.test.ts`. |
| `SelectLotPopup.removeItem` | `components/popups/select_lot_popup/select_lot_popup.js:135-137` | `removeLotSelection` | **Ported, verified**. Evidence: `tests/select-lot.test.ts`. |
| `SelectLotPopup.confirm` | `components/popups/select_lot_popup/select_lot_popup.js:138-168` | `confirmLots` | **Ported, verified**: typed value first, validity and usage filter, unique dedupe, matching lot id. Evidence: `tests/select-lot.test.ts`, also from `lot popup creates lot on apply`. |
| `SelectLotPopup.onKeyDown` | `components/popups/select_lot_popup/select_lot_popup.js:173-178` | `shouldConfirmOnKeyDown` | **Ported, verified**. Evidence: `tests/select-lot.test.ts`. |
| `ProductInfoBanner.updateState` | `components/product_info_banner/product_info_banner.js:5-12` | `computeProductInfoBannerState` | **Ported, verified**. Evidence: `tests/lots-merge.test.ts`. |
| `PaymentScreen.toggleShippingDatePicker` | `screens/payment_screen/payment_screen.js:7-15` | none | **Gap**: opens the date dialog. |
| `PaymentScreen.shouldShowTipOrder` | `screens/payment_screen/payment_screen.js:17-19` | `shouldShowTipOrder` | **Ported, verified**. Evidence: `tests/payment-receipt-account.test.ts`. |
| `PaymentScreen.optionalButtonValues` | `screens/payment_screen/payment_screen.js:21-23` | `optionalButtonValues` | **Ported, verified**. Evidence: `tests/payment-receipt-account.test.ts`. |
| `OrderSummary.editPackLotLines` | `screens/product_screen/order_summary/order_summary.js:5-19` | `planEditPackLotLines` | **Ported, verified** for the refund/edit branch; the dialog calls are a **Gap**. Evidence: `tests/lots-merge.test.ts`. |
| `TicketScreen.getRefundLinesDetails` | `screens/ticket_screen/ticket_screen.js:5-26` | `planRefundLinesDetails` | **Ported, verified** for the already-refunded filter and the quantity slice; `Command` wrapping is a **Gap**. Evidence: `tests/edit-lots.test.ts`. |
| `GeneratePrinterData.generateLineData` | `utils/generate_printer_data.js:8-13` | `attachLotNames` | **Ported, verified**. Evidence: `tests/payment-receipt-account.test.ts`. |
| `GeneratePrinterData.generateReceiptData` | `utils/generate_printer_data.js:14-20` | `computeReceiptExtraData` | **Ported, verified** for the extra data; the date formatting stays with the caller. Evidence: `tests/payment-receipt-account.test.ts`. |
| `OrderPaymentValidation.isOrderValid` | `utils/order_payment_validation.js:7-22` | `validateShippingOrder`, `isShippingAddressComplete` | **Ported, verified**; the alert dialog is a **Gap**. Evidence: `tests/payment-receipt-account.test.ts`. |
| `OrderPaymentValidation.shouldAskForPartner` | `utils/order_payment_validation.js:24-28` | `shouldAskForPartner` | **Ported, verified**. Evidence: `tests/payment-receipt-account.test.ts`. |
| `OrderPaymentValidation.finalizeValidation` | `utils/order_payment_validation.js:30-47` | none | **Gap**: RPC and report action loop after validation. |

## Gaps

Remaining work, all requiring the ORM or browser runtime:

- Picking, move and move-line creation, confirmation, reservation, completion,
  backorders and owner writes: `stock_picking.py`, `stock_move.py`,
  `pos_order.py`, `pos_order_line.py`.
- Every search, read group, record copy and write in the Python methods above,
  including warehouse/config defaults, stock lots, existing lots and the
  closing order/picking traversals.
- Accounting DML and the amount helpers: `_create_stock_valuation_lines`,
  `_get_stock_expense_vals`, `_get_stock_valuation_vals` and the reversal move
  write.
- The session scheduler alert and cron progress commit (`stock_rule.py`).
- The `pos.config.create` warehouse bootstrap and the picking type create/update.
- The PoS data read/serialization methods themselves; their model, field and
  domain lists are ported.
- Browser services and UI flows: dialogs, notifications, focus handling, RPC,
  order-line selection, price application and report printing in
  `pos_store.js`, the popups, the payment screen and `finalizeValidation`.
- Views, data, security, i18n, assets and QWeb receipt templates.
