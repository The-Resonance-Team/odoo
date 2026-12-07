# Stock master data

## Scope

Odoo 20 `stock.location`, `stock.warehouse` and `stock.picking` provide stock
master data: location hierarchy and constraints, warehouse group and resupply
rule selection, and the picking move/state/date/availability computes.

The rewrite's storage already exists (`packages/pkg-db/docs/schema-stock-map.md`):
`StockLocation`, `StockWarehouse`, `StockPickingType`, `StockPicking` and
`StockMove` tables. Storage is not behavior. This slice adds the pure behavior
in `packages/addon-stock`: one root entry point,
`packages/addon-stock/index.ts`, with `lib/` private. Tests import only that
root file. The package uses `@odoo/addon-uom` for `uom.uom.compare`. The addon
tier order is declared in `.dependency-cruiser.cjs`: `addon-stock` sits in
tier 3 with `addon-account`, above `addon-product`, `addon-analytic`,
`addon-base` and `addon-uom`.

The ticket names `stock_picking.py` (`stock.picking.type`), but the cited lines
`:223`, `:228`, `:330` and `:379` are computes of `stock.picking` in
`stock_picking.py`; the picking type supplies `move_type`. They are ported as
the source defines them.

## Method mapping

Status is per method, not general parity. "Ported" means the pure body is in
`addon-stock` and unit-tested; it does not mean the ORM wiring is ported.

### `stock.location` (`stock_location.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_complete_name` | `129-134` | `computeCompleteName` | **Ported**, verified for a root, a child, a nested parent name and a view location ignoring its parent (Odoo case: `test_stock_flow.py:2904-2918`). |
| `_compute_warehouse_id` | `165-178` | `computeWarehouseId` | **Ported**, verified for no parent path, ancestry, the location as its own view location, nested warehouses independent of order (Odoo case: `test_warehouse.py:781-802`), a non-ancestor and duplicate view locations (OrderedDict keeps the first position and last value). |
| `_compute_child_internal_location_ids` | `180-184` | `computeChildInternalLocationIds` | **Ported**, verified through view children, other usages, root inclusion and input order. |
| `_compute_replenish_location` | `186-190` | `computeReplenishLocation` | **Ported**, verified for internal (keeps the value, readonly=False) and every other usage (resets). |
| `_check_replenish_location` | `192-199` | `findReplenishLocationConflict` | **Ported**, verified for a replenish child and parent, a deeper descendant, unrelated branches and self-exclusion; the root-parent quirk of `parent_of` on `location_id` is recorded by a test. Odoo case: `test_proc_rule.py:459-490`. The caller raises `ValidationError` with the returned name. |
| `_check_scrap_location` | `201-208` | `findScrapLocationConflict` | **Ported**, verified for an inventory location used by a manufacturing type, another code, another destination and a non-inventory location. The caller raises `ValidationError`. |
| `_get_putaway_strategy` | `293-371` | `selectPutawayRules`, `resolvePutawayFallback` | **Partially ported**: product/category/package-type rule filtering, specificity sort and the view fallback. `_get_putaway_location` (`:330-366`) reads quants, move lines and storage categories, so it needs records and is not ported. |
| `should_bypass_reservation` | `406-408` | `shouldBypassReservation` | **Ported**, verified for the four virtual usages and for internal/view. |
| `_compute_display_name`, `_compute_weight`, `_search_is_empty`, `write`, `unlink`, `name_create` | `116-126, 136-143, 210-289` | none | **Out of scope**: display strings, ORM aggregation, search domains and DML. |

