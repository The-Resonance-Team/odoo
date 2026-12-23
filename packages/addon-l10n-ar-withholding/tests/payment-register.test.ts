import { describe, expect, test } from 'bun:test';

import {
  amountsEqualAtRounding,
  arPercentagePaidFactor,
  computeWithholdingBaseAmount,
  convergeAmountToCheckTotal,
  diffRegimeWithholdingLines,
  type WithholdingBaseAmountValues,
} from '@odoo/addon-l10n-ar-withholding';

describe('paid factor', () => {
  test('a withholding-only AR payment prorates on the residual share', () => {
    // Odoo test_earnings_scale_119_accumulation_below_threshold_first_payment:
    // 100,000 paid of a 242,000 bill.
    expect(
      arPercentagePaidFactor({
        countryCode: 'AR',
        withhold: 'withhold',
        residualAmount: 100000,
        invoiceAmount: 242000,
      }),
    ).toBeCloseTo(100000 / 242000, 12);
  });

  test('a zero amount falls back to one', () => {
    const base = { countryCode: 'AR', withhold: 'withhold' } as const;
    expect(arPercentagePaidFactor({ ...base, residualAmount: 0, invoiceAmount: 242000 })).toBe(1);
    expect(arPercentagePaidFactor({ ...base, residualAmount: 100000, invoiceAmount: 0 })).toBe(1);
  });

  test('other countries and other withhold modes keep the generic factor', () => {
    expect(
      arPercentagePaidFactor({
        countryCode: 'UY',
        withhold: 'withhold',
        residualAmount: 1,
        invoiceAmount: 2,
      }),
    ).toBeNull();
    expect(
      arPercentagePaidFactor({
        countryCode: 'AR',
        withhold: 'withhold_pay',
        residualAmount: 1,
        invoiceAmount: 2,
      }),
    ).toBeNull();
  });
});

const baseAmountValues: WithholdingBaseAmountValues = {
  countryCode: 'AR',
  withholdingTaxType: 'iibb_untaxed',
  hasTax: true,
  percentagePaidFactor: 0.5,
  moves: [{ amountTotal: 1210, amountUntaxed: 1000 }],
  convert: (amount) => amount,
};

describe('withholding base amount', () => {
  test('most regimes levy on the untaxed settled amount', () => {
    expect(computeWithholdingBaseAmount(baseAmountValues)).toBe(500);
  });

  test('iibb_total levies on the VAT-included amount', () => {
    expect(
      computeWithholdingBaseAmount({ ...baseAmountValues, withholdingTaxType: 'iibb_total' }),
    ).toBe(605);
  });

  test('every move is converted and summed before the factor', () => {
    expect(
      computeWithholdingBaseAmount({
        ...baseAmountValues,
        percentagePaidFactor: 1,
        moves: [
          { amountTotal: 1210, amountUntaxed: 1000 },
          { amountTotal: 605, amountUntaxed: 500 },
        ],
        convert: (amount) => amount * 2,
      }),
    ).toBe(3000);
  });

  test('non-AR lines and lines without tax keep the generic base', () => {
    expect(computeWithholdingBaseAmount({ ...baseAmountValues, countryCode: 'UY' })).toBeNull();
    expect(computeWithholdingBaseAmount({ ...baseAmountValues, hasTax: false })).toBeNull();
  });
});

describe('regime withholding line diff', () => {
  const first = { lineId: 1n, taxId: 10n };
  const second = { lineId: 2n, taxId: 20n };

  test('a partner in no regime keeps every line', () => {
    // Odoo test_withholding_lines_follow_regime_validity, hand encoded line.
    expect(
      diffRegimeWithholdingLines({
        currentLines: [first],
        allRegimeTaxIds: [],
        taxesAtDateIds: [],
      }),
    ).toEqual({ outdatedLineIds: [], missingTaxIds: [] });
  });

  test('lines whose regime expired are deleted, new regime taxes are added', () => {
    expect(
      diffRegimeWithholdingLines({
        currentLines: [first, second],
        allRegimeTaxIds: [10n, 20n],
        taxesAtDateIds: [10n],
      }),
    ).toEqual({ outdatedLineIds: [2n], missingTaxIds: [] });
    expect(
      diffRegimeWithholdingLines({
        currentLines: [second],
        allRegimeTaxIds: [10n, 20n],
        taxesAtDateIds: [10n],
      }),
    ).toEqual({ outdatedLineIds: [2n], missingTaxIds: [10n] });
    expect(
      diffRegimeWithholdingLines({
        currentLines: [first],
        allRegimeTaxIds: [10n, 20n],
        taxesAtDateIds: [10n, 20n],
      }),
    ).toEqual({ outdatedLineIds: [], missingTaxIds: [20n] });
  });

  test('nothing changes when the lines already are the regime at the date', () => {
    expect(
      diffRegimeWithholdingLines({
        currentLines: [first],
        allRegimeTaxIds: [10n],
        taxesAtDateIds: [10n],
      }),
    ).toEqual({ outdatedLineIds: [], missingTaxIds: [] });
  });
});

