# Sale stock margin

Pure `sale_stock_margin` behavior lives in
`packages/addon-sale-stock-margin/lib/` and is exported from
`@odoo/addon-sale-stock-margin` through its root `index.ts`. The functions take
plain values: no recordsets, ORM compute trigger, database or translations.
Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/sale_stock_margin/` unless stated otherwise).

"Ported, verified" means the listed unit tests assert the behavior derived from
the cited source; it is not a differential claim against a running Odoo.

## Scope

`addons/sale_stock_margin/models/sale_order_line.py` (36 lines) declares a
single override, `_compute_purchase_price`; `__init__.py` only imports models,
and `__manifest__.py` declares `depends: ['sale_stock', 'sale_margin']` and
`auto_install: True`. Views, data, i18n and storage are absent from the addon.
`addon-sale-stock-margin` sits in Tier 6 of `.dependency-cruiser.cjs`: it
imports `@odoo/addon-sale-stock` (Tier 5), `@odoo/addon-stock-account` (Tier 4),
`@odoo/addon-uom` (Tier 1) and `@odoo/pkg-currency`.

## Seams

- **`addon-sale-stock`**: `has_valued_move_ids` (:16) is
  `hasValuedMoveIds(moveStates)`; `sale_order_line.py:452-453` is ported there.
- **`addon-stock-account`**: `_get_price_unit_delivery` (:21) is
  `computePriceUnitDelivery`; the caller resolves it from the `done` stock
  moves and passes the resulting unit price as `priceUnitFromDelivery`.
- **`addon-uom`**: `_compute_price` (:22, :28) is `computePrice`.
- **`pkg-currency`**: `_convert(..., round=False)` behind
  `_convert_to_sol_currency` (:29-32) is `convertUnrounded`; the caller supplies
  the `res.currency.rate` rows, the root company and the conversion day.

## Method mapping

| Odoo 20 method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `sale.order.line._compute_purchase_price` | `models/sale_order_line.py:11-36` | `computeSaleStockMarginPurchasePrice` | **Ported, verified** for the pure decision and arithmetic: no valued moves → delegate (:16-17); non-standard cost method → blend delivered valuation with `standard_price` of the undelivered quantity, using standard price when `qty_delivered <= 0`, clamping `qty_from_std_price` at 0, converting to the line UoM and SO currency (:18-32); standard cost / no category with `product_uom_qty == 0` and `qty_delivered` → delegate (:33-35); otherwise keep the existing value. Evidence: `tests/purchase-price.test.ts` (15 tests) and the expectations from `tests/test_sale_stock_margin.py` in `tests/margin-expectations.test.ts` and `tests/delivery-and-avco.test.ts` (10 tests), covering `test_sale_stock_margin_1..6`, `test_so_and_multicurrency`, `test_so_and_multicompany`, `test_purchase_price_changes`, `test_add_product_on_delivery_price_unit_on_sale`, `test_add_standard_product_on_delivery_cost_on_sale_order`, `test_add_avco_product_on_delivery_cost_on_sale_order`, `test_avco_different_uom`, `test_avco_calc`, `test_avco_zero_quantity`, `test_dropship_fifo_purchase_price`, `test_fifo_return_and_redelivery_purchase_price`. |
| `sale.order.line._compute_purchase_price` `@api.depends` | `models/sale_order_line.py:10` | none | **Out of scope**: ORM compute trigger on `move_ids`, `move_ids.value` and `move_ids.picking_id.state`. |
| `sale.order.line.has_valued_move_ids` (call site) | `:16`; `sale_stock/models/sale_order_line.py:452-453` | `@odoo/addon-sale-stock.hasValuedMoveIds` | **Ported, verified** as a seam: `move.state not in ('cancel', 'draft')`. Evidence: `tests/purchase-price.test.ts` (draft/cancel/empty move states). Not re-ported here. |
| `product.uom_id._compute_price(price_unit_from_delivery, product.uom_id)` | `:22` | none (identity) | **Ported, verified** as a no-op: source and target are both `line.product_id.uom_id`, so `uom_uom.py:192-198` returns `price` unchanged. Exercised by all delivery-blend tests. |
| `stock.move._get_price_unit_delivery` (call site) | `:21`; `stock_account/models/stock_move.py:935-953` | `priceUnitFromDelivery` input (resolved by the caller via `@odoo/addon-stock-account.computePriceUnitDelivery`) | **Gap** for the move-to-price resolution: this addon contributes only the filter to `done` moves and the `qty_delivered > 0` guard, both **Ported, verified**. Composition shown in `tests/delivery-and-avco.test.ts`. |
| `sale.order.line._convert_to_sol_currency` (call site) | `:29-32`; `sale/models/sale_order_line.py:2224-2240` | `convertToSolCurrency` | **Ported, verified**: no conversion when either currency is missing or both are equal; otherwise `currency._convert(..., round=False)` via `convertUnrounded`. Evidence: `tests/purchase-price.test.ts` (multicurrency, multicompany and missing/equal currency cases). |
| `super(SaleOrderLine, ...)._compute_purchase_price()` | `:36`; `sale_margin/models/sale_order_line.py:32-46` | none | **Gap**: no `sale_margin` port exists yet. The decision's `kind: 'delegate'` marks lines put in `line_ids_to_pass` for the caller's super compute. |
| `tests/test_sale_stock_margin.py` | `:84-732` | `tests/margin-expectations.test.ts`, `tests/delivery-and-avco.test.ts` | Pure expectations ported where they assert purchase price, margin and margin percent; picking validation, backorder wizard, valuation layers and DML remain out of scope. |

## Gaps

- **Super compute (`sale_margin`)**: `purchase_price` for delegated lines, plus
  `margin`, `margin_percent`, `_get_subtotal`, `_get_product_qty`,
  `_onchange_margin`, `_onchange_margin_percent` and `_set_price_incl_taxes`
  are not part of `sale_stock_margin` and have no package. The test suite
  reproduces only the `sale_margin` margin arithmetic as test-local helpers to
  assert Odoo's expectations.
- **ORM and storage**: `@api.depends`, `with_company`, company-dependent reads
  of `product.standard_price`, `line_ids_to_pass` recordset browsing, and
  writes to `line.purchase_price` stay with the caller. The `'keep'` decision
  records the case where Odoo neither assigns nor delegates a line.
- **Move valuation**: `has_valued_move_ids`, `done`-move filtering,
  `_get_price_unit_delivery(product=product)`, dropshipped/returned move
  classification, FIFO/AVCO layer replay and stock return pickings are handled
  by `@odoo/addon-sale-stock`, `@odoo/addon-stock-account` and the caller.
- **Currency rate selection**: `_convert_to_sol_currency` resolution of
  `line.currency_id or line.order_id.currency_id`, `order_id.date_order`,
  `company_id` and `res.currency.rate` rows stays with the caller; the port
  starts from canonical currency ids, root company, day and rate rows.
- **Related Odoo test outside this addon's scope**:
  `test_reduce_ordered_quantity_after_delivery`
  (`tests/test_sale_stock_margin.py:704-716`) asserts a `UserError` from
  `sale_stock`'s quantity-below-delivered check, already ported as
  `isLineQuantityBelowDelivered` in `@odoo/addon-sale-stock`.
- **Unknown**: multi-company `product.cost_currency_id` behavior for
  company-dependent `standard_price` beyond `test_so_and_multicompany` is not
  compared against a running Odoo.