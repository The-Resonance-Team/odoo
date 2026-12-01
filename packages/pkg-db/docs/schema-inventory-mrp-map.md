# Inventory, procurement and manufacturing storage map (slice S5)

> **Update:** the rule `rule:prisma:no-runtime-statutory-config` does not apply to this repository, so the "tax-blocked" tables and columns below are no longer blocked ([ADR 0010](../../../docs/adr/0010-odoo-shaped-tax-storage.md)). They are not yet ported; the text below is the historical record.

Slice S5 of the port stack: the `maintenance`, `stock`, `mrp`, `purchase` addons and the four small addons that
only extend them. It stores data only. It does not reserve stock, run procurement rules, plan production, value
inventory or post purchase accruals. A mapped field does not establish import support or Odoo behavior parity.

## Evidence profile

- Source: `odoo-old` (Odoo 20, commit `67611077d3eee3553491e6e6a8afe5d538dbeb7b`), read with the Python AST:
  `addons/maintenance`, `stock`, `mrp`, `purchase`, `stock_account`, `stock_maintenance`, `stock_sms`, `product_expiry`.
- Live columns: `packages/pkg-db/docs/evidence/odoo20-capture/c2-columns.csv`. Column set, nullability and storage type of every
  ported column come from it. A column that an S5 addon declares but the capture lacks is not ported (see below).
- Scope: S5 rows of `05-addon-order.csv` (local workflow notes, not committed).
- Not verified: no reference database was built for this slice, so constraint and index names are not compared with a
  real Odoo catalog. `docs/odoo-reference-core.md` covers only 4 S5 addons.

## Ported (65 tables, 33 sidecars, 68 columns on existing stock tables)

Column counts include `id` and the audit pair for tables with an `id`, and exclude the key column for sidecars.

