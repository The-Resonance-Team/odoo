# Stock dropshipping

## Scope

Odoo 20 `stock_dropshipping` (Drop Shipping) adds a dropship operation type
and a procurement route that sends goods straight from a vendor to the
customer. This slice ports its pure behavior into
`packages/addon-stock-dropshipping`: one root entry point,
`packages/addon-stock-dropshipping/index.ts`, with `lib/` private. Tests
import only that root file.

Out of scope: models, tables, views, data, i18n, controllers, assets, hooks and
all ORM/DML. The package takes plain values; recordsets, fields, sequences,
picking types, rules, writes, messages and actions stay with the caller.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/stock_dropshipping/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure decision is in `addon-stock-dropshipping` and asserted
by a unit test; it does not mean the ORM wiring behind it is ported.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-stock-dropshipping` sits in tier 5 because it imports
`@odoo/addon-stock-account` (tier 4) for the location predicate and
`@odoo/addon-uom` (tier 1) for the HALF-UP quantity conversion. The Odoo
manifest depends on `sale_purchase_stock`; only the imports the port really
makes are represented in the tier order.

Every method below maps to the rewrite's unit tests, named by the Odoo test
only when an Odoo test asserts the same expectation.

## Method mapping

### `purchase.order` / `purchase.order.line` (`models/purchase.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `dropship_picking_count` field | `13` | `computePickingCounts` | **Ported** as its compute (the field itself is storage, the caller's). Evidence: `tests/counts.test.ts`, 4 tests. |
| `_compute_incoming_picking_count` | `16-21` | `computePickingCounts` | **Ported, verified**: the base count minus the dropship pickings, plus the dropship count (:19-21). Odoo `test_00_dropship` asserts incoming 0 and dropship 1 when the only picking is a dropship. Evidence: `tests/counts.test.ts`, 4 tests. |
| `action_view_picking` | `23-24` | `splitPickingIdsByDropship` | **Ported** for the picking selection (non-dropship). Building and returning the action is the caller's. Evidence: `tests/picking.test.ts`, 2 tests. |
| `action_view_dropship` | `26-27` | `splitPickingIdsByDropship` | **Ported** for the picking selection (dropship). Evidence: `tests/picking.test.ts`, 2 tests. |
| `_get_allowed_picking_code` | `30-32` | `getAllowedPickingCodes` | **Ported**: the base codes plus `'dropship'`. Evidence: `tests/purchase.test.ts`, 2 tests. |
| `_prepare_reference_vals` | `34-39` | `prepareReferenceVals` | **Ported**: exactly one distinct sale order is linked (`Command.link` is the caller's write). Evidence: `tests/purchase.test.ts`, 4 tests. |
| `_is_dropshipped` | `41-43` | `isDropshipPickingType` | **Ported**: a picking type with code `dropship`; no picking type is false. Evidence: `tests/purchase.test.ts`, 2 tests. |
| `_should_set_dest_address` | `45-46` | `shouldSetDestAddress` | **Ported**: super or dropshipped. Odoo `test_dest_address_when_changing_po_to_dropship` asserts the destination address appears once the type is dropship. Evidence: `tests/purchase.test.ts`, 2 tests. |
| `_create_picking` | `48-87` | `shouldSplitDropshipPicking`, `groupPurchaseLinesBySaleOrder`, `assignMoveSequences` | **Ported** for three decisions: the multi-sale-order filter (:48-57), the per-sale-order line grouping (:61-65) and the date-ordered `sequence = position * 5` (:73-74). Gap: creating pickings and moves, the superuser picking values, the origin-link message (:76-81), `_get_impacted_pickings` and the final `action_confirm` are ORM side effects. Evidence: `tests/purchase.test.ts`, 12 tests. |
| `PurchaseOrderLine._is_dropshipped` | `92-93` | `isDropshipPickingType` | **Ported**: it delegates to the order, so the order's picking type code is the decision. Evidence: `tests/purchase.test.ts`, 2 tests. |

### `sale.order` / `sale.order.line` (`models/sale.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `dropship_picking_count` field | `10` | `computePickingCounts` | **Ported** as its compute (the field itself is storage). Evidence: `tests/counts.test.ts`, 4 tests. |
| `_compute_picking_ids` | `13-18` | `computePickingCounts` | **Ported, verified**: the delivery count minus the dropship pickings, plus the dropship count (:16-18). Odoo `test_00_dropship` asserts delivery 0 and dropship 1 when the only picking is a dropship. Evidence: `tests/counts.test.ts`, 4 tests. |
| `action_view_delivery` | `20-21` | `splitPickingIdsByDropship` | **Ported** for the picking selection (non-dropship); the action is the caller's. Evidence: `tests/picking.test.ts`, 2 tests. |
| `action_view_dropship` | `23-24` | `splitPickingIdsByDropship` | **Ported** for the picking selection (dropship). Evidence: `tests/picking.test.ts`, 2 tests. |
| `_compute_is_mto` | `30-40` | `computeIsMto` | **Ported**: skip a hidden widget or an MTO line (:33), take line routes or else product plus category routes (:34), and set MTO when a rule's picking type goes supplier → customer (:35-39). Evidence: `tests/sale.test.ts`, 7 tests. |
| `_get_qty_procurement` | `42-54` | `computeQtyProcurement` | **Ported**: when a non-cancelled dropshipped purchase line exists and every purchase line is for the sale line's product, sum the non-cancelled quantities converted to the sale UoM with HALF-UP; else keep the base quantity. The conversion is `@odoo/addon-uom`'s `computeQuantity`. Evidence: `tests/sale.test.ts`, 7 tests. |
| `_compute_product_updatable` | `56-61` | `computeProductUpdatable` | **Ported**: a purchase user cannot edit a line that has purchase lines (:59-61). Evidence: `tests/sale.test.ts`, 3 tests. |
| `_purchase_service_prepare_order_values` | `63-72` | `preparePurchaseServiceOrderValues` | **Ported**: when a supplier-to-customer picking type exists (lowest sequence, company-scoped), set the shipping partner as destination and that type as picking type (:65-72). Evidence: `tests/sale.test.ts`, 4 tests. |

### `stock.rule` (`models/stock.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_procurements_to_merge_groupby` | `11-15` | `prependSaleLineMergeGroup` | **Ported**: the sale line id is prepended to purchase_stock's merge key so different sale lines never merge. Evidence: `tests/stock.test.ts`, 2 tests. |
| `_compute_picking_type_code_domain` | `17-22` | `computePickingTypeCodeDomain` | **Ported**: a `buy` rule appends `dropship` to the base domain. Evidence: `tests/stock.test.ts`, 3 tests. |
| `_get_rule_domain` | `24-30` | `addSaleCompanyToRuleDomain` | **Ported** for the added condition: with a `sale_line_id` and a company, the domain also requires that company (:27-28). Gap: stock's own base domain (`location_dest_id in`, `action != push`, and its superuser company restriction) is `addon-stock`'s scope and is an input. Evidence: `tests/stock.test.ts`, 4 tests. |

### `stock.picking` / `stock.picking.type` / `stock.lot` (`models/stock.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `is_dropship` field | `34` | `computeIsDropshipPicking` | **Ported** as its compute (the field is storage). |
| `_compute_is_dropship` | `37-41` | `computeIsDropshipPicking` | **Ported**: supplier (or company-less transit) source and customer (or company-less transit) destination. It reuses `addon-stock-account`'s `isDropshipped` location predicate. Evidence: `tests/picking.test.ts`, 5 tests. |
| `_is_to_external_location` | `43-46` | `isToExternalLocation` | **Ported**: super or `is_dropship`. Evidence: `tests/picking.test.ts`, 2 tests. |
| `code` selection_add | `51-53` | `DROPSHIP_PICKING_TYPE_CODE`, `dropshipCodeOndelete` | **Ported** for the added value and the ondelete plan (archive as outgoing). The ORM write is the caller's. Evidence: `tests/stock.test.ts`, 2 tests. |
| `_compute_default_location_src_id` | `54-58` | `computeDefaultLocationSrcId` | **Ported**: dropship types source from the supplier location (:56-57), the base codes keep stock's incoming/warehouse choice. Evidence: `tests/stock.test.ts`, 2 tests. |
| `_compute_default_location_dest_id` | `60-65` | `computeDefaultLocationDestId` | **Ported**: dropship types deliver to the customer location (:62-63). Odoo `test_delivery_type` asserts an incoming type switched to outgoing gets the warehouse as source and the customer as destination. Evidence: `tests/stock.test.ts`, 3 tests. |
| `_compute_warehouse_id` | `67-72` | `computeWarehouseId` | **Ported**: after stock's company-warehouse fallback, a dropship type has no warehouse (:70-72). Evidence: `tests/stock.test.ts`, 2 tests. |
| `_compute_show_picking_type` | `74-78` | `computeShowPickingType` | **Ported**: a dropship type is shown (:76-78). Evidence: `tests/stock.test.ts`, 2 tests. |
| `_compute_show_return_picking_type` | `80-84` | `computeShowReturnPickingType` | **Ported**: a dropship type allows returns (:82-84). Evidence: `tests/stock.test.ts`, 2 tests. |
| `StockLot._get_outgoing_domain` | `88-92` | `computeOutgoingLotDomain` | **Ported**: the base domain OR (customer destination AND supplier source). Odoo `test_search_lot_partner_from_dropship` uses this domain to find the dropshipped lot from the customer. Evidence: `tests/stock.test.ts`, 2 tests. |

### `stock.move.line` (`models/stock_move_line.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_lot_partner` | `7-12` | `selectLotPartner` | **Ported**: for a dropship picking, the purchase destination address or else the sale shipping partner; otherwise the base partner. Odoo `test_dropshipped_lot_last_delivery` expects the customer as lot partner after the dropship delivery. Evidence: `tests/move-line.test.ts`, 4 tests. |
| `_action_done` | `14-20` | `planLotPartnerLinks` | **Ported** for the lot/partner plan of the dropship lines after validation. Gap: running the base action and writing `lot_id.partner_ids |= partner` are ORM side effects. Evidence: `tests/move-line.test.ts`, 4 tests. |

### `account.move.line` (`models/account_move_line.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_use_inventory_valuation` | `7-13` | `useInventoryValuation` | **Ported**: the base decision only survives when no related sale or purchase move is dropshipped (:10-13). Evidence: `tests/valuation.test.ts`, 4 tests. |

### `product.product` (`models/product.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_description` | `9-13` | `selectPickingDescription` | **Ported**: a dropship picking uses `description_pickingout` or the display name (:10-11); other types keep the base description. Odoo `test_00_dropship` asserts the dropship move description is `description_pickingout`, not the internal note. Evidence: `tests/picking.test.ts`, 3 tests. |

### `res.company` (`models/res_company.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_create_dropship_sequence` | `13-25` | `dropshipSequenceValues` | **Ported** for the values (`Dropship (name)`, code `stock.dropshipping`, `DS/`, padding 5). The `ir.sequence` create is the caller's. Evidence: `tests/company.test.ts`, 1 test. |
| `create_missing_dropship_sequence` | `27-31` | `missingCompanyIds` | **Ported** for the set difference (companies without a sequence); the search and create are the caller's. Evidence: `tests/company.test.ts`, 3 tests. |
| `_create_per_company_sequences` | `33-37` | `dropshipSequenceValues` | **Ported** as the same sequence values; the hook (super plus create) is ORM. |
| `_create_dropship_picking_type` | `40-59` | `dropshipPickingTypeValues` | **Ported** for the values (warehouse-less dropship type, supplier source, customer destination, no existing lots). The create is the caller's. Evidence: `tests/company.test.ts`, 1 test. |
| `create_missing_dropship_picking_type` | `61-65` | `missingCompanyIds` | **Ported** for the set difference; the search and create are the caller's. Evidence: `tests/company.test.ts`, 3 tests. |
| `_create_per_company_picking_types` | `69-73` | `dropshipPickingTypeValues` | **Ported** as the same picking type values; the hook is ORM. |
| `_create_dropship_rule` | `76-102` | `selectDropshipPickingType`, `dropshipRuleValues` | **Ported** for the picking type selection (:81-88, lowest sequence of the company's supplier-to-customer types) and the buy rule values (:90-102). The create is the caller's. Evidence: `tests/company.test.ts`, 6 tests. |
| `create_missing_dropship_rule` | `104-110` | `missingCompanyIds` | **Ported** for the set difference on the route; the search and create are the caller's. Evidence: `tests/company.test.ts`, 3 tests. |
| `_create_per_company_rules` | `112-116` | `dropshipRuleValues` | **Ported** as the same rule values; the hook is ORM. |

### `stock.replenish.mixin` (`models/stock_replenish_mixin.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_allowed_route_domain` | `10-13` | `excludeDropshipRouteDomain` | **Ported**: the base route domain AND `id != dropship route`. Odoo `test_product_replenish_wizard_excludes_dropship_routes` asserts the dropship route is not offered. Gap: the ORM search of `stock.route` is the caller's. Evidence: `tests/stock.test.ts`, 2 tests. |

### Hooks, data and views

| Odoo 20 file | Rewrite entry point | Status |
| --- | --- | --- |
| `__init__.py` `uninstall_hook` | none | **Out of scope**: archives the dropship picking types (`search(...).active = False`), a storage write. |
| `data/stock_data.xml`, `data/stock_dropshipping_demo.xml` | none | **Out of scope**: XML data records (route, rule, picking type, sequence). |
| `views/sale_order_views.xml`, `views/stock_picking_views.xml`, `views/purchase_order_views.xml` | none | **Out of scope**: QWeb views. |
| `i18n/` | none | **Out of scope**: translations. |

## Gaps

- `PurchaseOrder._create_picking` (:48-87): the pure filters and ordering are
  ported, but the picking and move creation, the superuser picking values, the
  origin-link message, impacted forward pickings and confirmation are not.
  `addon-purchase-stock` owns the procurement side of that chain.
- `StockMoveLine._action_done` (:14-20): the lot-partner plan is ported; the
  base validation and the write are not.
- `res.company` creation methods: the values and the "missing" selections are
  ported; creating sequences, picking types and rules is not. The sequence
  name is an English constant, as in Odoo, and the caller translates.
- `uninstall_hook`: archives picking types, a storage write.
- Views, data files and translations.
- Odoo integration tests under `addons/stock_dropshipping/tests` that need a
  database stay unported: `test_dropship.py` (procurement, reservations,
  returns, merging, partner propagation), `test_dropship_variant_description.py`
  (the vendor-language attribute block is rendered by product and
  sale/purchase code, not by this addon), `test_lifo_price.py`,
  `test_procurement_exception.py`, `test_purchase_order.py` and
  `test_stockvaluation.py` (stock/account valuation, already covered by
  `addon-stock-account`'s own ledger). Their pure expectations that this
  addon really owns are ported above: the dropship counts, the picking
  description, the default locations, the lot partner and the route exclusion.
- `test_dropship_variant_description.py`: the attribute block language is a
  translation concern; the pure data (attribute and value names per language)
  is the caller's.
