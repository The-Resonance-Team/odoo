# MRP master data

## Scope

Odoo 20 `mrp.bom`, `mrp.bom.line`, `mrp.bom.byproduct`, `mrp.workcenter`,
`mrp.workcenter.capacity`, `mrp.workcenter.productivity` and
`mrp.routing.workcenter` provide MRP master data: BoM structure counts and
cycle detection, BoM and by-product validation, batch-size and quantity checks,
workcenter load/OEE/performance aggregates, capacity selection and productivity
durations, and routing operation durations, costs and dependency checks.

The rewrite's storage already exists (`packages/pkg-db/docs/schema-inventory-mrp-map.md`):
`MrpBom`, `MrpBomLine`, `MrpBomByproduct`, `MrpWorkcenter`,
`MrpWorkcenterCapacity`, `MrpWorkcenterProductivity`, `MrpRoutingWorkcenter`
and `MrpWorkorder` tables. Storage is not behavior. This slice adds the pure
behavior in `packages/addon-mrp`: one root entry point,
`packages/addon-mrp/index.ts`, with `lib/` private. Tests import only that root
file. The package uses `@odoo/addon-uom` for `float_compare`,
`float_round`, `float_is_zero`, `_compute_quantity` and the `Product Unit`
precision. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-mrp` sits in tier 4 with `addon-sale` and `addon-purchase`, above
`addon-stock`/`addon-account` (tier 3), `addon-product`/`addon-analytic`
(tier 2) and `addon-base`/`addon-uom` (tier 1).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/mrp/models/mrp_bom.py`, `mrp_workcenter.py` and
`mrp_routing.py` unless stated otherwise).

"Ported" means the pure body is in `addon-mrp` and unit-tested; it does not
mean the ORM wiring is ported.

## Method mapping

### `mrp.bom`, `mrp.bom.line`, `mrp.bom.byproduct` (`mrp_bom.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_component_count` | `108-114` | `computeComponentCount` | **Ported**, verified for a saved BOM and for a new record keeping its origin count. |
| `_compute_subassembly_count` | `116-123` | `computeSubassemblyCount` | **Ported**, verified for a saved BOM and for a new record keeping its origin count. |
| `_get_exploded_bom_data` | `512-529` | `explodeBomLines` | **Ported**, verified for flat lines, nested lines in depth-first order, and a child BOM with no lines counting once. |
| `_check_bom_cycle` | `144-192` | `findBomCycle` | **Ported** for the graph walk. Verified for a self cycle, a two-BOM cycle, an indirect cycle through another BOM of the component, the same graph without the closing BOM, an archived BOM, a component without a BOM and variant-specific line grouping (Odoo cases: `mrp/tests/test_bom.py:2112-2260`). The `boms_to_check` and `_bom_find` searches and `_skip_bom_line` are inputs. |
| `_check_bom_lines` | `196-215` | `checkBomLines` | **Ported** for its checks: variant values with a variant-specific BOM, variant template mismatch, by-product equal to the BOM product or template, negative cost share, and per-variant cost share over 100 (with `uom.uom.is_zero` and `float_compare(..., precision_digits=2)`). Verified including the optional zero-quantity line and variant-specific by-product cases from `mrp/tests/test_bom.py:3085-3200` and `mrp/tests/test_byproduct.py:372-421`. |
| `_compute_operation_count` | `349-353` | `computeOperationCount` | **Ported**. |
| `_check_valid_batch_size` | `391-395` | `isValidBatchSize` | **Ported**, verified for a disabled size, zero, negative, positive and the Product Unit rounding (0.001 is zero at two digits). |
| `check_kit_has_not_orderpoint` | `384-389` | `findKitOrderpointConflict` | **Partially ported**: the kit/product decision and the conflicting product ids. The `stock.warehouse.orderpoint` search is an input. |
| `_qty_positive` | `94-97` | `isBomProductQtyValid` | **Ported** as a predicate; the SQL constraint stays in storage. |
| `_bom_qty_zero` | `707-710` | `isBomLineProductQtyValid` | **Ported** as a predicate; the SQL constraint stays in storage. |
| `_check_bom_product_template_attribute_value_ids` | `728-737` | `findInvalidBomLineVariantValueIds` | **Partially ported**: the invalid value ids. Grouping them per template name for the error message is the caller's. |
| `_compute_possible_product_template_attribute_value_ids` | `99-106` | none | **Gap**: depends on `product.template` attribute lines and active values, which are not in this package. |
| `_bom_find_domain`, `_bom_find` | `402-453` | `bomByProduct` / `bomIdsToCheck` inputs of `findBomCycle` | **Gap**: ORM search. The first-BOM rule (sequence, product_id, id) and active filtering are the caller's. |
| `explode` | `455-510` | `explodeBom` | **Ported** in [MRP explosion](mrp-explosion.md): the line/BoM traversal with phantom BoMs, UoM conversion and line rounding. The cost-share cache and the ORM inputs stay out. |
| `_skip_for_no_variant` | `578-606` | none | **Gap**: `product.product._match_all_variant_values` is not ported; variant applicability is an input (`appliesToProductIds`). |
| `_skip_bom_line` | `773-787` | `appliesToProductIds` input | **Gap**: same variant matching. |
| `_skip_byproduct_line` | `868-875` | `appliesToProductIds` input | **Gap**: same variant matching. |
| `_compute_child_bom_id`, `_compute_child_line_ids` | `712-726` | `childBomId` / `childLines` inputs of `explodeBomLines` | **Gap**: `_bom_find` and child BOM lines are records. |
| `_onchange_product_id`, `onchange_bom_structure`, `onchange_product_tmpl_id`, `action_*` | `125-143, 224-235, 236-266, 323-340` | none | **Out of scope**: UI onchanges and actions. |
| `_compute_display_name`, `_compute_json_popover` | `341-348, 358-383` | none | **Out of scope**: display names and popovers. |
| `create`, `write`, `copy`, `name_create`, `_set_outdated_bom_in_productions`, `_round_last_line_done` | `269-321, 531-533, 542-568` | none | **Out of scope**: DML and hooks. |

