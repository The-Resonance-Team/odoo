import { describe, expect, test } from 'bun:test';

import {
  EeError,
  eeKmdApplySubformula,
  eeKmdEvaluate,
  eeKmdVatOverpaid,
  eeKmdVatPayable,
  eeKmdVatTotal,
  type EeKmdValues,
} from '@odoo/addon-l10n-ee';

const rateLines: EeKmdValues = {
  'l10n_ee_vat_1_24.balance': 100,
  'l10n_ee_vat_1.balance': 100,
  'l10n_ee_vat_1_2.balance': 100,
  'l10n_ee_vat_1_1.balance': 100,
  'l10n_ee_vat_2.balance': 100,
  'l10n_ee_vat_2_1.balance': 100,
  'l10n_ee_vat_2_2.balance': 100,
};

describe('KMD pure calculations', () => {
  test('total VAT is the rate-weighted sum of the seven rate lines', () => {
    // 0.24 + 0.22 + 0.22 + 0.2 + 0.09 + 0.05 + 0.13 = 1.15
    expect(eeKmdVatTotal(rateLines)).toBeCloseTo(115, 10);
    expect(
      eeKmdVatTotal({ 'l10n_ee_vat_1_24.balance': 500, 'l10n_ee_vat_1.balance': 1000 }),
    ).toBeCloseTo(340, 10);
    expect(eeKmdVatTotal({})).toBe(0);
  });

  test('payable is the line-12 aggregation, floored at zero by if_above', () => {
    const values: EeKmdValues = {
      'l10n_ee_vat_4.balance': 1000,
      'l10n_ee_vat_4_1.balance': 100,
      'l10n_ee_vat_5.balance': 400,
      'l10n_ee_vat_10.balance': 50,
      'l10n_ee_vat_11.balance': 20,
    };
    expect(eeKmdVatPayable(values)).toBe(730);
    expect(eeKmdVatPayable({ 'l10n_ee_vat_4.balance': 100, 'l10n_ee_vat_5.balance': 500 })).toBe(0);
    expect(eeKmdVatPayable({})).toBe(0);
  });

  test('overpaid is the negated line-12 amount, floored at zero by if_above', () => {
    expect(eeKmdVatOverpaid({ 'l10n_ee_vat_4.balance': 100, 'l10n_ee_vat_5.balance': 500 })).toBe(
      400,
    );
    expect(eeKmdVatOverpaid({ 'l10n_ee_vat_4.balance': 1000, 'l10n_ee_vat_5.balance': 400 })).toBe(
      0,
    );
    expect(eeKmdVatOverpaid({})).toBe(0);
  });

  test('if_above/if_below keep only the matching sign', () => {
    expect(eeKmdApplySubformula('if_above(EUR(0))', 5)).toBe(5);
    expect(eeKmdApplySubformula('if_above(EUR(0))', -5)).toBe(0);
    expect(eeKmdApplySubformula('if_below(EUR(0))', -5)).toBe(-5);
    expect(eeKmdApplySubformula('if_below(EUR(0))', 5)).toBe(0);
    expect(eeKmdApplySubformula(null, 5)).toBe(5);
  });

  test('non-arithmetic expressions are typed failures, not silent zeros', () => {
    const code = (fn: () => unknown): string => {
      try {
        fn();
      } catch (error) {
        return (error as EeError).code;
      }
      return 'no error';
    };
    expect(code(() => eeKmdEvaluate('missing.line', 'balance', {}))).toBe(
      'unknown_report_expression',
    );
    expect(code(() => eeKmdEvaluate('l10n_ee_vat_1', 'sale', {}))).toBe(
      'not_aggregation_expression',
    );
    expect(code(() => eeKmdApplySubformula('editable;rounding=0', 1))).toBe(
      'unsupported_subformula',
    );
  });
});
