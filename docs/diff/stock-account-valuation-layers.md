# Stock account valuation layers and unit prices

Pure valuation arithmetic from the `stock_account` addon lives in
`packages/addon-stock-account/` and is exported from
`@odoo/addon-stock-account`, `@odoo/addon-stock-account/price-unit`,
`@odoo/addon-stock-account/stock-lot` and
`@odoo/addon-stock-account/product-value`. The functions take plain values: no
ORM, recordset, database or translation. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/stock_account/` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a
running Odoo.

## The stock.valuation.layer files named by the ticket

This Odoo 20 checkout has no `stock_valuation_layer.py` and no
`stock_valuation_layer_helpers.py`: `find /home/xiro/workspace/odoo-rewrite/odoo-old
-name 'stock_valuation_layer*.py'` returns nothing, and
`addons/stock_account/models/__init__.py` imports `product_value`, not a
valuation-layer model. A grep for `stock.valuation.layer`/`StockValuationLayer`
only finds comments and tests (`stock_lot.py`, `test_stockvaluation.py`,
`account_move.py`, `sale_stock/tests/test_anglo_saxon_valuation.py`). In Odoo 20
the valuation layer is the `stock.move.value` field plus the
`product.value` history model, and the FIFO/AVCO runs live on
`product.product` (`product.py`). This slice ports those computes.

## Ported behavior

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| AVCO running average per move | `_run_avco` in/out loop (`product.py:474-508`) | `applyAvcoMove`, `runAvco` in `lib/valuation.ts` | **Ported** for the arithmetic. Gaps: opening balance from `product.value`, correction replay, batch fetching and the `stock.move.value` writes are not ported. Evidence: `tests/valuation.test.ts`, 4 tests, after `test_stockvaluation.py::test_average_perpetual_1` and `test_lot_valuation.py::test_avco_lot_multi_in_out`, `test_lot_average_vacuum`. |
| FIFO value of a quantity | `_get_fifo_value` (`product.py:632-669`) | `getFifoValue` in `lib/product-value.ts` | **Ported**: consume oldest layers, extrapolate with the last unit price, fall back to the standard price, honor the remaining quantity on the first layer, prorate the lot branch. Gap: `_get_fifo_stack` (ORM search) supplies the stack. Evidence: `tests/product-value.test.ts`, 5 tests, after `test_stockvaluation.py::test_fifo_perpetual_1`. |
| FIFO out consumption | `_run_fifo` out branch (`product.py:602-624`) | `consumeFifoLayers` in `lib/fifo.ts` | **Ported** for the stack arithmetic and the negative-layer creation. Gap: the `move.value` write and accounting entries. Evidence: `tests/valuation.test.ts`, 3 tests, after `test_stockvaluation.py::test_fifo_perpetual_1` and `test_fifo_perpetual_2`. |
| FIFO shortage fill | `_run_fifo` in branch (`product.py:580-601`) | `fillFifoShortage` in `lib/fifo.ts` | **Ported** for the stack arithmetic; the out-move re-costing is returned as deltas instead of written. Gap: the incoming unit price is an input, while Odoo derives it from the incoming move (`move.value / full_in_qty`). Evidence: `tests/valuation.test.ts`, 2 tests, after the negative path of `test_stockvaluation.py::test_fifo_perpetual_1`. |
| Product average cost | `_compute_value` avg cost (`product.py:184`) | `computeProductAvgCost` in `lib/product-value.ts` | **Ported**. Evidence: `tests/product-value.test.ts`, 2 tests, after `test_lot_valuation.py::test_avco_lot_multi_in_out`. |
| Warehouse value ratio | `_compute_value` value branches (`product.py:152-155`, `:156-158`, applied at `:177`) | `applyWarehouseRatio` in `lib/valuation.ts` | **Ported**: a zero whole-company quantity takes the standard-price branch, otherwise the value is scaled by the warehouse share. Gap: the company/currency loop that resolves the quantities. Evidence: `tests/valuation.test.ts`, 1 test. |
| Remaining value of a move | `_compute_remaining_value` (`stock_move.py:164-174`) | `computeRemainingValue` in `lib/stock-move-value.ts` | **Ported**. Evidence: `tests/stock-move-value.test.ts`, 5 tests, and `tests/valuation.test.ts`, 1 test. |
| Quant value | `_compute_value` (`stock_quant.py:48-66`) | `computeQuantValue` in `lib/stock-quant.ts`, `computeQuantValueShare` in `lib/valuation.ts` | **Ported** for the proportional share. Gap: the valued-location/owner filtering. Evidence: `tests/stock-quant.test.ts`, 9 tests, and `tests/valuation.test.ts`, 1 test, after `test_lot_valuation.py::test_lot_normal_1`. |
| Lot total value and average cost | `_compute_value` (`stock_lot.py:24-64`) | `computeLotValue` in `lib/stock-lot.ts` | **Ported** for the per-lot branches. Gaps: the company loop, currency conversion (the caller passes a factor) and the `_run_avco`/`_run_fifo` calls. Evidence: `tests/stock-lot.test.ts`, 7 tests, after `test_lot_valuation.py::test_standard_lot_multi_in_out`, `test_avco_lot_multi_in_out`, `test_fifo_lot_multi_in_out`, `test_disable_lot_valuation`, `test_value_multicompanies`. |
| Lot standard price update | `_update_standard_price` (`stock_lot.py:83-97`) | `computeLotStandardPriceUpdate` in `lib/stock-lot.ts` | **Ported** for the branch decisions; the valuation runs are caller-supplied. Evidence: `tests/stock-lot.test.ts`, 3 tests, after `test_lot_valuation.py::test_change_standard_price` and `test_fifo_lot_valuated`. |
| Lot cost-change values | `_change_standard_price` (`stock_lot.py:99-128`) | `buildLotCostUpdate` in `lib/stock-lot.ts` | **Ported** for the `product.value` row values; `create`/writes are out of scope. Evidence: `tests/stock-lot.test.ts`, 2 tests, after `test_lot_valuation.py::test_change_lot_cost`. |
| Move price unit | `_get_price_unit` (`stock_move.py:401-425`) | `computePriceUnit` in `lib/stock-account.ts` | **Ported** including `include_consigned`, `include_consumable` and the kit product fallback. Gaps: the `ValidationError` becomes a plain `Error`; the UoM conversions are the caller's. Evidence: `tests/stock-account.test.ts`, 10 tests, after `test_stockvaluation.py::test_fifo_perpetual_1`. |
| Dropshipped price unit | `_get_price_unit_dropshipped` (`stock_move.py:955-959`) | `computePriceUnitDropshipped` in `lib/stock-move-price.ts` | **Ported**. Evidence: `tests/stock-move-price.test.ts`, 2 tests. |
| Delivery price unit | `_get_price_unit_delivery` (`stock_move.py:935-953`) | `computePriceUnitDelivery` in `lib/stock-move-price.ts` | **Ported**: weighted dropship/regular average, returns deducted; dropshipped returned moves count as dropship. Evidence: `tests/stock-move-value-parts.test.ts`, 3 tests, after `test_stockvaluationlayer.py::test_return_delivery_1`. |
| Value from standard price | `_get_value_from_std_price` (`stock_move.py:713-729`) | `getValueFromStdPrice` in `lib/stock-move-price.ts` | **Ported**. Evidence: `tests/stock-move-value-parts.test.ts`, 5 tests, after `test_lot_valuation.py::test_in_move_lot_valuated_standard_price` and `test_stockvaluation.py::test_fifo_standard_price_upate_*`. |
| Value from returns | `_get_value_from_returns` (`stock_move.py:702-711`) | `getValueFromReturns` in `lib/stock-move-price.ts` | **Ported** for the value; Odoo's empty valuation dict becomes a zero part. Evidence: `tests/stock-move-value-parts.test.ts`, 3 tests. |
| Value from previous company | `_get_value_from_previous_company` (`stock_move.py:731-741`) | `getValueFromPreviousCompany` in `lib/stock-move-price.ts` | **Ported** for the arithmetic. Gap: Odoo compares the origin recordset's company, the port takes the origin company id and the current company id; the quantity conversion is caller-supplied. Evidence: `tests/stock-move-value-parts.test.ts`, 4 tests. |
| COGS quantity | `_get_cogs_qty` (`account_move_line.py:67-72`) | `computeCogsQty` in `lib/cogs.ts` | **Ported**. Evidence: `tests/cogs.test.ts`, 2 tests. |
| COGS price unit | `_get_cogs_value` (`account_move_line.py:48-65`) | `computeCogsValue` in `lib/cogs.ts` | **Ported** for the decision tree. Gaps: `product._get_fifo_value` is resolved by the caller; a zero line quantity in the product UoM throws instead of Python's `ZeroDivisionError`. Evidence: `tests/cogs.test.ts`, 6 tests, after `test_stockvaluation.py::test_journal_entry_with_packaging_uom_cogs`. |
| Product value unit price and adjustment | `_compute_current_value_details` (`product_value.py:60-70`), `_compute_adjustment` (`product_value.py:82-89`) | `computeProductValuePriceUnit`, `computeProductValueAdjustment` in `lib/product-value.ts` | **Ported** for the numbers; the translated detail string is not built. Evidence: `tests/product-value.test.ts`, 4 tests, after `test_stockvaluation.py::test_product_value_details_computation_with_move_zero_quantity` and `test_lot_valuation.py::test_change_lot_cost`. |

## Intentional differences

- Monetary values are plain floats. Odoo's `Monetary` fields round to the
  currency precision at the field/storage layer, not inside these computes, so
  tests assert with `toBeCloseTo` where Odoo asserts a rounded amount.
- UoM conversion comes from `@odoo/addon-uom`. Odoo resolves
  `decimal.precision` itself; here the caller passes the Product Unit digits.
- Zero-quantity checks are exact number comparisons (`=== 0`) in the pure
  functions; Odoo checks `uom.uom.is_zero` with the UoM rounding. Callers pass
  already-rounded quantities.
- `_get_price_unit` raises `ValidationError` for a kit without a product; the
  port throws a plain `Error` with the same message.
- `fillFifoShortage` returns the out-move value deltas that Odoo writes
  directly; `consumeFifoLayers` marks the created negative layer with the out
  move id instead of mutating a recordset.
- `addon-stock-account` is tier 4, above `addon-account` and `addon-stock`
  (tier 3). It imports `@odoo/addon-account` for the `MoveType`/`MoveState`
  selections, `@odoo/addon-stock` for the `stock.move` state selection and
  `@odoo/addon-uom` for conversions.

## Unknown / not verified

- Full `_run_avco` / `_run_fifo` parity for correction-mode replays,
  multi-company contexts, lot-valuated products and opening `product.value`
  balances. Only the per-move arithmetic is ported and tested.
- PostgreSQL `numeric` aggregation versus IEEE double summation.
- Account move generation, COGS line posting, stock valuation reports, views,
  data and SQL are out of scope and not ported.