### `mrp.workcenter` and related models (`mrp_workcenter.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_check_alternative_workcenter` | `96-100` | `isOwnAlternativeWorkcenter` | **Ported** as a predicate; the caller raises. |
| `_compute_workorder_count` | `174-198` | `computeWorkorderCounts` | **Ported** for the aggregation: count every state except done/cancel, load blocked/ready/progress durations, late count from its own group. `_read_group` rows are inputs. |
| `_compute_working_state` | `200-224` | `computeWorkingStates` | **Ported**, verified for no log, productive, performance and another loss type, and the first log in search order deciding. The search is an input. |
| `_compute_blocked_time` | `226-236` | `computeBlockedTime` | **Ported** for the loss-type filter and the /60 aggregation; the one-month date filter is the caller's. |
| `_compute_productive_time` | `238-248` | `computeProductiveTime` | **Ported**, same seam. |
| `_compute_oee` | `250-273` | `computeOee` | **Ported**, verified with the `test_oee.py:47-96` figures (13 productive, 5.85 blocked minutes give 68.97) and without productive time. |
| `_compute_performance` | `275-286` | `computePerformance` | **Ported** as the computed percentage; the field is an Integer, so its storage truncation is ORM. |
| `_compute_has_routing_lines` | `288-291` | none | **Out of scope**: a `search_count` boolean. |
| `unblock` | `293-308` | none | **Out of scope**: DML and messages. |
| `_compute_kanban_dashboard_graph`, `_get_week_range_and_first_last_days`, `_get_workcenter_load_per_week`, `_prepare_graph_data` | `102-172` | none | **Out of scope**: kanban graph data and demo loads. |
| `_get_unavailability_intervals`, `_get_first_available_slot` | `335-418` | none | **Out of scope**: calendar intervals and planning. |
| `action_*` | `420-434` | none | **Out of scope**: UI actions. |
| `_convert_to_duration` | `498-511` | `convertToDuration` | **Ported** for the loss-type and calendar branch, the maximum and the two-digit rounding. Verified for calendar hours, productive/performance ignoring the calendar, the maximum and rounding. Calendar working hours are an input. |
| `_compute_duration` | `554-560` | `computeProductivityDuration` | **Ported**, verified for a missing date, elapsed time, calendar hours and microsecond (millisecond) truncation. |
| `_duration_changed`, `_date_start_changed`, `_date_end_changed`, `_loss_type_change` | `562-605` | none | **Out of scope**: UI onchanges needing workorder durations and block-reason records. |
| `_check_open_time_ids` | `583-591` | `findDuplicateOpenTimeLogUserIds` | **Ported**, verified for a duplicated user, no duplicate and the empty-user group. The caller raises per workorder. |
| `button_block`, `_close` | `593-598, 607-627` | none | **Out of scope**: DML. |
| `_get_default_company_id`, `_default_time_start`, `_default_time_stop` | `521-537, 631-637` | none | **Out of scope**: context and record defaults. |
| `_positive_capacity` | `647-650` | `isCapacityNonNegative` | **Ported** as a predicate; the SQL constraint stays in storage. |
| `_workcenter_product_product_uom_unique` | `651-654` | none | **Out of scope**: database unique index. |
| `_compute_uom_id` (capacity) | `656-660` | `computeCapacityUomId` | **Ported**. |
| `_get_capacity` | `437-447` | `getWorkcenterCapacity` | **Ported** once: the duplicate `getCapacity` port was removed, its tie and non-matching-line tests migrated to `mrp-workcenter.test.ts`, and its missing-UoM test deleted because resolved `UnitOfMeasure` objects cannot reference a unit absent from a map. Verified for the unit line, the workcenter fallback, product specificity, stable ties, unit conversion, a zero capacity keeping the line times and a non-matching line. `computeQuantity` is `addon-uom`'s port of `_compute_quantity`; Odoo 20's `_compute_quantity` defaults to UP (`uom_uom.py:147`), so the conversion is UP at the Product Unit precision. |
| `MrpWorkcenterTag._get_default_color` | `455-458` | none | **Out of scope**: random default. |
| `MrpWorkcenterProductivityLossType._compute_display_name` | `475-482` | none | **Out of scope**: display name. |

