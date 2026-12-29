// Public entry point: pure ports of Odoo 20 account_test decisions.
// Ports the accounting assert test definition defaults/data and the report's
// result normalization (column ordering, dict formatting, success message).
// The safe_eval/python execution, DB cursor context, QWeb report, views and
// security are Odoo-runtime concerns and are out of scope. Implementation
// lives in lib/ and is private (packages/README.md).
// docs/diff/account_test.md maps every method to ported, gap or out of scope.

export {
  CODE_EXEC_DEFAULT,
  ACCOUNTING_ASSERT_TEST_DATA,
  normalizeAccountingAssertTest,
} from './lib/definition';
export type {
  AccountingAssertTestDefinition,
  AccountingAssertTestInput,
  AccountingAssertTestRecord,
} from './lib/definition';

export {
  SUCCESS_MESSAGE,
  formatTestResultItem,
  normalizeTestResults,
  orderColumns,
} from './lib/result';