| Odoo model or table | Rewrite model | Addon (tier) | Kind |
| --- | --- | --- | --- |
| `maintenance.equipment` | `MaintenanceEquipment` | maintenance (5) | Table with an `id`, 27 columns |
| `maintenance.equipment.category` | `MaintenanceEquipmentCategory` | maintenance (5) | Table with an `id`, 10 columns |
| `maintenance.request` | `MaintenanceRequest` | maintenance (5) | Table with an `id`, 26 columns |
| `maintenance.stage` | `MaintenanceStage` | maintenance (5) | Table with an `id`, 6 columns |
| `maintenance.team` | `MaintenanceTeam` | maintenance (5) | Table with an `id`, 8 columns |
| `maintenance_request_res_users_rel` | `MaintenanceRequestResUsers` | maintenance (5) | Relation table, 2 columns |
| `maintenance_stage_maintenance_team_rel` | `MaintenanceStageMaintenanceTeam` | maintenance (5) | Relation table, 2 columns |
| `maintenance_team_users_rel` | `MaintenanceTeamMember` | maintenance (5) | Relation table, 2 columns |
| `digest_digest` | `DigestDigestStock` | stock (8) | Sidecar, 2 columns |
| `picking_type_favorite_user_rel` | `PickingTypeFavoriteUser` | stock (8) | Relation table, 2 columns |
| `product.removal` | `ProductRemoval` | stock (8) | Table with an `id`, 5 columns |
| `product_category` | `ProductCategoryStock` | stock (8) | Sidecar, 2 columns |
| `product_category_stock_picking_type_rel` | `ProductCategoryStockPickingType` | stock (8) | Relation table, 2 columns |
| `product_product` | `ProductVariantStock` | stock (8) | Sidecar, 1 columns |
| `product_template` | `ProductTemplateStock` | stock (8) | Sidecar, 8 columns |
| `res_company` | `CompanyStock` | stock (8) | Sidecar, 9 columns |
| `res_partner` | `PartnerStock` | stock (8) | Sidecar, 3 columns |
| `stock.package.history` | `StockPackageHistory` | stock (8) | Table with an `id`, 13 columns |
| `stock.picking.batch` | `StockPickingBatch` | stock (8) | Table with an `id`, 13 columns |
| `stock.putaway.rule` | `StockPutawayRule` | stock (8) | Table with an `id`, 12 columns |
| `stock.reference` | `StockReference` | stock (8) | Table with an `id`, 4 columns |
| `stock.route` | `StockRoute` | stock (8) | Table with an `id`, 13 columns |
| `stock.rule` | `StockRule` | stock (8) | Table with an `id`, 22 columns |
| `stock.scrap.reason.tag` | `StockScrapReasonTag` | stock (8) | Table with an `id`, 6 columns |
| `stock.storage.category.capacity` | `StockStorageCategoryCapacity` | stock (8) | Table with an `id`, 7 columns |
| `stock.warehouse.orderpoint` | `StockWarehouseOrderpoint` | stock (8) | Table with an `id`, 21 columns |
| `stock_location_stock_picking_type_rel` | `StockLocationStockPickingType` | stock (8) | Relation table, 2 columns |
| `stock_move_stock_scrap_reason_tag_rel` | `StockMoveStockScrapReasonTag` | stock (8) | Relation table, 2 columns |
| `stock_package_history_stock_picking_rel` | `StockPackageHistoryStockPicking` | stock (8) | Relation table, 2 columns |
| `stock_package_type_stock_putaway_rule_rel` | `StockPackageTypeStockPutawayRule` | stock (8) | Relation table, 2 columns |
| `stock_package_type_stock_route_rel` | `StockPackageTypeStockRoute` | stock (8) | Relation table, 2 columns |
| `stock_reference_move_rel` | `StockReferenceMove` | stock (8) | Relation table, 2 columns |
| `stock_route_categ` | `StockRouteCateg` | stock (8) | Relation table, 2 columns |
| `stock_route_move` | `StockRouteMove` | stock (8) | Relation table, 2 columns |
| `stock_route_product` | `StockRouteProduct` | stock (8) | Relation table, 2 columns |
| `stock_route_warehouse` | `StockRouteWarehouse` | stock (8) | Relation table, 2 columns |
| `stock_wh_resupply_table` | `StockWhResupplyTable` | stock (8) | Relation table, 2 columns |
| `template_attribute_value_stock_move_rel` | `TemplateAttributeValueStockMove` | stock (8) | Relation table, 2 columns |
| `uom_uom` | `UnitOfMeasureStock` | stock (8) | Sidecar, 1 columns |
| `mrp.bom` | `MrpBom` | mrp (9) | Table with an `id`, 21 columns |
| `mrp.bom.byproduct` | `MrpBomByproduct` | mrp (9) | Table with an `id`, 11 columns |
| `mrp.bom.line` | `MrpBomLine` | mrp (9) | Table with an `id`, 11 columns |
| `mrp.production` | `MrpProduction` | mrp (9) | Table with an `id`, 37 columns |
| `mrp.production.group` | `MrpProductionGroup` | mrp (9) | Table with an `id`, 4 columns |
| `mrp.routing.workcenter` | `MrpRoutingWorkcenter` | mrp (9) | Table with an `id`, 12 columns |
| `mrp.unbuild` | `MrpUnbuild` | mrp (9) | Table with an `id`, 13 columns |
| `mrp.workcenter` | `MrpWorkcenter` | mrp (9) | Table with an `id`, 20 columns |
| `mrp.workcenter.capacity` | `MrpWorkcenterCapacity` | mrp (9) | Table with an `id`, 9 columns |
| `mrp.workcenter.productivity` | `MrpWorkcenterProductivity` | mrp (9) | Table with an `id`, 12 columns |
| `mrp.workcenter.productivity.loss` | `MrpWorkcenterProductivityLoss` | mrp (9) | Table with an `id`, 7 columns |
| `mrp.workcenter.productivity.loss.type` | `MrpWorkcenterProductivityLossType` | mrp (9) | Table with an `id`, 4 columns |
| `mrp.workcenter.tag` | `MrpWorkcenterTag` | mrp (9) | Table with an `id`, 5 columns |
| `mrp.workorder` | `MrpWorkorder` | mrp (9) | Table with an `id`, 25 columns |
| `mrp_bom_byproduct_product_template_attribute_value_rel` | `MrpBomByproductProductTemplateAttributeValue` | mrp (9) | Relation table, 2 columns |
| `mrp_bom_line_product_template_attribute_value_rel` | `MrpBomLineProductTemplateAttributeValue` | mrp (9) | Relation table, 2 columns |
| `mrp_production_group_rel` | `MrpProductionGroupLink` | mrp (9) | Relation table, 2 columns |
| `mrp_production_stock_lot_rel` | `MrpProductionStockLot` | mrp (9) | Relation table, 2 columns |
| `mrp_routing_workcenter_dependencies_rel` | `MrpRoutingWorkcenterDependencies` | mrp (9) | Relation table, 2 columns |
| `mrp_routing_workcenter_product_template_attribute_value_rel` | `MrpRoutingWorkcenterProductTemplateAttributeValue` | mrp (9) | Relation table, 2 columns |
| `mrp_unbuild_stock_lot_rel` | `MrpUnbuildStockLot` | mrp (9) | Relation table, 2 columns |
| `mrp_workcenter_alternative_rel` | `MrpWorkcenterAlternative` | mrp (9) | Relation table, 2 columns |
| `mrp_workcenter_mrp_workcenter_tag_rel` | `MrpWorkcenterMrpWorkcenterTag` | mrp (9) | Relation table, 2 columns |
| `mrp_workorder_dependencies_rel` | `MrpWorkorderDependencies` | mrp (9) | Relation table, 2 columns |
| `stock_move` | `StockMoveMrp` | mrp (9) | Sidecar, 12 columns |
| `stock_move_line` | `StockMoveLineMrp` | mrp (9) | Sidecar, 2 columns |
| `stock_package_history` | `StockPackageHistoryMrp` | mrp (9) | Sidecar, 1 columns |
| `stock_picking_type` | `StockPickingTypeMrp` | mrp (9) | Sidecar, 12 columns |
| `stock_reference_production_rel` | `StockReferenceProduction` | mrp (9) | Relation table, 2 columns |
| `stock_warehouse` | `StockWarehouseMrp` | mrp (9) | Sidecar, 11 columns |
| `stock_warehouse_orderpoint` | `StockWarehouseOrderpointMrp` | mrp (9) | Sidecar, 1 columns |
| `template_attribute_value_mrp_production_rel` | `TemplateAttributeValueMrpProduction` | mrp (9) | Relation table, 2 columns |
| `product_template` | `ProductTemplateProductExpiry` | product_expiry (9) | Sidecar, 5 columns |
| `stock_lot` | `StockLotProductExpiry` | product_expiry (9) | Sidecar, 5 columns |
| `stock_move_line` | `StockMoveLineProductExpiry` | product_expiry (9) | Sidecar, 2 columns |
| `stock_quant` | `StockQuantProductExpiry` | product_expiry (9) | Sidecar, 2 columns |
| `account_move_line` | `AccountMoveLinePurchase` | purchase (9) | Sidecar, 2 columns |
| `account_move_purchase_order_rel` | `AccountMovePurchaseOrder` | purchase (9) | Relation table, 2 columns |
| `product_category` | `ProductCategoryPurchase` | purchase (9) | Sidecar, 2 columns |
| `product_template` | `ProductTemplatePurchase` | purchase (9) | Sidecar, 2 columns |
| `product_template_attribute_value_purchase_order_line_rel` | `ProductTemplateAttributeValuePurchaseOrderLine` | purchase (9) | Relation table, 2 columns |
| `purchase.order` | `PurchaseOrder` | purchase (9) | Table with an `id`, 35 columns |
| `purchase.order.line` | `PurchaseOrderLine` | purchase (9) | Table with an `id`, 30 columns |
| `purchase_order_line_accrual_move_rel` | `PurchaseOrderLineAccrualMove` | purchase (9) | Relation table, 2 columns |
| `res_company` | `CompanyPurchase` | purchase (9) | Sidecar, 3 columns |
| `res_partner` | `PartnerPurchase` | purchase (9) | Sidecar, 7 columns |
| `account_analytic_line_stock_move_rel` | `AccountAnalyticLineStockMove` | stock_account (9) | Relation table, 2 columns |
| `account_move` | `AccountMoveStockAccount` | stock_account (9) | Sidecar, 1 columns |
| `account_move_line` | `AccountMoveLineStockAccount` | stock_account (9) | Sidecar, 1 columns |
| `product.value` | `ProductValue` | stock_account (9) | Table with an `id`, 17 columns |
| `product_category` | `ProductCategoryStockAccount` | stock_account (9) | Sidecar, 1 columns |
| `product_template` | `ProductTemplateStockAccount` | stock_account (9) | Sidecar, 1 columns |
| `res_company` | `CompanyStockAccount` | stock_account (9) | Sidecar, 2 columns |
| `stock_location` | `StockLocationStockAccount` | stock_account (9) | Sidecar, 1 columns |
| `stock_lot` | `StockLotStockAccount` | stock_account (9) | Sidecar, 1 columns |
| `stock_move` | `StockMoveStockAccount` | stock_account (9) | Sidecar, 6 columns |
| `stock_quant` | `StockQuantStockAccount` | stock_account (9) | Sidecar, 1 columns |
| `maintenance_equipment` | `MaintenanceEquipmentStockMaintenance` | stock_maintenance (9) | Sidecar, 1 columns |
| `res_company` | `CompanyStockSms` | stock_sms (9) | Sidecar, 2 columns |

