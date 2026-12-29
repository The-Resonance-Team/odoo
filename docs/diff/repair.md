# Repair

## Scope

Odoo 20 `repair` (Repairs) manages repair orders, repair parts/services, and
their links to stock, sales and invoicing. This slice adds the pure,
database-free behavior in `packages/addon-repair`: one root entry point,
`packages/addon-repair/index.ts`, with `lib/` private. Tests import only that
root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-repair` sits in tier 1 (no workspace package imports); Odoo manifest
dependencies (`sale_stock`, `sale_management`) are not represented as TS
imports because the port takes plain values.

Out of scope: ORM models/records, stock moves/pickings/quant operations, sale
order and invoice creation side effects, wizards, views, reports, assets, mail,
controllers, security, and DML.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/repair/` unless stated otherwise). Line numbers are
that checkout's.

"Ported" means the pure decision is in `addon-repair` and unit-tested; it does
not mean the ORM wiring or business flow is ported.

## Method mapping

### `repair.order` (`models/repair.py`)

| Odoo 20 method / symbol | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `MAP_REPAIR_TO_PICKING_LOCATIONS` | `13-18` | `MAP_REPAIR_TO_PICKING_LOCATIONS`, `getRepairLocationField` | **Ported, verified**. Evidence: `tests/repair.test.ts` "maps repair locations to picking type defaults". |
| state/priority/search-date selections, default constants | `43-75`, `179-181` | `REPAIR_STATE_SELECTION`, `REPAIR_PRIORITY_SELECTION`, `REPAIR_SEARCH_DATE_CATEGORIES`, `REPAIR_OPERATION_CODE` | **Ported, verified** for the exported constant values. Evidence: `tests/repair.test.ts` "exposes selections and operation code". |
| `_compute_can_create_sale_or_invoice` | `260-286` | `computeCanCreateSaleOrInvoice`, `computeCanCreateExtraInvoice` | **Ported, verified** for the boolean decisions. Evidence: `tests/repair.test.ts` sale/invoice creation decision cases. |
| `_compute_uom_id` | `288-294` | none | **Gap**: depends on product record/uom; no pure helper added beyond what callers can do directly. |
| `_compute_lot_id` | `296-302` | none | **Gap**: depends on record relations and lot recordsets. |
| `_compute_picking_type_id` / `_default_picking_type_id` / `_get_picking_type` | `29-31`, `304-309`, `681-713` | none | **Out of scope**: warehouse/user/company lookup and ORM search. |
| `_compute_location_id` / `_compute_product_location_src_id` / `_compute_product_location_dest_id` / `_compute_recycle_location_id` / `_get_location` | `311-329`, `678-679` | `getRepairLocationField` | **Partially ported, verified**: field mapping is ported; location assignment from picking type records is out of scope. |
| `_compute_parts_availability` / `_compute_availability_boolean` | `331-377` | `computePartsAvailability` | **Partially ported, verified** for the core decision given resolved forecast values/dates. UoM compare, `forecast_expected_date` computation, and `format_date` label are out of scope. Evidence: `tests/repair.test.ts` availability cases. |
| `_compute_has_uncomplete_moves` | `361-365` | `hasUncompleteMoves` | **Ported, verified** for quantity-vs-demand comparison. UoM compare object is not ported. Evidence: `tests/repair.test.ts`. |
| `_compute_unreserve_visible` / reserve_visible | `367-377` | `computeReserveVisibility` | **Ported, verified**. Evidence: `tests/repair.test.ts`. |
| `_compute_product_qty` | `235-247` | `computeProductQtyFromPicking` | **Ported, verified** for the branching decision given aggregated quantities. Picking/move/lot reads are out of scope. Evidence: `tests/repair.test.ts`. |
| `_compute_picking_type_visible` | `226-233` | `computePickingTypeVisible` | **Ported, verified**. Evidence: `tests/repair.test.ts`. |
| `_compute_validate_button_style` | `387-395` | `computeValidateButtonStyle` | **Ported, verified**. Evidence: `tests/repair.test.ts`. |
| `action_validate` negative quantity guard | `643-647` | `hasNegativeMoveQty` | **Ported, verified** for the guard decision. Evidence: `tests/repair.test.ts`. |
| `action_repair_cancel` done guard | `519-527` | `canCancelRepair` | **Ported, verified** for the guard decision. Evidence: `tests/repair.test.ts`. |
| `action_repair_end` confirmed guard / warning flow | `620-642` | `isRepairEndAllowed` | **Partially ported, verified** for the state guard. The consumption warning action/context/lines are out of scope. Evidence: `tests/repair.test.ts`. |
| `action_repair_done` preconditions | `555-618` | `shouldPickMovesOnEnd`, `needsLotForRepairProduct` | **Partially ported, verified** for move-picking and lot-required decisions. Move creation, owner selection, valuation and state writes are out of scope. Evidence: `tests/repair.test.ts`. |
| `_get_sale_order_values` | `730-738` | `computeSaleOrderValues` | **Ported, verified**. Evidence: `tests/repair.test.ts`. |
| `_create_sale_order` guards | `740-765` | `guardCreateSaleOrder` | **Ported, verified** for the already-linked / missing-partner guards. Sale order creation and line creation are out of scope. Evidence: `tests/repair.test.ts`. |
| `_update_sale_order_line_price` / `_update_invoice_line_price` | `715-729` | none | **Gap**: warranty price zeroing vs recompute depends on ORM records/methods. |
| `_get_product_catalog_domain` / `_get_action_add_from_catalog_extra_context` / `_catalog_prepare_new_line_vals` | `775-800` | none | **Gap**: catalog/domain/action context is UI/ORM-facing; not ported. |
| `action_repair_cancel_draft` / `_action_repair_confirm` / `action_create_invoice` / `action_*_view` / `print_repair_order` | various | none | **Out of scope**: ORM workflows/actions. |

