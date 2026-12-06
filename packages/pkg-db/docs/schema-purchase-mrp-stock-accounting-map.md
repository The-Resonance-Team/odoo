# Purchase, MRP and stock accounting storage map (slice S14)

> Later changes to this slice are explained in [storage map status](README.md#storage-map-status).

Slice S14 is the first of the stack part 2 families. It ports the 16 addons that slices S4 to S7 deferred because their tier is 10 or higher
(S11 zero-padded the tier in migration names, so `t10_` now sorts after `t09_`). The slice stores data only. It does not compute landed cost
splits, valuation, purchase alternatives, requisitions, subcontracting or WIP entries, and it does not call Peppol. A mapped field does not
establish import support or Odoo behavior parity.

Rules applied (user decisions, not reopened): every addon column on a table of another addon lives in a sidecar of the adding addon (ADR 0006);
new tables carry the exact Odoo table name through `@@map` (Q5) and keep their Prisma identifier; sidecars keep the Prisma model name as
the physical name; tax-linked tables and columns stay skipped (Q6).

## Evidence profile

- Source: `odoo-old` (Odoo 20), read with the Python AST. Live columns: `packages/pkg-db/docs/evidence/odoo20-capture/c2-columns.csv`.
- Scope: S14 slice. The current addon/tier contract is in [`prisma/addons.json`](../prisma/addons.json) and is checked by [`addon-tiers.test.ts`](../tests/addon-tiers.test.ts).
- Not verified: no reference database was built; constraint names are not compared with a real Odoo catalog; none of these addons is in the
  reference profile.

## New tables (22)

Physical name is the Odoo table name (`@@map`). Column counts include `id` and the audit pair where the table has them.

| Odoo table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `account_analytic_account_mrp_bom_rel` | `AccountAnalyticAccountMrpBom` | mrp_account (10) | 2 |
| `account_analytic_account_mrp_production_rel` | `AccountAnalyticAccountMrpProduction` | mrp_account (10) | 2 |
| `account_analytic_account_mrp_workcenter_rel` | `AccountAnalyticAccountMrpWorkcenter` | mrp_account (10) | 2 |
| `account_peppol_clarification` | `AccountPeppolClarification` | account_peppol (10) | 7 |
| `account_peppol_response` | `AccountPeppolResponse` | account_peppol (10) | 7 |
| `mrp_bom_subcontractor` | `MrpBomSubcontractor` | mrp_subcontracting (10) | 2 |
| `mrp_production_stock_landed_cost_rel` | `MrpProductionStockLandedCost` | mrp_landed_costs (12) | 2 |
| `mrp_workorder_mo_analytic_rel` | `MrpWorkorderMoAnalytic` | mrp_account (10) | 2 |
| `mrp_workorder_wc_analytic_rel` | `MrpWorkorderWcAnalytic` | mrp_account (10) | 2 |
| `product_product_product_template_rel` | `ProductProductProductTemplate` | stock_landed_costs (11) | 2 |
| `product_product_stock_landed_cost_lines_rel` | `ProductProductStockLandedCostLines` | stock_landed_costs (11) | 2 |
| `purchase_order_group` | `PurchaseOrderGroup` | purchase_alternative (10) | 3 |
| `purchase_order_stock_picking_rel` | `PurchaseOrderStockPicking` | purchase_stock (10) | 2 |
| `purchase_requisition` | `PurchaseRequisition` | purchase_requisition (10) | 15 |
| `purchase_requisition_line` | `PurchaseRequisitionLine` | purchase_requisition (10) | 15 |
| `stock_landed_cost` | `StockLandedCost` | stock_landed_costs (11) | 13 |
| `stock_landed_cost_lines` | `StockLandedCostLines` | stock_landed_costs (11) | 9 |
| `stock_landed_cost_stock_picking_rel` | `StockLandedCostStockPicking` | stock_landed_costs (11) | 2 |
| `stock_move_created_purchase_line_rel` | `StockMoveCreatedPurchaseLine` | purchase_stock (10) | 2 |
| `stock_reference_purchase_rel` | `StockReferencePurchase` | purchase_stock (10) | 2 |
| `stock_valuation_adjustment_lines` | `StockValuationAdjustmentLines` | stock_landed_costs (11) | 14 |
| `wip_move_production_rel` | `WipMoveProduction` | mrp_account (10) | 2 |

## Sidecars (39, 69 columns)

Column counts exclude the key column. The physical table name is the model name.

| Owner table | Rewrite model | Addon (tier) | Columns |
| --- | --- | --- | ---: |
| `account_journal` | `AccountJournalAccountPeppol` | account_peppol (10) | 1 |
| `account_move` | `AccountMoveAccountPeppol` | account_peppol (10) | 2 |
| `account_move_line` | `AccountMoveLineStockLandedCosts` | stock_landed_costs (11) | 1 |
| `mrp_bom` | `MrpBomMrpAccount` | mrp_account (10) | 1 |
| `mrp_bom` | `MrpBomProjectMrp` | project_mrp (10) | 1 |
| `mrp_bom_line` | `MrpBomLinePurchaseMrp` | purchase_mrp (11) | 1 |
| `mrp_production` | `MrpProductionMrpAccount` | mrp_account (10) | 1 |
| `mrp_production` | `MrpProductionMrpSubcontracting` | mrp_subcontracting (10) | 1 |
| `mrp_production` | `MrpProductionMrpSubcontractingPurchase` | mrp_subcontracting_purchase (12) | 1 |
| `mrp_production` | `MrpProductionProjectMrp` | project_mrp (10) | 1 |
| `mrp_workcenter` | `MrpWorkcenterMrpAccount` | mrp_account (10) | 1 |
| `mrp_workcenter_productivity` | `MrpWorkcenterProductivityMrpAccount` | mrp_account (10) | 1 |
| `product_category` | `ProductCategoryMrpAccount` | mrp_account (10) | 1 |
| `product_supplierinfo` | `ProductSupplierInfoPurchaseRequisition` | purchase_requisition (10) | 1 |
| `product_template` | `ProductTemplateStockLandedCosts` | stock_landed_costs (11) | 2 |
| `purchase_order` | `PurchaseOrderProjectPurchase` | project_purchase (10) | 1 |
| `purchase_order` | `PurchaseOrderPurchaseAlternative` | purchase_alternative (10) | 1 |
| `purchase_order` | `PurchaseOrderPurchaseRequisition` | purchase_requisition (10) | 1 |
| `purchase_order` | `PurchaseOrderPurchaseStock` | purchase_stock (10) | 3 |
| `purchase_order_line` | `PurchaseOrderLinePurchaseAlternative` | purchase_alternative (10) | 1 |
| `purchase_order_line` | `PurchaseOrderLinePurchaseStock` | purchase_stock (10) | 5 |
| `purchase_requisition` | `PurchaseRequisitionPurchaseRequisitionStock` | purchase_requisition_stock (11) | 2 |
| `purchase_requisition_line` | `PurchaseRequisitionLinePurchaseRequisitionStock` | purchase_requisition_stock (11) | 1 |
| `res_company` | `CompanyAccountPaymentInterco` | account_payment_interco (10) | 3 |
| `res_company` | `CompanyAccountPeppol` | account_peppol (10) | 8 |
| `res_company` | `CompanyMrpSubcontracting` | mrp_subcontracting (10) | 1 |
| `res_company` | `CompanyMrpSubcontractingDropshipping` | mrp_subcontracting_dropshipping (14) | 1 |
| `res_company` | `CompanyPurchaseStock` | purchase_stock (10) | 1 |
| `res_company` | `CompanyStockLandedCosts` | stock_landed_costs (11) | 1 |
| `res_partner` | `PartnerAccountPeppol` | account_peppol (10) | 4 |
| `res_partner` | `PartnerMrpSubcontracting` | mrp_subcontracting (10) | 1 |
| `res_partner` | `PartnerPurchaseStock` | purchase_stock (10) | 5 |
| `stock_move` | `StockMoveMrpSubcontracting` | mrp_subcontracting (10) | 1 |
| `stock_move` | `StockMovePurchaseStock` | purchase_stock (10) | 1 |
| `stock_picking_type` | `StockPickingTypeProjectStockAccount` | project_stock_account (10) | 1 |
| `stock_warehouse` | `StockWarehouseMrpSubcontracting` | mrp_subcontracting (10) | 6 |
| `stock_warehouse` | `StockWarehouseMrpSubcontractingDropshipping` | mrp_subcontracting_dropshipping (14) | 1 |
| `stock_warehouse` | `StockWarehousePurchaseStock` | purchase_stock (10) | 1 |
| `stock_warehouse_orderpoint` | `StockWarehouseOrderpointPurchaseStock` | purchase_stock (10) | 1 |

## Not ported

- Tax-blocked (Q6): nothing new. No table or column of the 16 addons points at `account_tax`, `account_tax_group`, `account_fiscal_position*` or
  `account_tax_repartition_line`. Those earlier tax omissions were superseded by the tax-schema follow-up (`t15_website_event_booth_sale_exhibitor__account_tax*`); see [the current tax map](schema-tax-map.md).
- Columns already stored by an existing model (9 report rows): `account_edi_proxy_client_user.proxy_type`, `purchase_order.dest_address_id`,
  `purchase_order_line.qty_received_method`, `stock_rule.action`, `account_analytic_applicability.business_domain` (two addons),
  `account_analytic_line.category` (two addons), `mrp_bom.type`. These addons only extend the selection.
- `res_company.stock_account_production_cost_id` (`mrp_account`) was not in the live capture; it is now stored on the new `CompanyMrpAccount` sidecar by `t10_mrp_account__company_production_cost`. `CompanyPurchase` (created by `t09_purchase__purchasing`) likewise gained `account_bills_to_receive_id` and `account_billed_not_received_id` in `t09_purchase__purchasing_company_accrual_accounts`.
- Columns of `account_peppol_response` declared by `l10n_fr_pdp` (7, `pdp_*`): owned by a later family (l10n-europe, tier 11).

## Constraints

- 10 new CHECKs. Nine close selections (requisition type, state and display type, landed cost state, Peppol list identifier, Peppol state,
  Peppol proxy state, `group_on`, `group_rfq`); one copies the `SPLIT_METHOD` constant of `stock_landed_cost_lines.split_method`
  (the CHECK is defined in migration SQL and covered by the S14 integration tests).
- `res_partner.peppol_verification_state` is company-dependent (`jsonb` keyed by company in the capture), so it has no CHECK (S4 decision 4).
- Open selections without CHECK: `stock_landed_cost.target_model` (`mrp_landed_costs` adds `manufacturing` with `selection_add`),
  `account_peppol_response.response_code` (`l10n_fr_pdp` extends it) and `product_template.split_method_landed_cost` (built in code).
- `@api.constrains` rules are not ported (`purchase_requisition` dates and line type).
