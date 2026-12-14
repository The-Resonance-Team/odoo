# Stock account valuation

Pure `stock_account` valuation behavior lives in
`packages/addon-stock-account/lib/` and is exported from
`@odoo/addon-stock-account`. The functions take plain values: no ORM,
recordset, database or translation. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`
(`odoo/addons/stock_account/models/` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

## stock_quant.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Quant cost method | `_compute_cost_method` (`stock_quant.py:27-38`) | `computeCostMethod` in `lib/stock-quant.ts` | **Ported**: the category's `property_cost_method` wins when set, otherwise the company's method. Evidence: `tests/stock-quant.test.ts`, 2 tests. |
| Quant owner exclusion | `_should_exclude_for_valuation` (`stock_quant.py:38-47`) | `shouldExcludeOwnerFromValuation` in `lib/stock-quant.ts` | **Ported**: third-party owned (consigned) stock is excluded, stock owned by the company partner is not. Evidence: `tests/stock-quant.test.ts`, 3 tests, after `test_stockvaluation.py:3574-3585`. |
| Quant value | `_compute_value` (`stock_quant.py:48-66`) | `computeQuantValue` in `lib/stock-quant.ts` | **Ported** for the valuation decision and arithmetic: unvalued location, consigned owner, zero quantity and zero valued quantity give 0; otherwise `quantity * value / valued quantity`, from the lot when lot-valuated and from the product otherwise. Gap: the valued quantity and total value are caller-supplied (`_with_valuation_context`, lot/product searches); the `fetch` and the `_read_group` value aggregations (`:68-78`) are out of scope. Evidence: `tests/stock-quant.test.ts`, 9 tests. |

## stock_move.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Move line direction | `_get_in_move_lines` (`stock_move.py:749-767`), `_get_out_move_lines` (`:779-797`) | `hasInMoveLines`, `hasOutMoveLines` in `lib/stock-move-direction.ts` | **Ported**: a picked, non-consigned line entering (unvalued source, valued destination) or leaving (valued source, unvalued destination) the company. Gap: the caller resolves per-line location valuation, picked and owner exclusion, and applies any lot filter. Evidence: `tests/stock-move-direction.test.ts`, 4 tests, after `test_move_in_or_out` (`test_stockvaluation.py:1935-2017`). |
| In/out direction computes | `_compute_is_in` (`:87-93`), `_is_in` (`:769-777`), `_compute_is_out` (`:95-101`), `_is_out` (`:799-807`) | `computeIsIn`, `computeIsOut` in `lib/stock-move-direction.ts` | **Ported**: only a done move can be in or out; a returned dropship is not incoming and a dropship is not outgoing. Evidence: `tests/stock-move-direction.test.ts`, 4 tests. |
| Dropship checks | `_is_dropshipped` (`:809-818`), `_is_dropshipped_returned` (`:820-829`), `_compute_is_dropship` (`:103-109`) | `isDropshipped`, `isDropshippedReturned`, `computeIsDropship` in `lib/stock-move-direction.ts` | **Ported**: supplier (or company-less transit) to customer (or company-less transit) and its mirror; the field is only set on done moves. Evidence: `tests/stock-move-direction.test.ts`, 6 tests. |
| Valued flag | `_compute_is_valued` (`:111-114`) | `computeIsValued` in `lib/stock-move-direction.ts` | **Ported**: in or out. Evidence: `tests/stock-move-direction.test.ts`, 1 test. |
| Account move decision | `_should_create_account_move` (`:882-890`) | `shouldCreateAccountMove` in `lib/stock-move-direction.ts` | **Ported**: storable, valued, real-time, non-zero quantity and at least one valuation account. Evidence: `tests/stock-move-direction.test.ts`, 5 tests. |
| Partner restriction | `_should_exclude_for_valuation` (`:892-898`) | `shouldExcludeRestrictedPartnerFromValuation` in `lib/stock-move-direction.ts` | **Ported**: a restriction to a partner other than the company partner excludes the move. Evidence: `tests/stock-move-direction.test.ts`, 2 tests. No Odoo test covers `restrict_partner_id`; `test_standard_perpetual_1` (`test_stockvaluation.py:1710-1732`) exercises the move-line `owner_id` exclusion instead. |
| Returned move | `_is_returned` (`:900-906`) | `isReturned` in `lib/stock-move-direction.ts` | **Ported**: incoming from a customer, outgoing to a supplier, otherwise the picking return link. Evidence: `tests/stock-move-direction.test.ts`, 3 tests. |
| Remaining value | `_compute_remaining_value` (`:164-174`) | `computeRemainingValue` in `lib/stock-move-value.ts` | **Ported**: outgoing moves keep 0; FIFO prorates the value by the remaining quantity; other methods use the standard price. Evidence: `tests/stock-move-value.test.ts`, 5 tests, after `test_scrap_reception_valuation` (`test_stockvaluation.py:2959-2979`). |
| Valued quantity | `_get_valued_qty` (`:661-675`) | `computeValuedQty` in `lib/stock-account.ts` | **Ported**: done moves use the stored direction, non-done moves the recomputed direction, dropships the converted quantity (or the lot move lines); the signed flag negates outgoing quantities. Gap: the caller sums `quantity_product_uom` over the move lines and applies the lot filter. Evidence: `tests/stock-account.test.ts`, 8 tests. |
| Unit price | `_get_price_unit` (`:401-425`) | `computePriceUnit` in `lib/stock-account.ts` | **Ported** for the three quantity bases (signed valued quantity, consigned-inclusive moved quantity, consumable product quantity) and the kit product-price branch. Gap: the caller passes the product-UoM quantities and resolved move values. Evidence: `tests/stock-account.test.ts`, 10 tests, after `test_fifo_perpetual_1` (`test_stockvaluation.py:92-194`). |
| Value from returns | `_get_value_from_returns` (`:702-711`) | `getValueFromReturns` in `lib/stock-move-price.ts` | **Ported**: the origin's unit cost times the returned quantity, 0 when the origin quantity is zero, no contribution when the origin is not outgoing. Evidence: `tests/stock-move-value-parts.test.ts`, 3 tests. |
| Value from standard price | `_get_value_from_std_price` (`:713-729`) | `getValueFromStdPrice` in `lib/stock-move-price.ts` | **Ported**: forced price, then product price; a single lot on a lot-valuated product uses the lot price; a FIFO move without a price uses its own unit value. Evidence: `tests/stock-move-value-parts.test.ts`, 5 tests. |
| Value from previous company | `_get_value_from_previous_company` (`:731-741`) | `getValueFromPreviousCompany` in `lib/stock-move-price.ts` | **Ported**: only for a single origin move from another company, with the origin value inverted. Evidence: `tests/stock-move-value-parts.test.ts`, 4 tests. |
| Dropship and delivery price | `_get_price_unit_dropshipped` (`:955-959`), `_get_price_unit_delivery` (`:935-953`) | `computePriceUnitDropshipped`, `computePriceUnitDelivery` in `lib/stock-move-price.ts` | **Ported** for the weighted arithmetic: dropship value over quantity, and dropship plus regular outgoing value minus refunded returns. Gap: the subset unit prices are caller-supplied because each subset's `_get_price_unit` runs on its own moves. Evidence: `tests/stock-move-price.test.ts` (dropshipped, 2 tests) and `tests/stock-move-value-parts.test.ts` (delivery, 3 tests). |
| Value priority chain | `_get_value_data` (`:568-659`) | None | **Unknown**: the chain composes manual adjustments, invoices, production, quotations, returns, previous company and standard price, each an ORM hook (several are empty in stock_account itself). Only the pure return/standard/previous-company parts are ported. |
| Valuation replay and account moves | `_set_value` (`:427-563`), `_update_accounting_entries` (`:344-393`), `_create_account_move` (`:258-292`) | None | **Out of scope**: ORM writes, product.value history, account move creation and lock dates. |

## product.py (ProductTemplate / ProductProduct)

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Lot valuation flag | `_compute_lot_valuated` (`product.py:30-34`) | `computeLotValuated` in `lib/product-value.ts` | **Ported**: only lot/serial tracking keeps the flag, any other tracking forces it false. Evidence: `tests/product-value.test.ts`, 2 tests. |
| Product value | `_compute_value` (`:99-186`) | `computeProductAvgCost` in `lib/product-value.ts`, `applyWarehouseRatio` in `lib/valuation.ts` | **Partial**: the average cost (`:184`, total value per valuation quantity, standard price fallback) and the warehouse value branch (`:152-158`, `:177`) are ported. **Unknown**: the lot grouping, the cost-method dispatch, the multi-company currency conversion and the `_run_*` calls. Evidence: `tests/product-value.test.ts` (2 tests) and `tests/valuation.test.ts` (1 test), after `test_change_cost_method_2` (`test_stockvaluation.py:1813-1843`). |
| Standard cost run | `_run_standard` (`:342-377`) | `runStandard` in `lib/product-value.ts` | **Ported** for the non-correction branch: price and quantity times price. **Out of scope**: the correction replay over product.value history and the account entries (`:360-377`). Evidence: `tests/product-value.test.ts`, 2 tests. |
| AVCO run | `_run_avco` (`:378-514`) | `replayAverageCost` in `lib/product-cost.ts`, `applyAvcoMove`/`runAvco` in `lib/valuation.ts` | **Ported** for the move loop: in-moves average into positive stock and set the unit cost on non-positive stock, out-moves leave at the average. **Out of scope**: the product.value history, the batch search and the correction branch. Evidence: `tests/product-cost.test.ts`, 4 tests, after `test_average_perpetual_1` (`test_stockvaluation.py:937-1063`) and `test_average_cost_in_negative_quantity` (`:3402-3428`). |
| FIFO run | `_run_fifo` (`:516-560`) | `computeFifoValueFromStack` in `lib/product-value.ts` | **Partial**: the valuation loop over an already-gathered stack (negative on-hand at the last incoming price, first-layer proration, lot share) is ported. **Unknown**: `_get_fifo_stack` (`:671-730`) gathers moves with an ORM search; the correction replay is out of scope. Evidence: `tests/product-value.test.ts`, 5 tests. |
| FIFO consumption value | `_get_fifo_value` (`:632-669`) | `getFifoValue` in `lib/product-value.ts` | **Ported**: consume the stack bottom-up, extrapolate the rest at the last move unit price or the standard price. Evidence: `tests/product-value.test.ts`, 5 tests. |
| Standard price update | `_update_standard_price` (`:732-773`) | `computeStandardPriceUpdate`, `computeLotStandardPrice` in `lib/product-cost.ts` | **Ported** for the decision: standard keeps its price, FIFO takes value per quantity or the last incoming price, AVCO takes the replayed average, lot-valuated non-standard products take the average cost. Gap: the AVCO average and the last incoming price are caller-supplied. Evidence: `tests/product-cost.test.ts`, 6 tests, after `test_fifo_standard_price_upate_1` (`test_stockvaluation.py:841-847`). |
| Standard price change row | `_change_standard_price` (`:208-240`) | `computeStandardPriceChange` in `lib/product-cost.ts` | **Partial**: the skip decision (non-storable, FIFO, unchanged price) and the product.value row values are ported. **Out of scope**: the `product.value` create, the lot repricing and the description. Evidence: `tests/product-cost.test.ts`, 4 tests. |
| Stock move replay | `_correct_inventory_valuation` (`:242-268`) | None | **Unknown**: it searches moves and product.value history and replays the cost methods; no pure core is isolated here. |

## product_category

Odoo 20's `stock_account` ships no `models/product_category.py`: the
`product.category` extension lives in `product.py` (`ProductCategory`,
`:762-790`). The ticket names the file; the behavior below is the file's
content.

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Anglo-Saxon flag | `_compute_anglo_saxon_accounting` (`product.py:774-776`) | `computeAngloSaxonAccounting` in `lib/product-category.ts` | **Ported**: the category flag mirrors the company setting. Evidence: `tests/product-category.test.ts`, 1 test. |
| Cost method change | `ProductCategory.write` (`:777-790`) | `selectProductsForCostMethodChange`, `selectLotValuatedProducts` in `lib/product-category.ts` | **Partial**: the product selection for changed categories and the lot-valuated selection are ported. **Out of scope**: the revaluation replay, the standard price update and the lot repricing writes. Evidence: `tests/product-category.test.ts`, 3 tests, after `test_change_cost_method_1` (`test_stockvaluation.py:1782-1812`). |
| Template category write | `ProductTemplate.write` (`:36-80`, the `categ_id` selection at `:39-44`) | `selectProductsForTemplateCategoryChange` in `lib/product-category.ts` | **Partial**: the variant selection when the cost method differs is ported. **Out of scope**: the lot-enable check on quants, the product.value updates and the lot repricing. Evidence: `tests/product-category.test.ts`, 2 tests. |

## Intentional differences

- UoM identity is the canonical bigint id and factors are resolved floats
  (`@odoo/addon-uom`); the Product Unit precision is passed explicitly instead
  of being read from `decimal.precision`.
- Move lines, quants and products are plain values: the caller resolves the
  ORM searches, owner records and valuation contexts. Odoo compares some
  quantities with `uom.compare`/`is_zero`; those calls take the explicit
  Product Unit precision here.
- Python's `sum` over a recordset and PostgreSQL `numeric` aggregates are
  reproduced with IEEE doubles; a last-bit difference is possible and not
  claimed.
- The account move creation, the product.value history replay and the
  correction branches are not ported: they are ORM writes with no pure core.
