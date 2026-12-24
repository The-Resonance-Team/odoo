# POS sale stock bridges

## Scope

Odoo 20 `pos_sale_stock` links the PoS to sales and stock: it extends
`pos.order`, `pos.order.line`, `sale.order`, `sale.order.line`,
`stock.picking`, `sale.report` and the PoS frontend store and order line.
It depends on `pos_stock` and `pos_sale`, neither of which is ported in this
repo yet.

The rewrite's pure behavior lives in `packages/addon-pos-sale-stock` with
`lib/` private. It has one entry point, the root `index.ts`; the tests import
it. It declares and imports `@odoo/addon-uom` only, for the UoM value objects
and the rounding comparisons; the `pos_sale` quantity conversions
(`_convert_qty`, direction `s2p`/`p2s`) are expressed as a from/to UoM pair
with `round: false`, exactly as that method computes them.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-pos-sale-stock` sits in tier 2, above `addon-uom` (tier 1), the only
package it imports.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_sale_stock/` unless stated otherwise). Line
numbers are that checkout's.

"Ported, verified" means the pure body is in `addon-pos-sale-stock` and a
unit test asserts it; it does not mean the ORM wiring, views, assets or DML
around it are ported. "Out of scope" means the behavior is storage, views,
assets, browser services or ORM/DML, and no pure decision is isolated.

## Method mapping

### `pos.order.line` (`models/pos_order_line.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_qty_to_move` | `9-15` | `computeQtyToMove` in `lib/pos-order-line.ts` | **Ported, verified**: a negative PoS quantity or no sale line keeps the super quantity; otherwise the sale line remainder (`product_uom_qty - qty_delivered`) is converted sale line UoM to product UoM without rounding, clamped at zero and capped by the PoS quantity. The super call is the caller's `fallbackQty`. Odoo cases: `test_settle_partially_delivered_order_only_ships_the_remainder` (`tests/test_pos_sale_flow.py:118`), `test_settle_fully_delivered_order_ships_nothing` (`:133`). Evidence: `tests/pos-order-line.test.ts`, 5 tests. |
| `_compute_qty_delivered` | `17-49` | `computePosLinesQtyDelivered` in `lib/pos-order-line.ts` | **Ported, verified** for the extension: only paid or done orders are recomputed, no done outgoing picking zeroes the lines, no shipping date counts `_get_qty_to_move`, a non-consu line counts zero, and a consu line shares the done move quantity per product with Odoo's falsy-zero remainder fallback and its remainder map shared across orders. The super compute and the field assignments are the caller's. Evidence: `tests/pos-order-line.test.ts`, 8 tests. |
| `_launch_stock_rule_from_pos_order_lines` | `51-55` | `selectCancellableMoveIds` in `lib/pos-order-line.ts` | **Ported, verified** for the move filter: moves whose state is not `cancel` or `done` are selected. The rollup of original moves, the browse, `_action_cancel` and the super procurement launch are the caller's. Evidence: `tests/pos-order-line.test.ts`. |

### `pos.order` (`models/pos_order.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `sync_from_ui` | `9-59` | `computeExpectedQtyToShipLater`, `computeQtyDeliveredForDemand`, `computeNewDemandQty`, `planWaitingPickingSync` in `lib/pos-order.ts` | **Ported, verified** for the decisions: the expected ship-later quantity is summed p2s only when the PoS pickings exist and are all confirmed or assigned and the product is not a service; the demand delivered quantity is the max with the current one; the new demand is the ordered minus delivered quantity, clamped at zero when the move UoM compares it as zero or negative; a waiting picking is cancelled when all its move quantities are zero in their own UoM rounding, otherwise assigned. The sync writes, the `qty_delivered` flush, the move demand writes, the `compute_uom_qty` conversion, the picking actions and the sale order confirmation are the caller's. Evidence: `tests/pos-order.test.ts`, 12 tests. |
| `_force_create_picking_real_time` | `61-63` | `shouldForceCreatePickingRealTime` in `lib/pos-order.ts` | **Ported, verified**: the base decision wins, and any PoS line from a sale order forces the real-time picking. Evidence: `tests/pos-order.test.ts`, 2 tests. |

