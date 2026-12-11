import { describe, expect, test } from 'bun:test';

import {
  computeExpenseJobPositionLimitAmount,
  computeExpenseJobPositionLimitAmountCurrency,
  computeHasExpenseJobPositionLimit,
  computeIsExpenseExceedingJobPositionLimit,
  getExpenseJobPositionLimit,
  type JobPositionLimitLine,
} from '@odoo/addon-hr-expense';

// Odoo 20 source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee), the job-position limit computes :655-718.
// Odoo cases: addons/hr_expense/tests/test_expense_job_position_limits.py.

const junior = 11n;
const senior = 12n;
const line = (
  id: bigint,
  jobIds: readonly bigint[],
  limitAmount: number,
): JobPositionLimitLine => ({ id, jobIds, limitAmount });

describe('getExpenseJobPositionLimit (_get_expense_job_position_limit, :655-661)', () => {
  // :30-45: a job-specific limit applies to the employee's job.
  test('a job-specific limit is used', () => {
    expect(
      getExpenseJobPositionLimit({
        employeeJobId: junior,
        limitLines: [line(1n, [junior], 100)],
      })?.limitAmount,
    ).toBe(100);
  });

  // :47-58: matching any of the selected job positions.
  test('a limit matching any selected job applies', () => {
    expect(
      getExpenseJobPositionLimit({
        employeeJobId: junior,
        limitLines: [line(1n, [junior, senior], 100)],
      })?.limitAmount,
    ).toBe(100);
  });

  // :60-71: the generic limit.
  test('the generic limit is the fallback', () => {
    expect(
      getExpenseJobPositionLimit({ employeeJobId: junior, limitLines: [line(1n, [], 80)] })
        ?.limitAmount,
    ).toBe(80);
    expect(getExpenseJobPositionLimit({ employeeJobId: junior, limitLines: [] })).toBeNull();
  });

  // :89-101: a specific limit overrides the generic one.
  test('the job-specific limit overrides the generic one', () => {
    expect(
      getExpenseJobPositionLimit({
        employeeJobId: junior,
        limitLines: [line(1n, [], 80), line(2n, [junior], 120)],
      })?.limitAmount,
    ).toBe(120);
  });

  // :103-116: the first matching line by sequence (the input order).
  test('the first matching line wins', () => {
    expect(
      getExpenseJobPositionLimit({
        employeeJobId: junior,
        limitLines: [line(1n, [junior], 100), line(2n, [junior], 200)],
      })?.limitAmount,
    ).toBe(100);
  });
});

describe('computeHasExpenseJobPositionLimit (:663-679)', () => {
  // :118-130: company-paid expenses have no limit.
  test('only an employee-paid expense with a limit', () => {
    const limit = line(1n, [junior], 100);
    expect(computeHasExpenseJobPositionLimit({ paymentMode: 'own_account', limit })).toBe(true);
    expect(computeHasExpenseJobPositionLimit({ paymentMode: 'company_account', limit })).toBe(
      false,
    );
    expect(computeHasExpenseJobPositionLimit({ paymentMode: 'own_account', limit: null })).toBe(
      false,
    );
  });
});

describe('computeExpenseJobPositionLimitAmount (:682-694)', () => {
  test('the limit amount, or 0', () => {
    expect(computeExpenseJobPositionLimitAmount({ hasLimit: true, limitAmount: 100 })).toBe(100);
    expect(computeExpenseJobPositionLimitAmount({ hasLimit: false, limitAmount: 100 })).toBe(0);
    expect(computeExpenseJobPositionLimitAmount({ hasLimit: true, limitAmount: null })).toBe(0);
  });
});

describe('computeExpenseJobPositionLimitAmountCurrency (:696-707)', () => {
  test('the limit converts at the expense rate in the expense currency', () => {
    expect(
      computeExpenseJobPositionLimitAmountCurrency({
        limitAmount: 100,
        currencyRate: 0.5,
        currencyRounding: 0.01,
      }),
    ).toBe(200);
  });

  test('no rate gives 0', () => {
    expect(
      computeExpenseJobPositionLimitAmountCurrency({
        limitAmount: 100,
        currencyRate: 0,
        currencyRounding: 0.01,
      }),
    ).toBe(0);
  });

  test('the currency rounding applies', () => {
    expect(
      computeExpenseJobPositionLimitAmountCurrency({
        limitAmount: 100.04,
        currencyRate: 0.5,
        currencyRounding: 0.1,
      }),
    ).toBe(200.1);
  });
});

describe('computeIsExpenseExceedingJobPositionLimit (:709-718)', () => {
  // :30-45 and :89-101.
  test('the total is compared to the limit at the company currency rounding', () => {
    expect(
      computeIsExpenseExceedingJobPositionLimit({
        hasLimit: true,
        totalAmount: 150,
        limitAmount: 100,
        companyCurrencyRounding: 0.01,
      }),
    ).toBe(true);
    expect(
      computeIsExpenseExceedingJobPositionLimit({
        hasLimit: true,
        totalAmount: 100,
        limitAmount: 100,
        companyCurrencyRounding: 0.01,
      }),
    ).toBe(false);
    expect(
      computeIsExpenseExceedingJobPositionLimit({
        hasLimit: true,
        totalAmount: 100.006,
        limitAmount: 100,
        companyCurrencyRounding: 0.01,
      }),
    ).toBe(true);
    expect(
      computeIsExpenseExceedingJobPositionLimit({
        hasLimit: true,
        totalAmount: 100.004,
        limitAmount: 100,
        companyCurrencyRounding: 0.01,
      }),
    ).toBe(false);
  });

  test('without a limit it is never exceeding', () => {
    expect(
      computeIsExpenseExceedingJobPositionLimit({
        hasLimit: false,
        totalAmount: 150,
        limitAmount: 100,
        companyCurrencyRounding: 0.01,
      }),
    ).toBe(false);
  });
});
