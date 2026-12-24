// Public entry point: pure ports of Odoo 20 sale_expense_margin behavior (the
// expense id on reinvoiced sale lines and the expense-backed unit cost).
// Implementation lives in lib/ and is private (packages/README.md). ORM,
// recordsets, currency rate lookup and storage stay with the caller;
// docs/diff/sale_expense_margin.md maps every method.

export { prepareExpenseSaleLineValues } from './lib/account-move-line';

export type {
  ExpenseLinePartition,
  ExpensePurchasePriceInput,
  ExpensePurchasePriceOptions,
} from './lib/sale-order-line';
export {
  computeExpensePurchasePrice,
  computeExpenseUnitCost,
  partitionExpenseLines,
} from './lib/sale-order-line';
