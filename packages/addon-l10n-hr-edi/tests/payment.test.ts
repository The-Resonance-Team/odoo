import { describe, expect, test } from 'bun:test';

import {
  computeHrPaymentUnreported,
  hrPaymentUnreportedSearchMatches,
  isHrPaymentUnreportedSearchOperatorSupported,
  roundHalfAwayFromZero,
} from '@odoo/addon-l10n-hr-edi';

describe('HR unreported payment compute', () => {
  test('the flag compares the reported amount with total minus residual', () => {
    expect(
      computeHrPaymentUnreported({
        paymentReportedAmount: 0,
        amountTotal: 100,
        amountResidual: 0,
      }),
    ).toBe(true);
    expect(
      computeHrPaymentUnreported({
        paymentReportedAmount: 100,
        amountTotal: 100,
        amountResidual: 0,
      }),
    ).toBe(false);
    expect(
      computeHrPaymentUnreported({
        paymentReportedAmount: 42,
        amountTotal: 100,
        amountResidual: 58,
      }),
    ).toBe(false);
  });
});

describe('HR unreported payment search predicate', () => {
  test('the SQL predicate rounds the difference to 8 digits', () => {
    const zero = {
      paymentReportedAmount: 42,
      amountTotal: 100,
      amountResidual: 58,
    };
    expect(hrPaymentUnreportedSearchMatches(zero)).toBe(false);
    expect(hrPaymentUnreportedSearchMatches({ ...zero, amountResidual: 0 })).toBe(true);
  });

  test('the compute and the search disagree on float noise, as in Odoo', () => {
    const amounts = { paymentReportedAmount: 0.1 + 0.2, amountTotal: 0.3, amountResidual: 0 };
    expect(computeHrPaymentUnreported(amounts)).toBe(true);
    expect(hrPaymentUnreportedSearchMatches(amounts)).toBe(false);
  });

  test('only the in operator is supported', () => {
    expect(isHrPaymentUnreportedSearchOperatorSupported('in')).toBe(true);
    expect(isHrPaymentUnreportedSearchOperatorSupported('=')).toBe(false);
    expect(isHrPaymentUnreportedSearchOperatorSupported('!=')).toBe(false);
  });
});

describe('PostgreSQL-style rounding', () => {
  test('half values go away from zero', () => {
    expect(roundHalfAwayFromZero(2.5, 0)).toBe(3);
    expect(roundHalfAwayFromZero(-2.5, 0)).toBe(-3);
    expect(roundHalfAwayFromZero(0.125, 2)).toBe(0.13);
    expect(roundHalfAwayFromZero(0, 8)).toBe(0);
  });
});