### `sale.order` and `sale.order.line` (`models/sale_order.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `sale.order._load_pos_data_fields` | `9-11` | `computeSaleOrderPosDataFields` in `lib/sale-order.ts` | **Ported, verified**: `picking_ids` is appended after the dependency fields without mutating the input. Loading the data is the caller's. Evidence: `tests/sale-order.test.ts`, 2 tests. |
| `sale.order.line._compute_qty_delivered` | `17-19` | none | **Out of scope**: it only calls super(); the arithmetic is in `_prepare_qty_delivered`. |
| `_prepare_qty_delivered` | `21-50` | `computePosLineQty`, `computeSaleLinePosDeliveredQty` in `lib/sale-order-line.ts` | **Ported, verified** for what the addon adds to one sale line: a positive PoS line counts its delivered quantity while a refund counts its own negative quantity; service products add nothing; cancelled and draft PoS orders are filtered; and each group (PoS lines, then their refunds) is summed p2s only when its pickings exist and are all done. The `delivered_qties` map, the sudo and the picking resolution are the caller's. Evidence: `tests/sale-order-line.test.ts`, 8 tests. |
| `_get_qty_procurement` | `52-59` | `computeQtyProcurementExtension` in `lib/sale-order-line.ts` | **Ported, verified** for the added quantity: a downpayment adds nothing; settled PoS and refund lines are converted p2s and summed. The super quantity is the caller's. Evidence: `tests/sale-order-line.test.ts`, 4 tests. |
| `_get_read_converted_extra_items` | `61-81` | `computeReadConvertedLotItems` in `lib/sale-order-line.ts` | **Ported, verified** for lot and serial tracked lines: the move lines are ordered by picking then id, only the first picking is kept, `lot_names` omits lines without a lot and `lot_qty_by_name` sums the quantities per lot name; untracked lines add nothing. The search, its domain and the product moves are the caller's. Odoo case: `test_read_converted_lot_quantities_pick_then_deliver` (`tests/test_pos_sale_lot.py:70`). Evidence: `tests/sale-order-line.test.ts`, 4 tests. |

### `stock.picking` (`models/stock_picking.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_create_move_from_pos_order_lines` | `9-18` | `shouldUnreservePosLine` in `lib/stock-picking.ts` | **Ported, verified** for the line selection: a line without shipping date is unreserved when every move of its sale line pulls from the PoS configuration warehouse (an empty move list counts as no other warehouse). The move search, the unreserve write and the move creation are the caller's. Odoo case: `test_settle_order_unreserve_order_lines` (`tests/test_pos_sale_flow.py:207`). Evidence: `tests/stock-picking.test.ts`, 5 tests. |

### `sale.report` (`report/sale_report.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_select_pos_dict` | `8-16` | `computeCaseValueOrOne`, `computeUntaxedDeliveredAmount` in `lib/sale-report.ts` | **Ported, verified** for the arithmetic: a missing order rate is one, and `untaxed_delivered_amount` is zero without an account move, otherwise the summed price times delivered quantity divided by the minimum order rate and multiplied by the consolidation rate (a zero rate is the SQL division by zero and throws). The SQL object assembly, the table joins and the `warehouse_id` value are the caller's. Odoo cases: `test_warehouse` (`tests/test_pos_sale_report.py:31`) for the PoS warehouse on the report row, `test_qty_deliverd_qty_to_deliver_in_sales_report` (`:46`) for the report quantities. Evidence: `tests/sale-report.test.ts`, 5 tests. |
| `_groupby_pos_list` | `18-19` | `appendPosReportGroupby` in `lib/sale-report.ts` | **Ported, verified**: the picking type id is appended after the dependency columns without mutating the input, which is what groups the report by the PoS warehouse. Odoo case: `test_warehouse` (`tests/test_pos_sale_report.py:31`). Evidence: `tests/sale-report.test.ts`, 2 tests. |

