// Public entry point: pure ports of Odoo 20 sale_expense behavior. Storage,
// ORM writes, the web client and translations stay with the caller.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/sale_expense.md maps every method to ported, gap or out of scope.

export type { X2manyCommand } from './lib/x2many';

export type {
  ExpenseMoveLine,
  ExpenseSaleLine,
  PrepareSaleLineValuesInput,
  ReinvoiceBatch,
  ReinvoiceExpense,
  ReinvoiceMoveLine,
  SaleLineValues,
} from './lib/reinvoice';
export {
  canReinvoiceExpense,
  determineOrder,
  getReinvoiceBatchPlan,
  getSoMappingFromExpense,
  prepareSaleLineValues,
} from './lib/reinvoice';

export type {
  ApproveAnalyticExpense,
  OpenSaleOrderAction,
  OpenSaleOrderActionValues,
  ProtectedLine,
  ResetSolPlan,
  ResetSolValues,
  SaleOrderIdResult,
  SaleOrderIdValues,
  SplitValueWithSaleOrder,
} from './lib/hr-expense';
export {
  canBeReinvoiced,
  computeSaleOrderId,
  getAnalyticDistributionResetIds,
  getExpenseIdsNeedingAnalyticAccount,
  getOpenSaleOrderAction,
  getSaleOrderAnalyticDistribution,
  getSplitValuesWithSaleOrder,
  planResetSolQuantities,
} from './lib/hr-expense';

export { computeSplitSaleOrderId, getSplitWizardValues } from './lib/hr-expense-split';

export type {
  ExpensePolicyTooltipValues,
  ReinvoicePolicyValues,
  VisibleReinvoicePolicyValues,
} from './lib/product-template';
export {
  computeExpensePolicyTooltip,
  computeReinvoicePolicy,
  computeVisibleReinvoicePolicy,
} from './lib/product-template';

export type {
  CopyReceiptsPlan,
  CopyReceiptsValues,
  Domain,
  DomainLeaf,
  ExpenseAttachment,
  ExpenseCountGroup,
  NotLinkedAttachment,
  SaleOrderWithExpenseAttachments,
  SearchDisplayNameValues,
} from './lib/sale-order';
export {
  computeExpenseCounts,
  computeIsLinkedToExpenseWithAttachment,
  expenseOrderQueryDomain,
  getExpenseAttachmentsNotLinkedYet,
  planCopyReinvoicedExpenseReceipts,
  searchDisplayNameDomain,
} from './lib/sale-order';

export type {
  ImportAttachmentsPlan,
  ImportAttachmentsValues,
  SelectedAttachment,
} from './lib/wizard';
export {
  computeSelectedAttachments,
  getSelectedAttachmentIds,
  planImportAttachments,
} from './lib/wizard';

export type { AttachmentSelectorItem } from './lib/attachment-selector';
export {
  getAttachmentItems,
  isAttachmentSelected,
  updateAttachmentSelection,
} from './lib/attachment-selector';
