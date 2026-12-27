// Public entry point: pure ports of Odoo 20 project_mrp_sale
// (the manufacturing-order analytic-line billable type bridge). Implementation
// lives in lib/ and is private (packages/README.md). The ORM writes, the
// analytic line recordset and the super (sale_project) cost classification
// are not ported; docs/diff/project_mrp_sale.md maps every method to ported,
// gap or out of scope.

export type { AnalyticCostLine, BillableTypeEntry } from './lib/billable-type';
export {
  MANUFACTURING_ORDER_ANALYTIC_CATEGORY,
  MANUFACTURING_ORDER_BILLABLE_TYPE,
  MANUFACTURING_ORDER_BILLABLE_TYPE_ENTRY,
  extendBillableTypesWithManufacturingOrder,
  manufacturingOrderBillableTypeForCategory,
  partitionManufacturingOrderCostLines,
} from './lib/billable-type';