### `stock.move` (`models/stock_move.py`)

| Odoo 20 method / symbol | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `MAP_REPAIR_LINE_TYPE_TO_MOVE_LOCATIONS_FROM_REPAIR` | `8-12` | `MAP_REPAIR_LINE_TYPE_TO_MOVE_LOCATIONS_FROM_REPAIR`, `REPAIR_LINE_TYPES` | **Ported, verified**. Evidence: `tests/repair.test.ts`. |
| `_is_consuming` | `289-290` | `isRepairConsumingMove` | **Ported, verified**. Evidence: `tests/repair.test.ts`. |
| `_should_be_assigned` | `308-311` | `shouldAssignRepairMove` | **Ported, verified**. Evidence: `tests/repair.test.ts`. |
| `_split` | `313-317` | `shouldSplitRepairMove` | **Ported, verified** for the repair short-circuit decision. Evidence: `tests/repair.test.ts`. |
| `action_show_details` | `319-323` | `repairMoveShowDetailsContext` | **Ported, verified**. Evidence: `tests/repair.test.ts`. |
| `_get_repair_locations` / `_set_repair_locations` / compute methods / CRUD / sale/invoice sync | various | none | **Out of scope**: ORM record access, DML, sale/invoice synchronization. |

### `stock.warehouse` (`models/stock_warehouse.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_sequence_values` | `15-26` | `buildRepairSequenceValues` | **Ported, verified**. Evidence: `tests/repair.test.ts`. |
| `_get_picking_type_create_values` | `28-55` | `buildRepairPickingTypeCreateValues` | **Ported, verified** for value mapping. The production/scrap location lookup and error raising are out of scope. Evidence: `tests/repair.test.ts`. |
| `_get_picking_type_update_values` | `57-65` | `buildRepairPickingTypeUpdateValues` | **Ported, verified**. Evidence: `tests/repair.test.ts`. |
| `_generate_global_route_rules_values` | `82-107` | `buildRepairMtoRuleValues` | **Ported, verified** for the rule value shape. Route/location lookup and naming are caller inputs. Evidence: `tests/repair.test.ts`. |
| `_get_production_location` / `_create_missing_locations` | `67-80` | none | **Out of scope**: ORM search/create and errors. |

### `product.template` / `product.product` (`models/product.py`)

| Odoo 20 method / symbol | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `service_tracking` adds `repair` | `34-35` | `REPAIR_SERVICE_TRACKING` | **Ported, verified** as constant marker. Evidence: `tests/repair.test.ts`. |
| `_get_saleable_tracking_types` | `38-40` | `REPAIR_SALEABLE_TRACKING_TYPES`, `isRepairSaleableTrackingType` | **Ported, verified**. Evidence: `tests/repair.test.ts`. |
| `_count_returned_sn_products_domain` / `_update_uom` | `8-31` | none | **Out of scope**: domain mutation with ORM super call and UoM write guard. |

### Other modules

| Odoo 20 file | Status and evidence |
| --- | --- |
| `models/sale_order.py` | **Gap/Out of scope**. Repair-order creation/cancel/confirm transitions and qty-delivered aggregation are ORM workflows; no pure helper ported. |
| `models/repair_service_line.py` | **Gap/Out of scope**. Service line CRUD/sync with sale/invoice lines is ORM/DML-heavy. |
| `models/stock_picking.py` | **Gap/Out of scope**. Picking type counts, action dicts, graph action, and repair return wizard context are ORM/UI behavior. |
| `models/stock_lot.py` | **Out of scope**: read_group computes and actions. |
| `models/res_partner.py` | **Out of scope**: read_group/count aggregation and action stats. |
| `models/account_move.py` | **Out of scope**: action dict. |
| `models/account_move_line.py` | **Gap**: name/cogs/valuation decisions depend on ORM relations and super calls. |
| `models/stock_move_line.py` | **Gap**: trivial predicate depends on move relation; not ported. |
| `tests/test_repair.py`, `tests/test_anglo_saxon_valuation.py`, `tests/test_rules_installation.py` | **Unknown/Out of scope** for direct porting: tests are integration/ORM-heavy; no pure Odoo test expectation was directly portable as an isolated unit assertion. |

## Verified versus unknown

**Verified** by `packages/addon-repair/tests/repair.test.ts` (source-derived
unit assertions): location/map constants, state/priority selections, sale or
invoice creation decisions, extra-invoice decision, validate button style,
negative-qty guard, cancel/end guards, uncomplete-move detection, reserve
visibility, pick-on-end decision, lot requirement, parts-availability decision,
picking product-qty decision, picking-type visibility, sale-order values and
creation guards, repair move consuming/assign/split/show-details decisions,
warehouse sequence/picking-type/rule value builders, and repair service-tracking
markers.

**Unknown**:

- Full parity of `_compute_parts_availability` with Odoo UoM `compare` and
  timezone/date formatting semantics (the port compares numeric/date inputs).
- Warehouse production/scrap location absence error behavior (ORM lookups).
- Sale-order/invoice synchronization semantics beyond the pure guards/values
  ported here.
- Anglo-Saxon valuation and stock-rule installation behavior (integration tests).

## Intentional differences

- Odoo recordsets/False are represented as plain values (`null`, bigint ids,
  arrays/objects).
- Functions return decisions/values; no ORM writes, actions, or exceptions.
- The parts-availability port takes already-resolved forecast numbers/dates
  instead of calling stock forecast APIs.
- `guardCreateSaleOrder` returns a structured result instead of raising
  `UserError`.
