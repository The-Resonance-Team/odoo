import { describe, expect, test } from 'bun:test';

import { getSplitValues } from '@odoo/addon-hr-expense';

// Odoo 20 source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee), _get_split_values :1841-1860.
// Odoo case: addons/hr_expense/tests/test_expenses.py:238-343: the split
// wizard halves a 1000 expense into two 500 lines that carry the origin
// fields.

const base = {
  name: 'Hotel',
  productId: 10n,
  totalAmountCurrency: 1000,
  currencyDecimalPlaces: 2,
  taxIds: [3, 4] as number[],
  currencyId: 1n,
  companyId: 2n,
  analyticDistribution: { '5': 100 } as Readonly<Record<string, number>> | null,
  employeeId: 20n,
  approvalState: 'submitted' as const,
  approvalDate: '2026-01-01 10:00:00' as string | null,
  managerId: 7n,
  expenseId: 9n,
};

describe('getSplitValues (_get_split_values, :1841-1860)', () => {
  test('an even expense halves without a remainder', () => {
    expect(getSplitValues(base).map((line) => line.totalAmountCurrency)).toEqual([500, 500]);
  });

  test('the odd cent goes up on the first line and down on the second', () => {
    expect(
      getSplitValues({ ...base, totalAmountCurrency: 1000.01 }).map(
        (line) => line.totalAmountCurrency,
      ),
    ).toEqual([500.01, 500]);
  });

  test('each line carries the origin fields', () => {
    const [up, down] = getSplitValues(base);
    expect(up).toEqual({
      name: 'Hotel',
      productId: 10n,
      totalAmountCurrency: 500,
      taxIds: [3, 4],
      currencyId: 1n,
      companyId: 2n,
      analyticDistribution: { '5': 100 },
      employeeId: 20n,
      approvalState: 'submitted',
      approvalDate: '2026-01-01 10:00:00',
      managerId: 7n,
      expenseId: 9n,
    });
    expect(down).toEqual(up);
  });

  test('a zero expense splits into zero lines', () => {
    expect(
      getSplitValues({ ...base, totalAmountCurrency: 0 }).map((line) => line.totalAmountCurrency),
    ).toEqual([0, 0]);
  });
});
