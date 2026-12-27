# POS repair bridge

## Scope

Odoo 20 `pos_repair` links Point of Sale and Repairs
(`depends: ['pos_stock', 'repair']`, `auto_install: True`). It prevents POS
from creating duplicate stock moves for repair-linked sale order lines and makes
repair sale order lines load/settle with their full quantity in POS.

This slice adds `packages/addon-pos-repair`, a deep module with one root entry
point, `index.ts`, and `lib/` private. It sits in tier 6 of
`.dependency-cruiser.cjs`. It declares no workspace dependencies because it
imports no other package; the Odoo manifest deps are `pos_stock` and `repair`
(neither exists as a package in this repo at this pin). Tests import the
package through its root entry only.

Out of scope: the `is_repair_line` field storage/compute wiring, ORM
`sudo()` access, the POS/stock move creation flow and its super call, the OWL
store patch registration, views/data/i18n/manifest, and the frontend tour.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_repair/` unless stated otherwise).

"Ported" means the pure body is in `addon-pos-repair` and unit-tested; it does
not mean the ORM wiring, POS runtime or frontend is ported.

## Method mapping

### `sale.order.line` (`models/sale_order_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `is_repair_line` field | `8` | `computeIsRepairLine` | **Partially ported**: the Boolean compute result is ported. The field declaration/storage is out of scope. Evidence: `tests/sale-order-line.test.ts`. |
| `_compute_is_repair_line` | `10-14` | `computeIsRepairLine` | **Ported**: true when any linked stock move has a repair (`move_ids.filtered(lambda m: m.repair_id)`). The `sudo()` read and ORM dependency wiring are the caller's. Evidence: `tests/sale-order-line.test.ts`, 4 tests. |
| `_load_pos_data_fields` | `16-20` | `saleOrderLinePosLoadFields` | **Ported**: appends `is_repair_line` to the super field list. Evidence: `tests/sale-order-line.test.ts`, 3 tests. |

### `stock.picking` (`models/stock_picking.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_create_move_from_pos_order_lines` | `9-10` | `filterPosOrderLinesForStockMoves` | **Partially ported**: the line filter is ported. The method keeps lines with no sale order line or whose sale order line is not a repair line, then delegates to super; only the filter decision is ported and the super/move creation is the caller's. Evidence: `tests/stock-picking.test.ts`, 5 tests. |

### POS store patch (`static/src/overrides/pos_store.js`)

| Odoo 20 function | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `getConvertedQuantityFromSaleOrderline` | `8-15` | `computeConvertedQuantityFromSaleOrderLine` | **Ported** as a pure decision: a repair line returns `product_uom_qty` (full quantity, including discount/quotation repair lines); a non-repair line returns `product_uom_qty - qty_invoiced`, matching the pos_sale super formula. Evidence: `tests/pos-store.test.ts`, 4 tests. |

## Unknown

- `pos_repair` ships no Python unit test at the pin; its only automated test is
  a frontend tour (`tests/test_frontend.py`, `static/tests/tours/pos_repair_tour.js`)
  that settles a repair sale order in POS and asserts no extra stock moves were
  created. The tour was not run here.
- The Odoo JS override patches a method provided by `pos_sale`'s POS store
  (`getConvertedQuantityFromSaleOrderline`), while `pos_repair`'s manifest does
  not declare `pos_sale`; the runtime coupling is real in Odoo's asset loading
  but is not modeled as a package dependency here.
- ORM compute/storage wiring, `sudo()` access behavior, the actual
  `_create_move_from_pos_order_lines` super call and stock move creation, and
  the full POS+repair settlement flow are not verified against a running Odoo.

## Intentional differences

- The port returns pure decisions (a boolean, a filtered list, a quantity)
  instead of mutating ORM records or patching a live POS store.
- Odoo's empty many2one / missing id is represented as `null`/`undefined`
  (`MaybeId`), not `False`.
- The non-repair quantity fallback is encoded as `productUomQty - qtyInvoiced`
  (the pos_sale formula) inside the pure function rather than calling into
  `addon-pos-sale`; this keeps the module dependency-free but freezes that
  formula at the pinned source.

Evidence: `odoo-old/addons/pos_repair/__manifest__.py`,
`odoo-old/addons/pos_repair/models/sale_order_line.py`,
`odoo-old/addons/pos_repair/models/stock_picking.py`,
`odoo-old/addons/pos_repair/static/src/overrides/pos_store.js`,
`odoo-old/addons/pos_repair/tests/test_frontend.py`,
`odoo-old/addons/pos_repair/static/tests/tours/pos_repair_tour.js`, and the
tests under `packages/addon-pos-repair/tests/`.