### `mrp.routing.workcenter` (`mrp_routing.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_time_cycle` | `71-121` | `computeTimeCycle`, `computeOperationTotals` | **Partially ported**: the manual/computed time cycle, history averaging, capacity normalization, cycle count, total duration and show flag. Verified for manual, no history, averaging, under-capacity and ceiling cases (`mrp/tests/test_order.py:2626-2760`) and the 165-minute operation total of `mrp/tests/test_bom.py:60-172`. Gaps: the workorder search and limit (`:76-83`) and the context/product resolution (`:107-116`) are inputs; the capacity is `getWorkcenterCapacity`. |
| `_compute_workorder_count` | `123-129` | `computeRoutingWorkorderCounts` | **Ported**; the `_read_group` counts are an input. |
| `_compute_cost` | `131-135` | `computeOperationCost` | **Ported**. |
| `_check_no_cyclic_dependencies` | `137-141` | `hasCyclicDependencies` | **Ported** through the reachability and cycle detection of `models._has_cycle` (`odoo/orm/models.py:5125-5181`). Verified for a self loop, a mutual pair, a reachable cycle, a diamond, an unreachable cycle and no operations. |
| `_compute_time_computed_on` | `66-69` | none | **Out of scope**: display string. |
| `create`, `write`, `action_archive`, `action_unarchive`, `copy_to_bom`, `copy_existing_operations`, `action_open_operation_form` | `143-216` | none | **Out of scope**: DML and UI actions. |
| `_skip_operation_line` | `197-208` | none | **Gap**: `mrp.bom._skip_for_no_variant` and product variant matching are not ported. |

## Verified versus unknown

**Verified** by `packages/addon-mrp/tests/` (87 tests, 114 expects across seven
files): the listed pure cases of BoM counts and explosion, cycle detection,
BoM/by-product validation, batch size and quantity predicates, kit orderpoint
conflicts, workcenter load/OEE/performance aggregates and working state,
capacity selection, productivity durations and duplicate open logs, routing
time cycles and totals, operation costs and dependency cycles. Expected values
are transcribed from the Odoo source; the cycle, cost-share, OEE and
operation-total cases also follow the cited Odoo tests. No differential run
against a live Odoo is included in this slice.

**Unknown**: ORM compute/store/depends wiring and recompute triggers,
multi-record recordsets, context and company-dependent values, active-record
filtering in the searches, access rules, the real database values, the
`_bom_find` selection, product variant matching
(`_match_all_variant_values`), calendar working hours, the one-month date
filters, SQL constraints and unique indexes, DML (`create`/`write`/`unlink`,
blocking, closing), display names, popovers, kanban graphs, scheduling,
the quantity explosion's ORM inputs and kit workflows (see [MRP explosion](mrp-explosion.md)), the cost-share cache, translations and endpoints.

Evidence: `odoo-old/addons/mrp/models/{mrp_bom,mrp_workcenter,mrp_routing}.py`,
`odoo-old/addons/mrp/tests/{test_bom,test_byproduct,test_oee,test_order,test_workcenter}.py`,
`odoo-old/odoo/orm/models.py`, the MRP schema map in
`packages/pkg-db/docs/schema-inventory-mrp-map.md`, `docs/diff/foundation-storage.md`
and the tests under `packages/addon-mrp/tests/`.

## Intentional differences

- Odoo's empty recordset or `False` many2one is `null`; ids are opaque
  `bigint` values.
- Checks return a boolean or an error descriptor instead of raising
  `ValidationError`; the caller raises with the Odoo message.
- `_read_group` and `search` results are inputs, not ORM calls.
- `computePerformance` returns the computed percentage; the Integer field
  truncates it on storage.
- `convertToDuration` uses HALF-EVEN `float_round` for Odoo's Python
  `round(duration, 2)`; a tie at the second decimal could differ.