### Columns added to existing stock tables (addon `stock`, migration `t08_stock__inventory`)

These tables already had a Prisma model (earlier hand-written files). The columns the `stock` addon declares and the
rewrite did not store yet are added in place; columns of other addons go to sidecars (ADR 0006).

| Rewrite model | Columns added |
| --- | ---: |
| `StockLocation` | 3 |
| `StockLot` | 1 |
| `StockMove` | 15 |
| `StockMoveLine` | 1 |
| `StockPicking` | 3 |
| `StockPickingType` | 34 |
| `StockWarehouse` | 11 |

## Not ported

### Historical tier-10+ deferral inventory (20 tables)

Update (S11): migration tiers are zero-padded (`t01_`, `t10_`), resolving the ordering problem. Later-family maps and `docs/DIFF.md` record which items were ported and which remain deferred.

Historical deferral from S5: migration ordering was resolved in S11 with zero-padded directories. The addons listed
below were ported in S14; this section records their original S5 scope boundary (103 report rows):

| Addon (tier) | Tables |
| --- | --- |
| mrp_account (10) | `account_analytic_account_mrp_bom_rel`, `account_analytic_account_mrp_production_rel`, `account_analytic_account_mrp_workcenter_rel`, `mrp_workorder_mo_analytic_rel`, `mrp_workorder_wc_analytic_rel`, `wip_move_production_rel` |
| mrp_subcontracting (10) | `mrp_bom_subcontractor` |
| purchase_alternative (10) | `purchase_order_group` |
| purchase_requisition (10) | `purchase_requisition`, `purchase_requisition_line` |
| purchase_stock (10) | `purchase_order_stock_picking_rel`, `stock_move_created_purchase_line_rel`, `stock_reference_purchase_rel` |
| stock_landed_costs (11) | `stock_landed_cost`, `stock_landed_cost_lines`, `stock_valuation_adjustment_lines`, `stock_landed_cost_stock_picking_rel`, `product_product_product_template_rel`, `product_product_stock_landed_cost_lines_rel` |
| mrp_landed_costs (12) | `mrp_production_stock_landed_cost_rel` |