describe('secant amount adjustment', () => {
  test('a fixed check total that already matches converges at once', () => {
    // Odoo test_withholding_check_payment_iterative_flush: 30,250 gross, 250 withheld.
    const net = (amount: number) => amount - (amount / 1.21) * 0.01;
    const result = convergeAmountToCheckTotal({
      amount: 30250,
      partnerType: 'supplier',
      checksAmount: 30000,
      netAmountFor: net,
      currencyRounding: 0.01,
    });
    expect(result.converged).toBe(true);
    expect(result.amount).toBeCloseTo(30250, 6);
  });

  test('a flat rate grosses the check total up', () => {
    // Odoo test_ar_real_case_check_and_withholding_accumulation: 10% of the amount.
    const result = convergeAmountToCheckTotal({
      amount: 242000,
      partnerType: 'supplier',
      checksAmount: 120000,
      netAmountFor: (amount) => amount * 0.9,
      currencyRounding: 0.01,
    });
    expect(result.converged).toBe(true);
    expect(result.amount).toBeCloseTo(133333.33, 2);
  });

  test('the withheld rate derives from the amount at each step', () => {
    // Odoo test_withholding_paid_with_several_own_checks: 1% of the untaxed part,
    // two own checks of 50 + 150.
    const net = (amount: number) => amount - (amount / 1.21) * 0.01;
    const result = convergeAmountToCheckTotal({
      amount: 250,
      partnerType: 'supplier',
      checksAmount: 200,
      netAmountFor: net,
      currencyRounding: 0.01,
    });
    expect(result.converged).toBe(true);
    expect(result.amount).toBeCloseTo(201.6667, 3);
    expect((result.amount / 1.21) * 0.01).toBeCloseTo(1.6667, 3);
  });

  test('a flat net cannot converge and the original amount is kept', () => {
    const result = convergeAmountToCheckTotal({
      amount: 100,
      partnerType: 'supplier',
      checksAmount: 1000,
      netAmountFor: () => 0,
      currencyRounding: 0.01,
    });
    expect(result).toEqual({ amount: 100, converged: false });
  });

  test('a customer, a zero check total or an already matching net is left alone', () => {
    let calls = 0;
    const net = (amount: number) => {
      calls += 1;
      return amount * 0.9;
    };
    expect(
      convergeAmountToCheckTotal({
        amount: 242000,
        partnerType: 'customer',
        checksAmount: 120000,
        netAmountFor: net,
        currencyRounding: 0.01,
      }),
    ).toEqual({ amount: 242000, converged: true });
    expect(
      convergeAmountToCheckTotal({
        amount: 242000,
        partnerType: 'supplier',
        checksAmount: 0,
        netAmountFor: net,
        currencyRounding: 0.01,
      }),
    ).toEqual({ amount: 242000, converged: true });
    expect(
      convergeAmountToCheckTotal({
        amount: 100,
        partnerType: 'supplier',
        checksAmount: 90,
        netAmountFor: net,
        currencyRounding: 0.01,
      }),
    ).toEqual({ amount: 100, converged: true });
    // Only the matching-net case had to compute the net once.
    expect(calls).toBe(1);
  });

  test('an overshoot starts again from the check total', () => {
    let calls = 0;
    const result = convergeAmountToCheckTotal({
      amount: 500,
      partnerType: 'supplier',
      checksAmount: 100,
      netAmountFor: () => {
        calls += 1;
        return 1000;
      },
      currencyRounding: 0.01,
    });
    expect(calls).toBeGreaterThan(0);
    expect(result).toEqual({ amount: 500, converged: false });
  });
});

describe('amount equality at the currency rounding', () => {
  test('both sides are compared at the rounding', () => {
    expect(amountsEqualAtRounding(1.432, 1.431, 0.01)).toBe(true);
    expect(amountsEqualAtRounding(0.006, 0.002, 0.01)).toBe(false);
  });
});
