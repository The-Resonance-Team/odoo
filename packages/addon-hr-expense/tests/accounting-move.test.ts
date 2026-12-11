import { describe, expect, test } from 'bun:test';

import {
  getCompanyPaidMoveCreationContext,
  getMoveLineName,
  prepareMoveLinesVals,
  prepareMoveVals,
  prepareReceiptsVals,
} from '@odoo/addon-hr-expense';

import type { ReceiptEmployeeGroup } from '@odoo/addon-hr-expense';

// Odoo 20 source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee): _get_company_paid_move_creation_context :1739-1744,
// _prepare_receipts_vals :1897-1918, _prepare_move_vals :2195-2202,
// _prepare_move_lines_vals :2204-2217, _get_move_line_name :2226-2230.
// Odoo cases: addons/hr_expense/tests/test_expenses.py:23-220 (main flow).

describe('getCompanyPaidMoveCreationContext (:1739-1744)', () => {
  test('the hook adds no context', () => {
    expect(getCompanyPaidMoveCreationContext()).toEqual({});
  });
});

describe('getMoveLineName (:2226-2230)', () => {
  // test_expenses.py:98-104: 'expense_employee: Employee PA 2*800 + 15%'.
  test('employee and expense name', () => {
    expect(
      getMoveLineName({
        employeeName: 'expense_employee',
        expenseName: 'Employee PA 2*800 + 15%',
      }),
    ).toBe('expense_employee: Employee PA 2*800 + 15%');
  });

  test('the expense name is cut at the first line break and 64 characters', () => {
    expect(getMoveLineName({ employeeName: 'e', expenseName: 'first\nsecond' })).toBe('e: first');
    expect(getMoveLineName({ employeeName: 'e', expenseName: 'x'.repeat(70) })).toBe(
      `e: ${'x'.repeat(64)}`,
    );
  });
});

describe('prepareMoveVals (_prepare_move_vals, :2195-2202)', () => {
  test("the name is forced to '/' and the expenses are set", () => {
    expect(prepareMoveVals([3n, 4n])).toEqual({ name: '/', expenseIds: [3n, 4n] });
  });
});

describe('prepareMoveLinesVals (_prepare_move_lines_vals, :2204-2217)', () => {
  const base = {
    employeeName: 'expense_employee',
    expenseName: 'Employee PA 2*800 + 15%',
    baseAccountId: 40n,
    quantity: 2,
    priceUnit: 800,
    productId: 11n,
    productUomId: 12n,
    analyticDistribution: { '1': 100 },
    expenseId: 101n,
    paymentMode: 'own_account',
    employeeWorkContactId: 21n,
    taxIds: [1],
  };

  test('the base line values of the expense', () => {
    // test_expenses.py:98-104 and :140-148: the line name, account and amount.
    expect(prepareMoveLinesVals(base)).toEqual({
      name: 'expense_employee: Employee PA 2*800 + 15%',
      accountId: 40n,
      quantity: 2,
      priceUnit: 800,
      productId: 11n,
      productUomId: 12n,
      analyticDistribution: { '1': 100 },
      expenseId: 101n,
      partnerId: 21n,
      taxIds: [1],
    });
  });

  test('a zero quantity becomes 1', () => {
    expect(prepareMoveLinesVals({ ...base, quantity: 0 }).quantity).toBe(1);
  });

  test('a company-paid expense has no partner', () => {
    // test_expenses.py:96-101: company moves have partner_id False.
    expect(prepareMoveLinesVals({ ...base, paymentMode: 'company_account' }).partnerId).toBeNull();
  });
});

describe('prepareReceiptsVals (_prepare_receipts_vals, :1897-1918)', () => {
  const moveLine = prepareMoveLinesVals({
    employeeName: 'expense_employee',
    expenseName: 'Employee PA 2*800 + 15%',
    baseAccountId: 40n,
    quantity: 2,
    priceUnit: 800,
    productId: 11n,
    productUomId: 12n,
    analyticDistribution: null,
    expenseId: 101n,
    paymentMode: 'own_account',
    employeeWorkContactId: 21n,
    taxIds: [1],
  });
  const group: ReceiptEmployeeGroup = {
    employeeId: 20n,
    employeeName: 'expense_employee',
    workContactId: 21n,
    userPartnerId: 22n,
    primaryBankAccountId: 23n,
    companyCurrencyId: 1n,
    companyId: 1n,
    expenses: [{ id: 101n, name: 'Employee PA 2*800 + 15%', moveLine }],
  };

  test('one receipt move per employee group', () => {
    // test_expenses.py:92-106: ref is the expense name, the employee is the
    // partner and the in_receipt move carries the expense line.
    expect(prepareReceiptsVals([group])).toEqual([
      {
        name: '/',
        expenseIds: [101n],
        ref: 'Employee PA 2*800 + 15%',
        moveType: 'in_receipt',
        partnerId: 21n,
        commercialPartnerId: 22n,
        currencyId: 1n,
        companyId: 1n,
        lineIds: [moveLine],
        partnerBankId: 23n,
      },
    ]);
  });

  test('several expenses of one employee share the move', () => {
    const second = { ...group.expenses[0]!, id: 102n, name: 'Employee PB 160 + 2*15%' };
    const [receipt] = prepareReceiptsVals([{ ...group, expenses: [...group.expenses, second] }]);
    expect(receipt!.ref).toBe('Expenses of expense_employee');
    expect(receipt!.expenseIds).toEqual([101n, 102n]);
    expect(receipt!.lineIds).toHaveLength(2);
  });
});
