# Stock reservation behavior

Pure reservation quantity logic lives in
`packages/addon-stock/lib/stock-reservation-quant.ts` (quant side) and
`packages/addon-stock/lib/stock-reservation-move.ts` (move side), exported
from `@odoo/addon-stock`. The functions take plain values: no ORM, recordset,
database or translation. Odoo references are to the pinned `odoo-old` 20.0
checkout at commit `67611077d3ee` (`odoo/addons/stock/models/`).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Available quantity of gathered quants | `_get_available_quantity` (`stock_quant.py:833-873`) | `getAvailableQuantity` in `lib/stock-reservation-quant.ts` | **Ported** for the quantity decision. Untracked: sum(quantity) - sum(reserved), clamped at zero at the Product Unit precision unless `allow_negative`. Tracked: buckets per lot plus `untracked`, strict lot skips quant without lot, and only buckets strictly above zero are added unless `allow_negative`. Gap: `_gather` (`stock_quant.py:811-831`) is an ORM search with removal-strategy ordering, location hierarchy and least-packages A*; the caller passes the gathered quants. Evidence: `tests/stock-reservation-quant.test.ts`, 5 tests (including `test_move.py:82-84` and `test_inventory.py:147-149`). |
| Reserve quantity per quant | `_get_reserve_quantity` (`stock_quant.py:874-954`) | `computeReserveQuantity` in `lib/stock-reservation-quant.ts` | **Ported** for the pure core: cap by available quantity, move-UoM DOWN/HALF-UP round-trip (`:905-907`), serial fraction zeroing (`:909-911`), the unreserve UserError (`:920-922`), negative-quant offset by (location, lot, package, owner) (`:926-929`), and the per-quant allocation loop (`:932-954`). Gaps: full-packaging reservation via `packaging_uom_id`/`packaging_reserve_method` (`:891-893`), `_gather` with `qty` for least-packages, and every quant write. Evidence: `tests/stock-reservation-quant.test.ts`, 10 tests (including `test_move.py` `test_unreserve_4`, `test_unreserve_5`, `test_unreserve_6`). |
| Update reserved quantity | `_update_reserved_quantity` (`stock_quant.py:1148-1160`), `_update_available_quantity` (`stock_quant.py:1078-1145`) | `computeReserveQuantity` plans the change | **Gap**: the method itself writes `reserved_quantity` on quants (max(0, reserved + quantity)) and creates/merges quants. Only its planning function is ported; ORM/DML is out of scope. |
| Move line allocation grouping | `_update_reserved_quantity_vals` (`stock_move.py:2003-2048`) | `summarizeReservedQuantity` in `lib/stock-reservation-move.ts` | **Ported** for the pure part: allocations sharing (location, lot, package, owner) are grouped in first-seen order and summed; `taken` is the signed total. Gaps: updating an existing candidate move line, serial move-line splitting (`:2050-2051`), the UoM consistency round-trip, and `stock.move.line` creation. Evidence: `tests/stock-reservation-quant.test.ts`, 2 tests. |
| Assignment decision per move | `_action_assign` (`stock_move.py:2141-2278`) | `computeAssignDecision` and `classifyReservedQuantity` in `lib/stock-reservation-move.ts` | **Ported** for the pure decisions: the unpicked confirmed/waiting/partially-available filter (or `force_qty`), already-assigned when missing <= 0, missing quantity converted HALF-UP to the product UoM, bypass, make-to-order wait, zero demand, the need-rounded-to-zero case, and the simple reserve path outcome (unassigned / assigned / partially available). Gaps: `_get_available_move_lines` and its in/out grouping (`:2086-2139`, chained moves), putaway redirection, `next_serial_count`, state and move-line writes, batch/wave hooks. Evidence: `tests/stock-reservation-move.test.ts`, 8 decision tests and 3 outcome tests. |
| Move available quantity | `_get_available_quantity` (`stock_move.py:2080-2084`) | `getAvailableQuantity` plus `shouldBypassReservation` | **Split**: a bypassing location returns `product_qty` (the caller composes this with `shouldBypassReservation` from `lib/stock-picking.ts`); otherwise it delegates to the quant port above. |
| Bypass reservation | `_should_bypass_reservation` (`stock_move.py:2053-2056`) | `shouldBypassReservation` in `lib/stock-picking.ts` | **Ported** for the location usage; `not product_id.is_storable` is the caller's product flag. |
| Auto-assign at confirm | `_should_assign_at_confirm`, `_filtered_for_assign` (`stock_move.py:2058-2065`) | None | **Out of scope** for this slice: state, picking type and scheduled date. |
| Reservation state machine | `_action_confirm`, the writes in `_action_assign`, `_action_done`, `_do_unreserve` | None | **Out of scope** for this slice. |
| Cleanup and merge | `_clean_reservations`, `_merge_quants`, `_unlink_zero_quants` | None | **Out of scope**: ORM/DML over quants. |

## Intentional differences

- UoM identity is the canonical bigint id and factors are resolved floats
  (`@odoo/addon-uom`); the Product Unit precision is passed explicitly instead
  of being read from `decimal.precision`.
- The gather/search and removal-strategy ordering are caller-supplied. Tracked
  per-lot buckets are summed in first-seen lot order instead of Python's set
  order, so a last-bit float difference is possible and not claimed.
- `computeReserveQuantity` returns allocations; it does not write quants or
  move lines. Allocation grouping for move lines is the separate
  `summarizeReservedQuantity`.
- The unreserve error is a plain `Error` carrying Odoo's message, with the
  product display name supplied by the caller; it is not a translated UserError.
