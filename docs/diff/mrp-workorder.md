# MRP workorder core

## Scope

Odoo 20 `mrp.workorder` (`addons/mrp/models/mrp_workorder.py`) computes the
expected duration of an operation, its state and its time-tracking totals. This
slice ports the pure bodies of those computes into `packages/addon-mrp`: one
root entry point, `packages/addon-mrp/index.ts`, with `lib/` private. Tests
import only that root file. The package uses `@odoo/addon-uom` for
`uom.compare`, `float_round`, `float_is_zero` and UoM conversion. The addon
tier order is declared in `.dependency-cruiser.cjs`: `addon-mrp` is tier 5,
above `addon-stock` and the other addons.

The ticket paraphrases the state compute as "state from production state and
workorder times". Odoo 20 `_compute_state` does not read `production_state` (a
related technical field used by views and `set_state`): it reads the quantities
ready/remaining/produced, the blocked-by workorders and
`production_bom_id.continuous`. The port follows the source.
`_compute_qty_ready` and `_compute_qty_remaining` are quantity computes outside
this slice; their results are inputs of `computeWorkorderState`.

## Method mapping

Status is per method, not general parity. "Ported" means the pure body is in
`addon-mrp` and unit-tested; it does not mean the ORM wiring is ported.

### `mrp.workorder` (`mrp_workorder.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_state` | `163-176` | `computeWorkorderState` | **Ported**, verified for the unit guard, the blocked/ready-only guard, produced quantity (progress only outside blocked), blockers done/cancelled/pending, continuous production with partial and full ready quantities, and the Product Unit compare (Odoo case: `mrp/tests/test_order.py:2398-2415`). |
| `_compute_remaining_time` | `295-300` | `computeRemainingTime` | **Ported**, verified for done/cancel (0) and ready/progress (expected minus real, negative included). |
| `_compute_duration_expected` | `325-328` | `computeDurationExpected` | **Ported** with `_get_duration_expected`: done/cancel keep the stored duration. |
| `_get_duration_expected` | `896-916` | `computeDurationExpected` | **Ported**, verified for the no-workcenter fallback, the no-operation efficiency branch (ratio scaling, zero clamp, efficiency cancellation, division by zero), the cycle count of `test_capacity_duration_expected`, the capacity setup/cleanup of `test_workcenter_specific_capacities`, the ratio and the alternative workcenter. Capacity selection is `getWorkcenterCapacity`. |
| `_compute_duration` | `331-338` | `computeDuration` | **Ported**: the duration total is `getDuration` and is an input; the per-unit duration (at least one unit) and the deviation are returned. The percent is assigned to an Integer field, so it is truncated after the int32 clamp. |
| `_compute_progress` | `408-415` | `computeProgress` | **Ported**, verified for done (100), a regular ratio and a zero expected duration. |
| `_get_actual_duration` | `684-693` | `getActualDuration` | **Ported**, verified for overlapping ended entries (merged, hours), the cutoff on the end date, entries without an end and no entries. |
| `_intervals_duration` | `989-1004` | `getDuration` (internal `intervalsDuration`) | **Ported** as the interval normalization plus one conversion per merged span, verified through `getDuration` for overlaps, adjacency, per-loss-type grouping and per-span rounding. |
| `get_duration` | `1006-1015` | `getDuration` | **Ported**, verified for grouping by loss type, `now` fallbacks for a running timer and a missing start, empty spans, calendar and non-calendar losses (Odoo case: `mrp/tests/test_oee.py` `test_workcenter_oee` for merged productivity lines). |

