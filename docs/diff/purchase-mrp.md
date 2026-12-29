# Purchase and MRP

Pure `purchase_mrp` behavior lives in `packages/addon-purchase-mrp/lib/` and is
exported from `@odoo/addon-purchase-mrp`. The functions take plain values: no
ORM, recordset, database or translation. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/purchase_mrp/` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

## Seams

- **`addon-mrp`** (`packages/addon-mrp`): `mrp.bom.explode` is `explodeBom`,
  and BoM/BoM-line fields are the `BomRef`/`BomLineRef` plain values.
  `mrp.bom._bom_find` and `mrp.bom.line._skip_bom_line` are caller-resolved.
- **`addon-uom`**: `_compute_quantity` is `computeQuantity`, `uom.round` is
  `roundProductUnit`, `uom.is_zero` is `isZeroProductUnit`, `uom.compare` is
  `compareProductUnit`, and `float_round`/`float_compare`/`float_is_zero`
  are the exported helpers. UoMs, factors and the 'Product Unit' precision are
  caller-resolved.
- **`pkg-tax`**: `tax_ids.compute_all` is `computeAll`; the caller resolves
  the tax records to `TaxInput` and the currency rounding.
- **`addon-stock`**: `stock.move._is_incoming`/`_is_outgoing` are resolved
  by the caller as `isIncoming`/`isOutgoing` booleans on the move facts.
- Currency conversion (`res.currency._convert`) and rounding are
  caller-supplied seams; `sellerinfo` selection (`product._select_seller`) and
  the report's parent BoM context are caller-resolved.
- Odoo's `super()` results (stock_account's `_get_cost_ratio`, purchase_stock's
  `_prepare_qty_received`/`_get_move_dests_initial_demand`, the mrp report base
  route info and availability) arrive as inputs; a `null` return means the
  caller keeps its own result.

## `models/mrp_bom.py`

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Component cost share constraint | `_check_bom_lines` (`:11-24`) | `checkComponentCostShares` in `lib/mrp-bom.ts` | **Ported, verified**: all-zero shares skip, a negative share fails, every variant's applicable non-optional lines must round to 0 or 100. Gaps: `super()._check_bom_lines()` is addon-mrp's `checkBomLines`, and `_skip_bom_line` is the caller's `appliesToVariantIds`. Evidence: `tests/mrp-bom-cost-share.test.ts`, 6 tests (Odoo cases: `test_anglo_saxon_valuation.py:576-695`, `test_purchase_mrp_flow.py:1169-1190`). |
| Last line rounding | `_round_last_line_done` (`:25-31`) | `roundLastLineDone` in `lib/mrp-bom.ts` | **Ported, verified**: the last entry absorbs `100 - sum(previous shares)`; an empty list stays empty. Evidence: `tests/mrp-bom-cost-share.test.ts`, 3 tests via the variant sequences and the empty case. |
| Cost share field | `cost_share` (`:36-39`) | None | **Out of scope**: storage field and its help text; its value is an input of `computeCostShare`. |
| Line cost share | `_get_cost_share` (`:41-58`) | `selectVariantBomLines`, `summarizeVariantBomLines`, `computeCostShare` in `lib/mrp-bom.ts` | **Ported, verified**: an explicit share is divided by 100; zero shares split evenly when no applicable line has a share and there is at least one line. Gap: the `bom_cost_share_cache` is caller memoization. Evidence: `tests/mrp-bom-cost-share.test.ts`, 4 tests (Odoo case: `test_anglo_saxon_valuation.py:883-970`). |
| BoM done values | `_prepare_bom_done_values` (`:60-63`) | `prepareBomDoneValues` in `lib/mrp-bom.ts` | **Ported, verified**: `bomCostShare` is added next to super()'s values. Evidence: `tests/mrp-bom-cost-share.test.ts`, 1 test. |
| Line done values | `_prepare_line_done_values` (`:65-68`) | `prepareLineDoneValues` in `lib/mrp-bom.ts` | **Ported, verified**: `lineCostShare` is added next to super()'s values. Evidence: `tests/mrp-bom-cost-share.test.ts`, 1 test. |
| Line cost share from the BoM chain | `_get_line_cost_share` (`:70-76`) | `computeLineCostShare` in `lib/mrp-bom.ts` | **Ported, verified**: the closest earlier `boms_done` entry of the BoM gives the parent share (default 100), multiplied by the line share; an empty line is 100. Evidence: `tests/mrp-bom-cost-share.test.ts`, 3 tests (Odoo case: `test_anglo_saxon_valuation.py:819-881` nested 40/60). |

## `models/mrp_production.py`

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Purchase order count | `purchase_order_count` (`:10-14`), `_compute_purchase_order_count` (`:15-18`) | `countPurchaseOrders` in `lib/mrp-production.ts` | **Ported, verified**: the length of the selected orders. Evidence: `tests/mrp-production.test.ts`, 1 test. |
| Purchase orders window action | `action_view_purchase_orders` (`:20-38`) | None | **Out of scope**: an `ir.actions.act_window` dict. |
| Document iterate key | `_get_document_iterate_key` (`:40-44`) | `computeDocumentIterateKey` in `lib/mrp-production.ts` | **Ported, verified**: super()'s key wins, otherwise created purchase lines give `created_purchase_line_ids`. Evidence: `tests/mrp-production.test.ts`, 3 tests. |
| Purchase orders of a production | `_get_purchase_orders` (`:46-56`) | `selectPurchaseOrderIds` in `lib/mrp-production.ts` | **Ported, verified**: orders of the raw moves' purchase lines plus MTSO reference lines (not cancelled, matching raw product, no raw-material production destination), deduplicated. Gaps: `_rollup_move_origs` is the caller's move list and Odoo's recordset ordering is modelled as encounter order. Evidence: `tests/mrp-production.test.ts`, 4 tests (Odoo case: `test_purchase_mrp_flow.py:1449-1478`). |
| Merge original links | `_prepare_merge_orig_links` (`:58-68`) | `prepareMergeOrigLinks` in `lib/mrp-production.ts` | **Ported, verified**: created purchase line ids accumulate per BoM line and become a `Command.set` or the empty list. Gaps: the base map is an input and set id order keeps insertion order (Odoo iterates a Python set). Evidence: `tests/mrp-production.test.ts`, 1 test. |

## `models/purchase.py`

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| MO source count | `mrp_production_count` (`:13-17`), `_compute_mrp_production_count` (`:18-21`) | `countMrpProductions` in `lib/purchase-order.ts` | **Ported, verified**: the length of the selected productions. Evidence: `tests/purchase-order.test.ts`, 1 test. |
| MO sources of an order | `_get_mrp_productions` (`:23-33`) | `selectMrpProductionIds` in `lib/purchase-order.ts` | **Ported, verified**: productions reached by the lines' destination moves plus MTSO productions whose raw components include a non-cancelled line product without a production destination, deduplicated. Gap: recordset ordering is modelled as encounter order. Evidence: `tests/purchase-order.test.ts`, 4 tests (Odoo case: `test_purchase_mrp_flow.py:1449-1478`). |
| MOs window action | `action_view_mrp_productions` (`:34-54`) | None | **Out of scope**: an `ir.actions.act_window` dict. |
| Kit quantities from moves | `_compute_kit_quantities_from_moves` (`:59-70`) | `computeKitQuantitiesFromMoves` in `lib/kit-quantities.ts` | **Ported, verified**: only done moves outside inventory count, the line quantity is converted to the kit BoM UoM (HALF-UP/UP at Product Unit) and the purchase filters apply. Gaps: `_is_incoming`/`_is_outgoing` are caller facts; the delegated mrp `_compute_kit_quantities` is inlined (see Gaps). Evidence: `tests/kit-quantities.test.ts`, 4 tests (Odoo case: `test_purchase_mrp_flow.py:876-934`). |
| Kit quantities of the kit explosion | mrp `stock.move._compute_kit_quantities` (`addons/mrp/models/stock_move.py:601-662`) | `computeKitQuantities` in `lib/kit-quantities.ts` | **Ported, verified** as a seam because addon-mrp does not expose it: per exploded component, processed quantity over quantity per kit gives a ratio; the kit quantity is the floor of the minimum; a missing component move is zero and services/optional lines are skipped. Evidence: `tests/kit-quantities.test.ts`, 5 tests (Odoo case: `test_purchase_mrp_flow.py:876-934`). |
| Received quantity of kits | `_prepare_qty_received` (`:72-90`) | `prepareQtyReceived` in `lib/purchase-order-line.ts` | **Ported, verified**: stock-move lines with moves that are not cancelled and whose product has a phantom BoM are received as kit quantities; the other lines keep super()'s quantities. Gaps: `_bom_find` is a caller map and super()'s quantities are an input. Evidence: `tests/kit-quantities.test.ts`, 1 test. |
| Production group on prepared moves | `_prepare_stock_moves` (`:92-100`) | `computeProductionGroupId` in `lib/purchase-order-line.ts` | **Ported, verified**: exactly one referenced production group is copied. Evidence: `tests/purchase-order-line.test.ts`, 1 test. |
| Kit component BoM lines on prepared moves | `_prepare_stock_moves` (`:101-109`) | `applyKitComponentBomLines` in `lib/purchase-order-line.ts` | **Ported, verified**: an exploded component product gets its BoM line id; others keep their values. Gap: the sale-line branch is dead in purchase_mrp because `_get_sale_order_line_product` returns false (sale_mrp is out of scope). Evidence: `tests/purchase-order-line.test.ts`, 2 tests. |
| Upstream documents | `_get_upstream_documents_and_responsibles` (`:111-112`) | `computeUpstreamDocuments` in `lib/purchase-order-line.ts` | **Ported, verified**: one entry with the order, its salesperson and the visited set. Evidence: `tests/purchase-order-line.test.ts`, 1 test. |
| Procurement quantity of a kit | `_get_qty_procurement` (`:114-123`) | `computeQtyProcurement` in `lib/purchase-order-line.ts` | **Ported, verified**: with a phantom BoM and the `previous_product_qty` context the previous quantity wins (0 when absent from the map), otherwise super()'s quantity. Evidence: `tests/purchase-order-line.test.ts`, 3 tests. |
| Initial demand of destination moves | `_get_move_dests_initial_demand` (`:125-130`) | `computeKitMoveDestsInitialDemand` in `lib/kit-quantities.ts` | **Ported, verified**: for a kit the moves are valued as kit quantities with every move incoming and none outgoing; `null` means no kit, so the caller uses purchase_stock's function. Evidence: `tests/kit-quantities.test.ts`, 2 tests. |
| Sale order line product hook | `_get_sale_order_line_product` (`:132-133`) | `getSaleOrderLineProduct` in `lib/purchase-order-line.ts` | **Ported, verified**: the purchase_mrp hook returns no product; sale_mrp overrides it and is out of scope. Evidence: `tests/purchase-order-line.test.ts`, 1 test. |

## `models/stock_move.py`

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Packaging UoM of kit components | `_compute_packaging_uom_id` (`:12-17`) | `computePackagingUomId` in `lib/stock-move.ts` | **Ported, verified**: a phantom BoM component keeps its own UoM, other moves keep super()'s packaging UoM. Evidence: `tests/stock-move.test.ts`, 2 tests (Odoo case: `test_purchase_mrp_flow.py:229-249`). |
| Kit cost ratio | `_get_cost_ratio` (`:19-44`) | `computeCostRatio` in `lib/stock-move.ts` | **Ported, verified** for the kit branch: phantom line, purchase product different from the move product, non-zero product UoM quantity, active moves of the same line (not cancelled, other picking, same BoM line, same share at six digits), purchased quantity scaling and the share/quantity formula. Gap: the stock_account ratio behind `super()` is not ported; `null` says to use it. Evidence: `tests/stock-move.test.ts`, 5 tests (Odoo case: `test_purchase_mrp_flow.py:1015-1081`). |
| Bill value of kit components | `_get_value_from_bill` (`:46-50`) | `applyKitCostShareToBillValue` in `lib/stock-move.ts` | **Ported, verified**: a kit component's value is weighted by its share, other moves keep super()'s value. Evidence: `tests/stock-move.test.ts`, 1 test. |
| Bill quantity of kit components | `_get_quantity_from_bill` (`:52-56`) | `computeQuantityFromBill` in `lib/stock-move.ts` | **Ported, verified**: a kit component converts the bill line quantity to its product UoM, other moves keep super()'s quantity. Evidence: `tests/stock-move.test.ts`, 1 test. |
| Phantom move values | `_prepare_phantom_move_values` (`:58-62`) | `applyPurchaseLineToPhantomValues` in `lib/stock-move.ts` | **Ported, verified**: the purchase line is copied when there is one. Evidence: `tests/stock-move.test.ts`, 1 test. |
| Merged move fields | `_merge_moves_fields` (`:64-68`) | `applyMergedCostShare` in `lib/stock-move.ts` | **Ported, verified**: unless `merge_extra`, the merged cost share is the sum of the merged shares. Evidence: `tests/stock-move.test.ts`, 1 test (Odoo case: nested backorder merge `test_anglo_saxon_valuation.py:819-881`). |

## `models/stock_rule.py`

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Vendor notification recipients | `_notify_responsible` (`:8-13`) | `planVendorNotification` in `lib/stock-rule.ts` | **Ported, verified** for the selection: origin orders come from the procurement group's productions, and the product responsible plus the production users' partners are notified, deduplicated. Gap: `_post_vendor_notification` (message posting) is not ported. Evidence: `tests/stock-rule.test.ts`, 4 tests. |

## `report/mrp_report_bom_structure.py`

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Buy route info | `_format_route_info` (`:10-34`) | `computeBuyRouteInfo` in `lib/report-bom-structure.ts` | **Ported, verified** for the buy branch: seller (falling back to the no-quantity selection), lead time including purchase days, minimum-quantity alert in the seller UoM and the checked quantity; `null` keeps super()'s route info. Gaps: `_select_seller`, the parent BoM company days and super()'s route info are caller inputs. Evidence: `tests/report-bom-structure.test.ts`, 5 tests (Odoo case: `test_purchase_mrp_flow.py:936-1014`). |
| Resupply rules | `_is_resupply_rules` (`:36-38`) | `isResupplyRules` in `lib/report-bom-structure.ts` | **Ported, verified**: super()'s decision or any buy rule. Evidence: `tests/report-bom-structure.test.ts`, 1 test. |
| Buy route predicate | `_is_buy_route` (`:40-42`) | `isBuyRoute` in `lib/report-bom-structure.ts` | **Ported, verified**: a buy rule and at least one seller. Evidence: `tests/report-bom-structure.test.ts`, 1 test. |
| Resupply availability | `_get_resupply_availability` (`:44-48`) | `computeResupplyAvailability` in `lib/report-bom-structure.ts` | **Ported, verified**: a buy route is expected after the supplier delay; other routes keep super()'s availability. Odoo's tuple is modelled as `{ state, delay }`. Evidence: `tests/report-bom-structure.test.ts`, 2 tests. |

## `report/mrp_report_mo_overview.py`

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Extra replenishments | `_get_extra_replenishments` (`:10-33`) | `computeExtraReplenishments` in `lib/report-mo-overview.ts` | **Ported, verified** for the allocation: each destination move to a production consumes the line quantity (converted to the line UoM, capped), and the remainder becomes one unlinked entry. Gaps: the PO line search domain/order and `_rollup_move_dests` are caller inputs. Evidence: `tests/report-mo-overview.test.ts`, 4 tests. |
| Extra replenishment values | `_format_extra_replenishment` (`:35-44`) | `formatExtraReplenishment` in `lib/report-mo-overview.ts` | **Ported, verified**: the `purchase.order` entry with order, cost, quantity, UoM and optional production. Evidence: `tests/report-mo-overview.test.ts`, 2 tests. |
| Replenishment receipt date | `_get_replenishment_receipt` (`:46-54`) | `computeReplenishmentReceipt` in `lib/report-mo-overview.ts` | **Ported, verified** for the purchase branch: unconfirmed is estimated at `date_planned`; confirmed is expected at the latest open picking date, or `date_planned`. Gaps: `_format_receipt_date`'s translated display and decorator are caller-side, the super() receipt is an input. Evidence: `tests/report-mo-overview.test.ts`, 4 tests. |
| Seller resupply guard | `_get_resupply_data` (`:56-62`) | `shouldUseSellerResupply` in `lib/report-mo-overview-cost.ts` | **Ported, verified**: a buy rule, sellers and a selected seller. Gap: super()'s resupply data is the caller's. Evidence: `tests/report-mo-overview-cost.test.ts`, 1 test. |
| Seller resupply data | `_get_seller_resupply_data` (`:64-69`) | `computeSellerResupplyData` in `lib/report-mo-overview-cost.ts` | **Ported, verified**: delay plus rules delay, price times the quantity in the seller UoM, currency. Evidence: `tests/report-mo-overview-cost.test.ts`, 1 test. |
| Incoming document done | `_is_doc_in_done` (`:71-74`) | `isDocInDone` in `lib/report-mo-overview-cost.ts` | **Ported, verified**: a confirmed purchase order whose line moves are all done or cancelled; other documents keep super()'s decision. Evidence: `tests/report-mo-overview-cost.test.ts`, 2 tests. |
| Move origin | `_get_origin` (`:76-79`) | `selectPurchaseOrigin` in `lib/report-mo-overview-cost.ts` | **Ported, verified**: a purchase line's order is the origin; `null` means the caller resolves super()'s origin. Evidence: `tests/report-mo-overview-cost.test.ts`, 1 test. |
| Replenishment MO cost | `_get_replenishment_mo_cost` (`:81-87`) | `computeReplenishmentMoCost` in `lib/report-mo-overview-cost.ts` | **Ported, verified** for the purchase branch: PO price at the received quantity, converted to the target currency and rounded. Gaps: currency conversion and rounding are caller seams, super()'s cost is an input. Evidence: `tests/report-mo-overview-cost.test.ts`, 2 tests. |
| PO line price | `_calculate_po_price` (`:89-97`) | `computePoPrice` in `lib/report-mo-overview-cost.ts` | **Ported, verified**: `compute_all` with `round_globally` and the currency rounding, taking `total_void` (untaxed, not tax included). Evidence: `tests/report-mo-overview-cost.test.ts`, 1 test. |

## Gaps

- **Storage, views, security, data and translations** (`cost_share`,
  `purchase_order_count`, `mrp_production_count`, XML views, access CSV, demo
  data, `i18n/`): out of scope. The pure decisions behind the computes are
  ported; the fields and UI stay with the caller.
- **Action dictionaries** (`action_view_purchase_orders`,
  `action_view_mrp_productions`): out of scope.
- **`stock.move._compute_kit_quantities`** (mrp): inlined in this package
  because addon-mrp does not expose it. When addon-mrp ports it, this package
  should delegate instead of duplicating the algorithm.
- **`_post_vendor_notification`** (stock_rule): the mail posting is not
  ported; only the recipients are computed.
- **`super()` chains**: stock_account's `_get_cost_ratio`, purchase_stock's
  `_prepare_qty_received` and `_get_move_dests_initial_demand`, the mrp report
  base route info/availability/receipt and `_format_receipt_date`'s translated
  display are caller inputs or out of scope; their ledgers own them.
- **Resolvers**: `_bom_find`, `_skip_bom_line`, `_select_seller`,
  `_is_incoming`/`_is_outgoing`, `_rollup_move_origs`, `_rollup_move_dests`,
  currency conversion, tax records and `previous_product_qty` context are
  caller-resolved plain values.
- **Odoo integration tests** under `addons/purchase_mrp/tests` assert flows
  through recordsets (receipts, backorders, valuation layers, accounting). Only
  their pure expectations are ported (cost shares, kit quantities, route
  alerts); the rest is covered by the gaps above.
