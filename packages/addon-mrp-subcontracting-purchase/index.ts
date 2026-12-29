// Public entry point: pure ports of Odoo 20 mrp_subcontracting_purchase
// bridges (account.move, account.move.line, mrp.production, product.product,
// purchase.order, stock.move, stock.picking, stock.rule and the MRP reports).
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/mrp_subcontracting_purchase.md maps every method to a status.

// account.move (lib/account-move.ts)
export type {
  PriceDifferenceLineVals,
  PostedPurchaseMove,
  SubcontractPriceDifferenceInput,
} from './lib/account-move';
export {
  applySubcontractPriceDifference,
  selectDoneSubcontractProductionIds,
} from './lib/account-move';

// account.move.line (lib/account-move-line.ts)
export type { SubcontractCogsPurchaseMove } from './lib/account-move-line';
export { computeSubcontractCogsMoveIds } from './lib/account-move-line';

// mrp.production (lib/mrp-production.ts)
export type {
  ExtraCostFinishedMove,
  ExtraCostReceipt,
  SubcontractExtraCostLineValues,
  SubcontractExtraCostPlan,
  SubcontractExtraCostPlanInput,
} from './lib/mrp-production';
export { computeSubcontractExtraCostAmount, planSubcontractExtraCost } from './lib/mrp-production';

// product.product (lib/product.ts)
export type { DomainExpression, DomainLeaf } from './lib/product';
export { buildMonthlyDemandMovesLocationDomain, isLastPoFallbackApplicable } from './lib/product';

// purchase.order (lib/purchase-order.ts)
export type { SubcontractingResupplyMove } from './lib/purchase-order';
export {
  computeSubcontractingResupplyPickingCount,
  filterProductionsWithActivePickingType,
  selectSubcontractingResupplyIds,
} from './lib/purchase-order';

// stock.move (lib/stock-move.ts)
export type {
  SubcontractExtraCostValuationInput,
  SubcontractValuationDescriptionInput,
} from './lib/stock-move';
export {
  computeSubcontractExtraCostValuation,
  isPurchaseReturnWithSubcontractReturn,
} from './lib/stock-move';

// Shared receipt selector (lib/subcontract-receipts.ts)
export type { SubcontractReceipt } from './lib/subcontract-receipts';
export { selectLastSubcontractDoneReceipt } from './lib/subcontract-receipts';

// stock.picking (lib/stock-picking.ts)
export type { SourcePurchaseAction, SubcontractingSourceResupplyMove } from './lib/stock-picking';
export {
  buildSourcePurchaseAction,
  computeSubcontractingSourcePurchaseCount,
  selectSubcontractingSourcePurchaseIds,
  withPurchaseOrderToNotify,
} from './lib/stock-picking';

// stock.rule (lib/stock-rule.ts)
export type {
  SubcontractDelayDescriptionEntry,
  SubcontractLeadDaysInput,
  SubcontractLeadDaysResult,
} from './lib/stock-rule';
export { computeSubcontractLeadDays, computeSubcontractNotifiedPartnerIds } from './lib/stock-rule';

// report.mrp.report_bom_structure (lib/report-bom-structure.ts)
export type {
  SubcontractResupplyAvailabilityInput,
  SubcontractResupplyAvailabilityResult,
} from './lib/report-bom-structure';
export {
  computeSubcontractResupplyAvailability,
  isBuyRouteForSubcontract,
} from './lib/report-bom-structure';

// report.mrp.report_mo_overview (lib/report-mo-overview.ts)
export {
  calculateSubcontractedPoPrice,
  computeSubcontractedSellerResupplyCost,
} from './lib/report-mo-overview';