This historical S5 inventory also listed tableless tier-10+ addons (`mrp_product_expiry`, `purchase_edi_ubl_bis3`,
`purchase_product_matrix`, `mrp_subcontracting_account`, `purchase_alternative_stock`, `purchase_mrp`,
`purchase_requisition_stock`, `mrp_subcontracting_purchase`, `mrp_subcontracting_landed_costs`). Check current port status
in the S14 map and `docs/DIFF.md`; any remaining deferral is not caused by tier ordering.

### Tax-blocked: FK-dependent join table (1) and column (1)

The tax-configuration rule text was not found, so the rule is not guessed. S5 owns no blocked table.

- `account_tax_purchase_order_line_rel` (`purchase`): its foreign key would point at the blocked `account_tax`.
- `purchase_order.fiscal_position_id`: points at the blocked `account_fiscal_position`.

### Other columns not ported or stored under another name

- Not in the live capture, so not ported: `product_product.incoming_qty`, `.outgoing_qty`, `.virtual_available`, `.free_qty`,
  `stock_quant.available_quantity`, `product_template.cost_method`, `res_company.cost_method`,
  `res_company.account_billed_not_received_id`, `.account_bills_to_receive_id`.
- Columns of S5 tables declared by addons of later slices (`sale_*`, `project_*`, `hr_*`, `fleet_*`, `l10n_ro_edi_stock`,
  `stock_delivery`, `stock_fleet`): 29 columns (S6 4, S7 12, S10 13). They arrive with the slice that owns the addon.
- Mixin columns of addons outside the slice are stored inline on the owning table (S2 decision 3):
  `purchase_order_line.analytic_distribution`, `mrp_workcenter.analytic_distribution`, `.resource_id`, `.company_id`,
  `purchase_order.access_token`.
- Trigram index on `purchase_order.name`, the `COALESCE` expression unique index on `mrp_workcenter_capacity`
  and the indexes Odoo declares on existing stock tables (`stock_move`, `stock_move_line`, `stock_location.parent_path`):
  not ported (no `pg_trgm`, no expression indexes in Prisma, existing tables are not re-indexed by this slice).

## Constraints

- 60 new CHECKs: 38 closed selections, 14 `jsonb` object checks on translated columns, 8 copied from `models.Constraint`
  (`mrp_bom`, `mrp_bom_line`, `mrp_production`, `mrp_unbuild`, `mrp_workcenter_capacity`, `purchase_order_line` x2,
  `stock_storage_category_capacity`).
- 8 unique keys copied from `models.Constraint` on `maintenance_equipment`, `mrp_production`, `mrp_workcenter`,
  `mrp_workcenter_tag`, `stock_scrap_reason_tag`, `stock_storage_category_capacity` (2), `stock_warehouse_orderpoint`.
- `@api.constrains` rules are not ported.
- Constraints that later slices' addons declare on S5 tables arrive with that slice.

> Q4 update: trigram indexes named in this map are now ported (`t00_base__pg_trgm` and `*__trigram_indexes`); see `docs/DIFF.md` "Port stack: Q4".
