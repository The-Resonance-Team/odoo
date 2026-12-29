// Public entry point: pure ports of Odoo 20 sale_timesheet_margin's
// sale.order.line purchase-price recompute (the service/non-timesheet and
// timesheet filters, the super-line partition, analytic timesheet cost
// aggregation, fallback cost, UoM conversion and SOL currency conversion).
// Implementation lives in lib/ and is private (packages/README.md). The ORM
// compute wiring, read_group, writes and base sale_margin compute are not
// ported; docs/diff/sale_timesheet_margin.md maps every behavior.

export type {
  PurchasePriceLine,
  PurchasePricePartition,
  TimesheetGroup,
  TimesheetPurchasePriceInput,
} from './lib/purchase-price';
export {
  computeTimesheetCostByLine,
  computeTimesheetPurchasePrice,
  isServiceNonTimesheetLine,
  isTimesheetPurchasePriceLine,
  NON_TIMESHEET_SERVICE_POLICIES,
  partitionPurchasePriceLines,
  PURCHASE_PRICE_COMPUTE_DEPENDS,
  TIMESHEET_QTY_DELIVERED_METHOD,
} from './lib/purchase-price';

export type { SolCurrencyConversionFields, SolCurrencyInput } from './lib/sol-currency';
export { convertToSolCurrency } from './lib/sol-currency';
