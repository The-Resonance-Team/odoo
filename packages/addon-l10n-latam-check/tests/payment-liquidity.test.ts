import { describe, expect, test } from 'bun:test';

import { prepareMoveLiquidityLines, type MoveLiquidityInput } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_latam_check/models/account_payment.py:225-260.
// Odoo tests: tests/test_own_checks.py posts one liquidity line per check
// (two checks + one counterpart line, three checks + one counterpart line).

const AAA = 1n;
const BBB = 2n;
const ROOT = 10n;

function input(overrides: Partial<MoveLiquidityInput> = {}): MoveLiquidityInput {
  return {
    paymentMethodCode: 'new_third_party_checks',
    paymentType: 'inbound',
    currencyId: AAA,
    partnerId: 7n,
    outstandingAccountId: 5n,
    checkSuffix: 'INV/2026/0001',
    checks: [
      { id: 11n, name: '00000001', amount: 10, paymentDate: '2026-06-15' },
      { id: 12n, name: '00000002', amount: 20, paymentDate: '2026-06-16' },
    ],
    companyCurrencyId: AAA,
    companyCurrencyRounding: 0.01,
    rootCompanyId: ROOT,
    rateRows: [],
    ...overrides,
  };
}

describe('_prepare_move_liquidity_lines', () => {
  test('no checks means the base method runs', () => {
    expect(prepareMoveLiquidityLines(input({ checks: [] }))).toBeNull();
  });

  test('one line per check, inbound amounts positive', () => {
    expect(prepareMoveLiquidityLines(input())).toEqual([
      {
        name: 'Check 00000001 - INV/2026/0001',
        dateMaturity: '2026-06-15',
        amountCurrency: 10,
        balance: 10,
        checkIds: [],
        currencyId: AAA,
        partnerId: 7n,
        accountId: 5n,
      },
      {
        name: 'Check 00000002 - INV/2026/0001',
        dateMaturity: '2026-06-16',
        amountCurrency: 20,
        balance: 20,
        checkIds: [],
        currencyId: AAA,
        partnerId: 7n,
        accountId: 5n,
      },
    ]);
  });

  test('outbound amounts are negative', () => {
    const lines = prepareMoveLiquidityLines(
      input({
        paymentType: 'outbound',
        checks: [{ id: 11n, name: '00000001', amount: 25, paymentDate: '2026-06-15' }],
      }),
    );
    expect(lines?.[0].amountCurrency).toBe(-25);
    expect(lines?.[0].balance).toBe(-25);
  });

  test('only outbound own checks link the line back to the check', () => {
    const check = { id: 11n, name: '00000001', amount: 25, paymentDate: '2026-06-15' };
    expect(
      prepareMoveLiquidityLines(
        input({ paymentMethodCode: 'own_checks', paymentType: 'outbound', checks: [check] }),
      )?.[0].checkIds,
    ).toEqual([11n]);
    expect(
      prepareMoveLiquidityLines(
        input({
          paymentMethodCode: 'new_third_party_checks',
          paymentType: 'outbound',
          checks: [check],
        }),
      )?.[0].checkIds,
    ).toEqual([]);
    expect(
      prepareMoveLiquidityLines(
        input({ paymentMethodCode: 'own_checks', paymentType: 'inbound', checks: [check] }),
      )?.[0].checkIds,
    ).toEqual([]);
  });

  test('a missing check number renders as False', () => {
    const lines = prepareMoveLiquidityLines(
      input({
        checks: [{ id: 11n, name: null, amount: 1, paymentDate: '2026-06-15' }],
        checkSuffix: '',
      }),
    );
    expect(lines?.[0].name).toBe('Check False - ');
  });

  test('the balance converts on the check payment date', () => {
    const rateRows = [
      { currency: AAA, company: null, day: '2026-06-14', rate: 1 },
      { currency: BBB, company: null, day: '2026-06-14', rate: 2 },
    ];
    const lines = prepareMoveLiquidityLines(
      input({
        checks: [{ id: 11n, name: '00000001', amount: 100, paymentDate: '2026-06-15' }],
        companyCurrencyId: BBB,
        rateRows,
      }),
    );
    expect(lines?.[0].amountCurrency).toBe(100);
    expect(lines?.[0].balance).toBe(200);
  });
});
