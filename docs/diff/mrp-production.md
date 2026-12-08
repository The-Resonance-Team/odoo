# MRP production order core

Pure `mrp.production` computes live in `packages/addon-mrp/lib/` and are
exported from `@odoo/addon-mrp`. The functions take plain values: no ORM,
recordset, database or translation. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`
(`odoo/addons/mrp/models/mrp_production.py` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

## Seams

- **`addon-uom`** (`packages/addon-uom`): `_compute_quantity` is
  `computeQuantity`, `uom.uom.round` is `roundProductUnit` and
  `uom.uom.compare` is `compareProductUnit`. Units, factors and the
  'Product Unit' precision are caller-resolved.
- **`mrp.bom.explode`** (`mrp_bom.py:455-509`): only the one-level,
  non-phantom subset is ported. A phantom sub-BoM throws instead of recursing,
  and `_skip_bom_line` is a caller predicate because product variant
  attributes are outside this slice.
- **Workcenter availability** (`mrp.workcenter._get_first_available_slot`):
  not ported (resource calendar attendance and leave lookups are master data);
  `calculateExpectedFinishedDate` takes it as a resolver callback.
- **Move generation** returns plain move values and a net plan. The ORM
  one2many command sequence (`Command.link/clear/create/update/delete`) is not
  applied.

## `mrp.production` method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_product_qty` | `478-485` | `computeProductQty` | **Ported**: only a draft assigns; a newly selected BoM copies its batch size, no BoM resets to 1, and the same BoM keeps the user quantity. Evidence: `tests/production-qty.test.ts`, 5 tests. |
| `_compute_state` | `607-633` | `computeProductionState` | **Ported** as the pure decision over move and workorder states (draft, cancel, done, to_close, progress, unchanged). The production **state machine is not ported and its behavior is unknown**: the transitions written by `action_confirm`, `action_assign`, `button_mark_done` and the backorder flow are out of scope and not verified against Odoo. Evidence: `tests/production-state.test.ts`, 12 tests (Odoo observations: `test_order.py:110-136`, `test_cancel_mo.py:29-34,96-97,114`, `test_order.py:2913-2982`). |
| `_compute_date_deadline` | `497-501` | `computeDateDeadline` | **Ported**: the earliest finished move deadline, or the current value when none exists. Evidence: `tests/production-dates.test.ts`. |
| `_compute_date_finished` | `819-828` | `computeDateFinished` | **Ported** including `_should_postpone_date_finished` (`:1559-1561`) and `_calculate_expected_finished_date` (`:830-849`, exported). Gap: `_get_first_available_slot` is the caller resolver above. Evidence: `tests/production-dates.test.ts`, 15 tests (Odoo cases: `test_order.py:124-127,220-230,5059-5132`). |
| `_compute_move_raw_ids` | `851-874` | `planMoveRawIds`, `getMovesRawValues` | **Partially ported**: the draft regeneration of raw moves from the current BoM, updates by BoM line, keeping manual moves, removal of stale lines, and component move values. It includes `_get_moves_raw_values` (`:1454-1473`), `_get_move_raw_values` (`:1475-1504`) and `_get_origin` (`:1506-1511`). Gaps: phantom explosion, variant-attribute skipping, and the exact one2many command sequence (the plan is its net effect). Evidence: `tests/move-raw.test.ts` and `tests/move-raw-plan.test.ts`, 19 tests (Odoo cases: `test_order.py:96-136,630-653`). |
| `_compute_move_finished_ids` | `877-912` | `planMoveFinishedIds`, `getMovesFinishedValues` | **Partially ported**: draft regeneration and non-draft date/deadline updates, with `_get_move_finished_values` (`:1389-1414`), `_get_moves_finished_values` (`:1416-1432`) and the update/create matching of `_create_update_move_finished` (`:1434-1452`). The main finished move, byproduct moves and the finished-product-is-byproduct error are ported. Gaps: byproduct variant-attribute skipping (caller predicate), `move_dest_ids` resolution from references and production groups (input), and the exact one2many command sequence. Evidence: `tests/move-finished.test.ts`, 11 tests. |
| `_compute_components_availability` | `412-441` | `computeComponentsAvailability` | **Ported** for the decision: unavailable when a raw move's forecast availability is below its demand (zero for draft moves, `uom.uom.compare` at the Product Unit precision), otherwise available, expected or late from the latest forecast date against `date_start`. The display strings ("Available", "Not Available", "Exp %s", `format_date`) are **out of scope**; the caller renders them. Evidence: `tests/components-availability.test.ts`, 10 tests (Odoo case: `test_order.py:1774-1835`). |
| `_search_components_availability_state` | `398-409` | none | **Out of scope**: an ORM search over computed states. |
| `action_confirm`, `action_assign`, `button_mark_done`, `action_cancel`, `_action_split`, backorder handling | throughout `mrp_production.py` | none | **Out of scope** for this slice: state transitions, reservation, consumption, backorders and unbuild. The state machine is not ported and unknown. |
| `_compute_workorder_ids`, `_compute_reservation_state`, `_compute_duration_expected`, `_compute_production_capacity`, `_get_produced_qty` | `488-495`, `504-521`, `636-691`, `693-728`, `730-737` | none | **Out of scope** for this slice: workorder generation, reservation readiness and duration aggregates. |
| `create`, `write`, `copy`, onchanges, inverse methods | throughout `mrp_production.py` | none | **Out of scope**: ORM/DML and form onchanges. |

## Intentional differences

- Identity is a bigint id; datetimes are `Date` instants on Odoo's naive-UTC
  timeline; empty relations are `null` instead of Python `False`.
- The 'Product Unit' precision is passed explicitly instead of being read from
  `decimal.precision`.
- Translated display labels are not ported; the components availability result
  is the state and forecast date.
- `planMoveRawIds` and `planMoveFinishedIds` summarize the successive
  one2many assignments as their net effect. Odoo's intermediate
  `Command.clear()` and `Command.delete()` steps are documented in the source
  comments and are not replayed as ORM commands.
- Attribute-value filtering is a caller predicate, not a port of
  `_skip_bom_line` / `_skip_byproduct_line`.