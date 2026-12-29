// Public entry point: pure ports of Odoo 20 sale_project_stock_account
// (stock.move valid-moves domain extension for reinvoiced products under
// anglo-saxon accounting). Implementation lives in lib/ and is private
// (packages/README.md). The ORM Domain.AND/OR composition with the base
// project_stock_account domain and all recordset/DML stay in the caller.
// docs/diff/sale_project_stock_account.md maps every method to ported or gap.

export type { ReinvoicedPolicy, ReinvoiceAnalyticMoveInput } from './lib/stock-move';

export {
  REINVOICED_POLICIES,
  isExcludedReinvoicedMoveForAnalytic,
  isReinvoicedPolicy,
  isValidMoveForReinvoiceAnalytic,
} from './lib/stock-move';
