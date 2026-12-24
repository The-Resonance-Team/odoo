# MRP subcontracting dropshipping

## Scope

Odoo 20 `mrp_subcontracting_dropshipping` pure behavior ported into
`packages/addon-mrp-subcontracting-dropshipping`. Storage, ORM, views, data and
controllers are out of scope; the ledger records gaps.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/mrp_subcontracting_dropshipping/`).

## Method mapping

### stock.move (`models/stock_move.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_is_dropshipped` | extended | `isDropshipped` | **Ported** as a decision helper combining the base dropship flag with the subcontractor parent-path and resupply checks. |
| `_is_resupply_dropship` | extended | `isResupplyDropship` | **Ported, verified** by smoke test. |
| `_is_resupply_dropship_of_dropshipped_production` | extended | `isResupplyDropshipOfDropshippedProduction` | **Ported** as a pure any-check over the supplied finished-move dropship flags. |
| `_is_dropshipped_returned` | extended | `isDropshippedReturned` | **Ported**. |
| `_is_purchase_return` | extended | `isPurchaseReturn` | **Ported**. |
| `_get_value_from_account_move` | extended | `getValueFromAccountMove` | **Ported** for the valuation scaling branch. |
| `_get_partner_id` | extended | `getMovePartnerId` | **Ported** for the dropshipping-route branch. |

### account.move.line (`models/account_move_line.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_use_inventory_valuation` | extended | `useInventoryValuation` | **Ported**. |

### purchase.order (`models/purchase.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_default_location_dest_id_is_subcontracting_loc` | extended | `computeDefaultLocationDestIdIsSubcontractingLoc` | **Ported**. |
| `_compute_dest_address_id` | extended | `computeDestAddressId` | **Ported**. |
| `onchange_picking_type_id` | extended | `computePickingTypeWarning` | **Ported** (warning decision only; translations stay with caller). |
| `_get_destination_location` | extended | `getDestinationLocation` | **Ported**. |
| `_get_final_location_record` | extended | `getFinalLocationRecord` | **Ported**. |

### stock.picking (`models/stock_picking.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_is_dropship` | extended | `computeIsDropship` | **Ported**. |
| `_get_warehouse` | extended | `getWarehouseForSubcontractMove` | **Ported**. |
| `_prepare_subcontract_mo_vals` | extended | `prepareSubcontractMoValsPickingType` | **Ported** for the picking type decision. |

### stock.warehouse.orderpoint (`models/stock_orderpoint.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_prepare_procurement_values` | extended | `prepareProcurementPartnerId` | **Ported** for the partner id decision. |

### stock.rule (`models/stock_rule.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_prepare_purchase_order` | extended | `preparePurchaseOrderPartnerId` | **Ported** for the partner id decision. |
| `_make_po_get_domain` | extended | `makePoGetDomainAddition` | **Ported** for the dest_address domain addition. |

### stock.replenish.mixin (`models/stock_replenish_mixin.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_allowed_route_domain` | extended | `getAllowedRouteExclusion` | **Ported** as the excluded route id. |

### stock.warehouse (`models/stock_warehouse.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_update_dropship_subcontract_rules` | extended | `partitionWarehousesForDropshipSubcontractRules` | **Ported** for the warehouse partition. |
| `update_global_route_dropship_subcontractor` | extended | `computeDropshipSubcontractorPickTypeActive`, `computeDropshippingRouteActive` | **Ported** for the active flags. |
| `_generate_global_route_rules_values` | extended | `getGlobalRoutePullRuleDefaults` | **Partially ported**: default values only; full rule construction is storage-backed. |

### res.company (`models/res_company.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_create_subcontracting_dropshipping_sequence` | extended | `buildSubcontractingDropshippingSequenceVals` | **Ported** as a value builder. |
| `_create_subcontracting_dropshipping_picking_type` | extended | `buildSubcontractingDropshippingPickingTypeVals` | **Ported** as a value builder. |
| `_create_subcontracting_dropshipping_rules` | extended | `buildSubcontractingDropshippingRuleVals` | **Ported** as a value builder. |

### stock.location (`models/stock_location.py` in mrp_subcontracting)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `is_subcontract` | extended | `isSubcontractLocation` | **Ported** as a subtree check. |

## Gaps

- All ORM/storage behavior (models, tables, controllers, views, sequences, rules creation) is out of scope; only pure value builders and decision helpers are ported.
- `_is_dropshipped` base implementation lives in `addon-stock`/`addon-stock-account`; this package ports only the subcontracting extension.
- `_is_resupply_dropship_of_dropshipped_production` traversal details depend on caller-supplied finished-move flags.