### PoS frontend (`static/src/app/`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PosOrderline.setup` | `models/pos_order_line.js:4-14` | `resolveOrderShippingDate` in `lib/pos-order-line-model.ts` | **Ported, verified**: the linked sale order's shipping date overrides only when set, so a date already loaded from server data is kept otherwise. The patch and the model lifecycle are the caller's. Odoo cases in `static/tests/unit/scenarios/pos_sale_stock_flow.test.js`: `PosShipLaterNoDefault`, `PosSettleOrderShipLater`. Evidence: `tests/pos-store.test.ts`, 2 tests. |
| `PosStore.updateSOLines` | `services/pos_store.js:7-31` | `planLoadedLots` in `lib/pos-store.ts` | **Ported, verified** for the decisions: only a lot or serial product on a picking type that creates or uses lots, with lot names linked to the sale order, is concerned; the SN/Lots question is asked once (an unanswered question is reported so the caller asks and calls back with the answer); accepting maps every lot name to a pack lot line, discarding sets none. The dialog, the translations and `setPackLotLines` are the caller's. Odoo cases: `test_settle_order_with_lot`, `test_multiple_lots_sale_order_2`, `test_settle_groupable_lot_total_amount`. Evidence: `tests/pos-store.test.ts`, 5 tests. |
| `PosStore.splitSOLine` | `services/pos_store.js:32-86` | `planSplitSaleOrderLine` in `lib/pos-store.ts` | **Ported, verified** for the plan: only a lot tracked line with loaded lot names enters; the split lines that are lot tracked receive one lot each, consuming the lot quantities in order; an excess lot quantity creates a lot line, and a final quantity without lots creates a line without lot. The plan returns the `newLine.delete` flag, the lot assignments and the created lines (quantity, price unit, discount, lot); the model `create`, `setQuantity`, `setUnitPrice`, `setDiscount` and `setPackLotLines` calls are the caller's. Odoo cases: `test_import_lot_groupable_and_non_groupable`/`test_multiple_lots_sale_order_3` (expected quantities `[1, 1, 1]` and lots `[LOT-1, LOT-1, LOT-2]`), `test_settle_changed_price_with_lots` (price kept). Evidence: `tests/pos-store.test.ts`, 6 tests. |
| `PosStore.initLoadState` | `services/pos_store.js:87-93` | `initPosLoadState` in `lib/pos-store.ts` | **Ported, verified**: the super state is kept and both lot flags start false. Evidence: `tests/pos-store.test.ts`. |

## Gaps

- **Manifest metadata and assets**: `__manifest__.py` (`depends`, `auto_install`, the asset bundles) and the tour asset are metadata, not behavior; not ported.
- **Views**: `views/stock_template.xml` is a QWeb inheritance on the stock message body; not ported.
- **Storage fields**: the fields this addon reads and writes reside on models ported elsewhere or not at all (`pos.order.picking_ids`, `shipping_date`, `pos.order.line.sale_order_line_id`, `sale_order_origin_id`, `refund_orderline_ids`, `sale.order.pos_order_line_ids`); they are out of scope and the functions take their values as plain inputs.
- **ORM and DML bodies**: the full `sync_from_ui` body (browse, flush, move demand writes, picking cancel/assign, sale order confirmation), the procurement launch and cancel write of `_launch_stock_rule_from_pos_order_lines`, the unreserve and move creation of `_create_move_from_pos_order_lines`, and the SQL assembly of the sale report are the caller's. Only their decisions are ported.
- **Browser services**: the SN/Lots dialog, translations, `PosStore` model access, the order line mutation methods and the super calls of `updateSOLines`/`splitSOLine` are not ported.
- **Unported dependencies**: `pos_sale` and `pos_stock` are not ported in this repo. `_convert_qty` is represented by a from/to UoM pair (round false); `compute_uom_qty`, the picking flow and the PoS order lifecycle remain caller responsibilities.
- **Odoo test suites**: `tests/test_pos_sale_flow.py`, `tests/test_pos_sale_lot.py`, `tests/test_pos_sale_report.py` and the JS flow test assert ORM or browser state. Only the pure expectations they contain are cited per row; the integration tests themselves are not ported as unit tests.