### Supporting methods

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `mrp.workcenter._get_capacity` | `mrp_workcenter.py:437-447` | `getWorkcenterCapacity` | **Ported** as the single port (the duplicate `getCapacity` was removed, #193), verified for no capacity lines, the product-specific over generic order, generic-on-unit over generic-on-product-unit, UoM conversion rounded UP at the Product Unit precision, zero capacity at 0 digits, a custom default capacity, and the first-sorted-line-only fallback (Odoo case: `test_order.py` `test_workcenter_specific_capacities`). |
| `mrp.workcenter.productivity.loss._convert_to_duration` | `mrp_workcenter.py:498-511` | `DurationOptions.workingHours` | **Partially ported**: the elapsed-minutes branch and the 2-digit Python round are ported; the resource-calendar working-hours branch is a caller seam because the calendar is not ported. |
| `odoo.tools.intervals.Intervals` normalization | `odoo/tools/intervals.py:11-60` | internal `mergeIntervals` | **Ported semantics** for the totals: empty spans dropped, boundaries sorted (start before stop), overlapping and adjacent spans united. |
| `odoo.tools.date_utils.sum_intervals` | `odoo/tools/date_utils.py:450-455` | `getActualDuration` | **Ported** as the merged-span sum in hours. |
| `mrp.routing.workcenter._compute_time_cycle` | `mrp_routing.py:76-121` | `computeTimeCycle`, `computeOperationTotals` | **Partially ported** (see [MRP master data](mrp-master.md)): the manual/computed time cycle, history averaging, capacity normalization, cycle count, total duration and show flag. The workorder search/limit and context/product resolution are inputs; `computeDurationExpected` takes the resolved `operation_id.time_cycle` as an input. |
| `mrp.workorder.set_state` | `178-201` | none | **Out of scope**: state actions. |
| `mrp.workorder.write`, `create`, `unlink` | `302-316, 490-588` | none | **Out of scope**: ORM/DML, sequencing, planning date propagation. |
| `mrp.workorder.button_start`, `button_finish`, `end_previous`, `end_all`, `button_pending`, `button_unblock`, `action_cancel`, `_action_reset_to_progress`, `_action_reset_to_draft`, `action_mark_as_done` | `709-825, 1017-1024` | none | **Out of scope**: state and time-tracking actions/writes. |
| `mrp.workorder._set_duration` | `345-405` | none | **Out of scope**: employee/session handling and time-tracking writes. |
| `_compute_qty_ready` | `220-239` | `computeQtyReady` | **Ported**, verified for done/cancel (0), no blockers and only-cancelled blockers (remaining), the cap by each non-cancelled blocker's produced plus carried quantity, the smallest blocker, ignored cancelled blockers and a negative result. |
| `_compute_is_produced` | `319-322` | `computeIsProduced` | **Ported**, verified for a missing production unit (false), at-least-production quantities and the Product Unit compare precision. |
| `_compute_qty_to_produce` | `1127-1132` | `computeQtyToProduce` | **Ported**, verified for cancel (0), the carried quantity removed and the zero floor. |
| `mrp.workorder._compute_qty_remaining`, `_compute_qty_producing`, `_set_qty_producing`, `_update_qty_producing` | `209-217, 889-894, 984-987` | none | **Out of scope**: remaining-quantity rounding needs the unit's own rounding, and the producing quantity is a production write. |
| `mrp.workorder._compute_dates`, `_set_dates`, `_calculate_date_finished`, `_calculate_duration_expected`, `_onchange_operation_id`, `_onchange_date_start`, `_onchange_date_finished`, `_compute_is_planned`, `_search_is_planned`, `_compute_production_date` | `204-206, 241-270, 435-450, 453-455, 457-488` | none | **Out of scope**: planning dates, onchanges and calendar-based duration. |
| `mrp.workorder._action_confirm`, `_action_plan`, `action_replan`, `web_resequence`, `action_plan`, `action_unplan` | `590-682, 827-886, 1026-1037` | none | **Out of scope**: planning and scheduling. |
| `mrp.workorder._compute_cost`, `_cal_cost`, `_compute_expected_operation_cost`, `_compute_current_operation_cost`, `_set_cost_mode` | `341-343, 695-707, 1043-1047, 1155-1162` | none | **Out of scope**: cost computes and cost mode. |
| `mrp.workorder._compute_working_users` | `417-432` | none | **Out of scope**: employee/session handling. |
| `mrp.workorder._get_conflicted_workorder_ids`, `_compute_has_conflicts`, `_search_has_conflicts`, `_compute_has_planning_issues`, `_search_has_planning_issues`, `_compute_decoration_dates` | `918-942, 1049-1124` | none | **Out of scope**: SQL-backed search and view decoration. |
| `mrp.workorder._get_operation_values`, `_prepare_timeline_vals`, `_should_start_timer`, `_should_estimate_cost` | `944-982` | none | **Out of scope**: timeline preparation and environment-dependent decisions. |
| `mrp.workorder._read_group_workcenter_id`, `_compute_sequence`, `_check_no_cyclic_dependencies`, `_compute_barcode`, `_compute_display_name`, `action_select_mo_to_plan`, `action_scrap`, `_get_backorders`, `_compute_backorder`, `action_view_backorders`, `_show_prices`, `_get_product_catalog_domain`, `_get_action_add_from_catalog_extra_context`, `_catalog_create_new_line` | `21-160, 273-292, 851-862, 1039-1041, 1134-1153, 1164-1181` | none | **Out of scope**: grouping, display strings, constraints, UI actions and the product catalog. |

## Verified versus unknown

**Verified** by `packages/addon-mrp/tests/` (59 tests, 81 expects across four
files): capacity selection and conversion; expected duration from cycle time,
capacity, efficiency, ratio and alternative workcenter; the state decision; the
ready, produced and to-produce quantities; the duration, per-unit duration,
deviation, remaining time and progress; and the time-tracking totals (interval
merge, loss-type grouping, now fallbacks, calendar seam and 2-digit Python
rounding). Expected values are transcribed from
the Odoo source; the capacity, cycle and state cases also follow the cited Odoo
tests. No differential run against a live Odoo is included in this slice.

**Unknown**: ORM compute/store/dependency wiring and multi-record recordsets;
context and company-dependent values; access rules and real database values;
the resource-calendar working-hours conversion; the auto `time_cycle` from
historical workorders; production, leave, move and employee records; planning,
scheduling, cost and state actions; and the endpoints.

Evidence: `odoo-old/addons/mrp/models/mrp_workorder.py`,
`odoo-old/addons/mrp/models/mrp_workcenter.py`,
`odoo-old/addons/mrp/models/mrp_routing.py`,
`odoo-old/addons/mrp/tests/{test_order,test_workorder,test_oee}.py`,
`odoo-old/odoo/tools/{intervals.py,date_utils.py}`, and the tests under
`packages/addon-mrp/tests/`.