### `stock.warehouse` (`stock_warehouse.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_check_multiwarehouse_group` | `308-326` | `checkMultiwarehouseGroup` | **Ported** as a decision: remove the group, add the groups, or enable multi-locations through settings first. Verified for no warehouse, one warehouse with and without the group, several warehouses with each group combination and per-company maxima. The group writes and bus notification are the caller's. |
| `_check_reception_resupply` | `875-883` | `selectReceptionResupplyRuleIds` | **Ported** as rule selection: push rules of resupply routes from these warehouses with a transit source. Verified including non-push, non-transit, another warehouse and no route. The destination write is the caller's. |
| `_check_delivery_resupply` | `885-900` | `checkDeliveryResupply` | **Ported** as rule selection plus the target picking type: non-push rules into transit from the warehouse stock location, on a resupply route from these warehouses or on the MTO route; outgoing type for ship-only delivery, pick type otherwise. Verified for both step modes and each excluded condition. The picking-type write is the caller's. |
| `create`, `write`, `unlink`, `_create_or_update_sequences_and_picking_types`, route creation | `90-306, 327-874, 902+` | none | **Out of scope**: DML, sequences, routes and warehouse bootstrapping. |

### `stock.picking` (`stock_picking.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_has_tracking` | `223-225` | `computeHasTracking` | **Ported**, verified for no move, lot, serial, none and a move without product. |
| `_compute_move_type` | `228-230` | `computeMoveType` | **Ported**, verified for both shipping policies. |
| `_compute_state` | `330-376` | `computePickingState` | **Ported**, verified for no move, another picking's moves, any draft, all cancel, cancel/done with scrapped and real cancels, a non-scrap done move, the bypass shortcut with and without make-to-order, partially available reporting assigned and the reserved case (Odoo cases: `test_move.py:5330-5373`). |
| `stock.move._get_relevant_state_among_moves` | `stock_move.py:1482-1522` | `getRelevantStateAmongMoves` | **Ported**, verified for empty and finished sets, zero-demand assigned moves, the deliver-all-at-once branches and the partially-available branch. Python's stable sort order is preserved from the caller's move order. |
| `_compute_scheduled_date` | `379-388` | `computeScheduledDate` | **Ported**, verified for an unsaved picking, direct (earliest) and one (latest), and the current-date/now fallbacks (Odoo case: `test_move.py:6286-6315`). `move.date` is required in Odoo, so dates are non-null. |
| `_compute_products_availability` | `271-301` | `computeProductsAvailability` | **Partially ported**: the state decision (available, late, expected) and the forecast date. Verified for the state/type filter, shortage, draft comparison against zero, no product, UoM precision, and expected dates before/after/without a scheduled date. The display strings ("Available", "Not Available", "Exp %s") are **out of scope**; the caller renders them. |
| `_compute_has_deadline_issue`, `_compute_show_check_availability`, `_compute_show_allocation` | `233-236, 500-523` | none | **Out of scope**: UI flags and buttons. |
| `_compute_display_name`, `_compute_bulk_weight`, `_compute_shipping_weight`, `_compute_shipping_volume`, `_compute_date_deadline`, `_compute_location_id`, `_compute_location_dest_id`, `_set_scheduled_date` | `206-220, 390-449, 452-460, 525-553` | none | **Out of scope**: display names, aggregations, defaults and DML. |

## Verified versus unknown

**Verified** by `packages/addon-stock/tests/` (94 tests, 119 expects across five
files): the listed pure cases of the location hierarchy and constraints,
warehouse assignment, putaway rule selection, warehouse group/resupply
selection, picking move/state/scheduled-date and products availability.
Expected values are transcribed from the Odoo source; the warehouse,
replenish, complete-name and scheduled-date cases also follow the cited Odoo
tests. No differential run against a live Odoo is included in this slice.

**Unknown**: ORM compute/store/inverse wiring and dependency triggers,
multi-record recordsets, context and company-dependent values, active-record
filtering in the searches, access rules, real database values, the
quant-driven `_get_putaway_location` and storage-category capacity rules,
warehouse/route/sequence creation, the group and bus writes, the resupply rule
writes, picking reservations and operations, backorders, valuation, display
strings and endpoints.

Evidence: `odoo-old/addons/stock/models/{stock_location,stock_warehouse,
stock_picking,stock_move}.py`, `odoo-old/addons/stock/tests/{test_warehouse,
test_proc_rule,test_stock_flow,test_move}.py`, the stock schema map in
`packages/pkg-db/docs/schema-stock-map.md`, `docs/diff/foundation-storage.md`,
and the tests under `packages/addon-stock/tests/`.
