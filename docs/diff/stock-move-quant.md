# Stock move and quant behavior

Pure `stock.move` and `stock.quant` behavior lives in
`packages/addon-stock/lib/` and is exported from `@odoo/addon-stock`. The
functions take plain values: no ORM, recordset, database or translation. Odoo
references are to the pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`
(`odoo/addons/stock/models/` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Quantity in product UoM | `_compute_quantity_product_uom` (`stock_move.py:264-268`) | `computeQuantityProductUom` in `lib/stock-move.ts` | **Ported**. Converts the move quantity from the move UoM to the product UoM with `rounding_method='HALF-UP'` at the Product Unit precision. Evidence: `tests/stock-move.test.ts`, 4 tests. |
| Move quantity from move lines | `_quantity_sml` (`stock_move.py:428-434`), `_compute_quantity` (`stock_move.py:434-465`) | `computeMoveQuantity` in `lib/stock-move.ts` | **Ported** for the pure summation, both branches: the onchange branch converts each line with `round=False`, the stored branch groups by UoM first. Gap: the SQL `_read_group` and `defaultdict(float)` are reproduced from in-memory line values; PostgreSQL sums `numeric` exactly while this port adds IEEE doubles in input order, so a last-bit difference inside a group is possible and not claimed. The inverse `_set_quantity` (`:467-507`) is out of scope. Evidence: `tests/stock-move.test.ts`, 6 tests. |
| Product availability | `_compute_product_availability` (`stock_move.py:515-527`) | `computeProductAvailability` in `lib/stock-move.ts` | **Ported** for the field decision: a done move reports `product_qty`, otherwise the minimum of `product_qty` and total availability, or 0 without a product. Gap: the caller resolves total availability, including reserved quantities; `stock.quant._get_available_quantity` (`stock_quant.py:833-873`) is ported as `getAvailableQuantity` in `lib/stock-reservation-quant.ts` (see [stock reservation](stock-reservation.md)), while the quant gather/search over locations, lots, packages and owners stays caller-supplied. Evidence: `tests/stock-move.test.ts`, 6 tests, after `test_move.py:1825-1863` (`test_availability_1`, `test_availability_2`). |
| Quant available quantity | `_compute_available_quantity` (`stock_quant.py:120-125`) | `computeAvailableQuantity` in `lib/stock-quant.ts` | **Ported**: `quantity - reserved_quantity`, not clamped, so an over-reserved quant is negative. Evidence: `tests/stock-quant.test.ts`, 4 tests (including `test_packing.py:1311`). |
| Inventory quantity set | `_compute_inventory_quantity_set` (`stock_quant.py:225-229`) | `computeInventoryQuantitySet` in `lib/stock-quant.ts` | **Ported**: the compute always sets the flag to true, whatever the counted quantity. The writable inverse that can set it back to false (`test_inventory.py:303-312`) is out of scope. Evidence: `tests/stock-quant.test.ts`, 1 test. |
| Inventory quantity auto apply | `_compute_inventory_quantity_auto_apply` (`stock_quant.py:243-248`) | `computeInventoryQuantityAutoApply` in `lib/stock-quant.ts` | **Ported**: the auto-apply quantity is the on-hand quantity (identity). The inverse `_set_inventory_quantity` (`stock_quant.py:258-270`) that creates the adjustment move is out of scope. Evidence: `tests/stock-quant.test.ts`, 2 tests (including `test_quant_inventory_mode.py:237-239` and `test_quant.py:1470-1490`). |
| Reservation and state transitions | `_action_confirm`, `_action_assign`, `_action_done`, `_action_cancel`, `_action_apply_inventory` and the other `_action_*` methods | Reservation quantities in `lib/stock-reservation-quant.ts` and `lib/stock-reservation-move.ts`; no state machine | **Partial**: the pure reservation quantities and assignment decisions are ported (see [stock reservation](stock-reservation.md)); the state machine, writes and chained-move distribution remain out of scope. |
| Valuation | `stock_account` valuation on moves and quants | None | **Out of scope** for this slice. |
| Lot/serial creation | `_generate_serial_numbers`, `_create_lots` and related | None | **Out of scope** for this slice. |
| ORM and DML | `create`, `write`, `unlink`, `search`, `_read_group` | None | **Out of scope**: the functions take already-resolved values. |

## Intentional differences

- UoM identity is the canonical bigint id and factors are resolved floats
  (`@odoo/addon-uom`); the Product Unit precision is passed explicitly instead
  of being read from `decimal.precision`.
- The stored move-quantity branch groups in memory by UoM id; it cannot
  reproduce PostgreSQL's exact `numeric` group sum from float inputs.
- Total availability for `_compute_product_availability` is caller-supplied
  because the quant gather is an ORM search.
