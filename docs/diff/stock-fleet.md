# Stock fleet

## Scope

Odoo 20 `stock_fleet` links stock operations to the fleet: vehicle capacity on
batches, docks on operation types, and CMR report printing. Its model code is
in `addons/stock_fleet/models/`: `stock_picking_batch.py` (113 lines),
`stock_picking.py` (72), `stock_warehouse.py` (23) and
`fleet_vehicle_model.py` (31).

This slice adds `packages/addon-stock-fleet`, a deep module with one root
entry point, `index.ts`, and `lib/` private. It sits in tier 4 of
`.dependency-cruiser.cjs`, above `addon-stock` (tier 3); it imports
`@odoo/addon-stock` for the `stock.location` tree vocabulary used by the
location reset. `fleet.vehicle.model.category` is extended by name only: the
category's base display name, capacities and UoM labels are inputs, so no
`addon-fleet` helper is imported. Tests import the package through its root
entry only.

Out of scope: views, data, i18n, report templates
(`report/report_picking_batch.xml`, `report/report_picking_cmr.xml`,
`report/stock_fleet_reports.xml`), and every ORM write, create/write hook,
report rendering and action cleanup. Pure functions take those results as
plain values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/stock_fleet/models/` unless stated otherwise).

"Ported" means the pure body is in `addon-stock-fleet` and unit-tested; it
does not mean the ORM wiring or DML around it is ported.

## Method mapping

### `fleet.vehicle.model.category` (`fleet_vehicle_model.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `weight_capacity`, `volume_capacity` fields | `10, 12` | inputs | **Out of scope**: plain stored floats. |
| `_compute_display_name` | `15-25` | `computeVehicleModelCategoryDisplayName` | **Ported**: the capacity list appended in parentheses. Gap: `format_list` is the caller's locale join. Evidence: `tests/fleet-vehicle-model.test.ts`, 3 tests. |
| `_compute_weight_capacity_uom_name` | `27-28` | none | **Out of scope**: reads `product.template`'s ir.config_parameter helper (addon-product); the label is an input. |
| `_compute_volume_capacity_uom_name` | `30-31` | none | **Out of scope**: same. |

### `stock.picking.batch` (`stock_picking_batch.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_end_date` | `34-38` | `computeBatchEndDate` | **Ported**: scheduled date plus one hour when unset or before it. Evidence: `tests/stock-picking-batch.test.ts`, 3 tests. |
| `_compute_vehicle_category_id` | `40-43` | `computeVehicleCategoryId` | **Ported**. Evidence: `tests/stock-picking-batch.test.ts`, 1 test. |
| `_compute_dock_id` | `45-51` | `computeDockId` | **Ported**: a changed type clears the dock, a single allowed picking location sets it. Evidence: `tests/stock-picking-batch.test.ts`, 4 tests. |
| `_compute_weight_uom_name`, `_compute_volume_uom_name` | `53-57` | none | **Out of scope**: ir.config_parameter reads; the labels are inputs. |
| `_compute_driver_id` | `59-62` | `computeDriverId` | **Ported**. Evidence: the shared vehicle compute test of the row above. |
| `_compute_capacity_percentage` | `64-73` | `computeCapacityPercentage` | **Ported**: 100 times load over capacity, False without capacity. Evidence: `tests/stock-picking-batch.test.ts`, 2 tests. |
| `create` | `77-82` | none | **Out of scope**: an ORM create; its ordering and dock side effects are ported separately. |
| `write` | `84-88` | none | **Out of scope**: an ORM write; the dock side effect is ported separately. |
| `order_on_zip` | `91-94` | `orderPickingsOnZip` | **Ported**: stable zip order, unset zip as the empty string, sequence from zero. Evidence: `tests/stock-picking-batch.test.ts`, 1 test. |
| `_set_moves_destination_to_dock` | `97-104` | `planMovesDestinationToDock` | **Ported** as the write plan: reset, destination for internal/incoming, source otherwise. Evidence: `tests/stock-picking-batch.test.ts`, 3 tests. |
| `_get_merged_batch_vals` | `106-113` | `computeMergedBatchVals` | **Ported**. Evidence: `tests/stock-picking-batch.test.ts`, 1 test. |

### `stock.picking.type` and `stock.picking` (`stock_picking.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `auto_print_cmr_report`, `dispatch_management` fields | `12-19` | inputs | **Out of scope**: plain stored booleans. |
| `dock_ids` field and `_compute_dock_ids` | `20-31` | `computeDockIds` | **Ported** for the clear decision; the many2many write and its domain are the ORM's. Evidence: `tests/stock-picking.test.ts`, 2 tests. |
| `zip` related field | `37` | input | **Out of scope**: a related field. |
| `_search_zip` | `39-42` | `searchZipDomain` | **Ported**: the partner zip domain, null for negative operators. Evidence: `tests/stock-picking.test.ts`, 2 tests. |
| `StockPicking.write` | `44-53` | `planPickingBatchWrite` | **Ported** as the plan (push the dock or reset). **Out of scope**: the write itself. Evidence: `tests/stock-picking.test.ts`, 3 tests. |
| `_reset_location` | `55-58` | `selectMovesToResetLocation` | **Ported** for the move selection (`_child_of`, location itself included). **Out of scope**: the write. Evidence: `tests/stock-picking.test.ts`, 2 tests. |
| `_get_autoprint_report_actions` | `60-72` | `planAutoprintReportActions` | **Ported** as the report plan (batch or picking report, res ids). **Out of scope**: `env.ref`, `report_action`, `clean_action` and the super actions. Evidence: `tests/stock-picking.test.ts`, 3 tests. |

### `stock.warehouse` (`stock_warehouse.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_picking_type_update_values` | `7-23` | `computePickingTypeUpdateValues` | **Ported**: dispatch management per delivery step and the outgoing dock link. Evidence: `tests/stock-warehouse.test.ts`, 4 tests. |

## Unknown

- `format_list(..., 'unit-short')` is locale-dependent in Odoo and has no Odoo
  test here; the port takes the join as an input and does not claim a locale.
- The weight and volume UoM labels come from
  `product.template._get_weight_uom_name_from_ir_config_parameter`, which is
  not ported in `addon-product`; the labels are inputs and their
  ir.config_parameter lookup is not verified.
- The report templates' layout and the CMR action cleanup are not inspected;
  only the model decision that builds the action is ported.

## Intentional differences

- Datetime values are JavaScript `Date` objects, as in `addon-stock`'s
  picking scheduled-date compute, instead of Odoo's naive UTC strings.
- The many2many `Command.link` is the Odoo command tuple `[4, id]`; the
  many2many writes themselves are the caller's.
- Recordset relations (`vehicle_id`, `dock_id`, `allowed_dock_ids`, moves) are
  already-resolved ids; the ORM reads and writes are not ported.
