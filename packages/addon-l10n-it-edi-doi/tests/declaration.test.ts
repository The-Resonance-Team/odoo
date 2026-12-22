import { describe, expect, test } from 'bun:test';
import {
  buildThresholdWarningMessage,
  computeInvoiced,
  computeNotYetInvoiced,
  computeRemaining,
  declarationDisplayName,
  DOI_STATES,
  validDeclarationDomain,
} from '@odoo/addon-l10n-it-edi-doi';

import { formatEur } from './fixtures';

describe('declaration master data', () => {
  test('display name joins the two protocol numbers', () => {
    // declaration_of_intent.py:146-149.
    expect(declarationDisplayName('test 2019', 'threshold 1000')).toBe('test 2019-threshold 1000');
  });

  test('the state selection has Odoo values and order', () => {
    expect(DOI_STATES).toEqual(['draft', 'active', 'revoked', 'terminated']);
  });
});

describe('declaration amounts', () => {
  test('invoiced sums posted documents only', () => {
    // declaration_of_intent.py:151-157.
    expect(
      computeInvoiced([
        { state: 'posted', amount: 2000 },
        { state: 'draft', amount: 500 },
        { state: 'posted', amount: -500 },
        { state: 'cancel', amount: 999 },
      ]),
    ).toBe(1500);
    expect(computeInvoiced([])).toBe(0);
  });

  test('not yet invoiced sums confirmed sale orders only', () => {
    // declaration_of_intent.py:159-165.
    expect(
      computeNotYetInvoiced([
        { state: 'sale', amount: 2000 },
        { state: 'draft', amount: 500 },
        { state: 'sale', amount: 1000 },
        { state: 'cancel', amount: 999 },
      ]),
    ).toBe(3000);
    expect(computeNotYetInvoiced([])).toBe(0);
  });

  test('remaining is threshold minus both amounts', () => {
    // declaration_of_intent.py:167-170.
    expect(computeRemaining(1000, 0, 0)).toBe(1000);
    expect(computeRemaining(1000, 2000, 500)).toBe(-1500);
  });
});

describe('threshold warning', () => {
  // declaration_of_intent.py:172-193, expected strings from
  // tests/test_amounts_and_warnings.py.
  const base = {
    displayName: 'test 2019-threshold 1000',
    threshold: 1000,
    rounding: 0.01,
    formatAmount: formatEur,
  };

  test('empty while the updated remaining is not negative', () => {
    expect(buildThresholdWarningMessage({ ...base, invoiced: 1000, notYetInvoiced: 0 })).toBe('');
    expect(buildThresholdWarningMessage({ ...base, invoiced: 400, notYetInvoiced: 600 })).toBe('');
    expect(buildThresholdWarningMessage({ ...base, invoiced: 0, notYetInvoiced: 0 })).toBe('');
  });

  test('Odoo test_invoice_line_edit vector: 2 x 2000 invoiced', () => {
    expect(buildThresholdWarningMessage({ ...base, invoiced: 4000, notYetInvoiced: 0 })).toBe(
      'Pay attention, the threshold of your Declaration of Intent test 2019-threshold 1000 of 1,000.00\u00a0€ is exceeded by 3,000.00\u00a0€, this document included.\n' +
        'Invoiced: 4,000.00\u00a0€; Not Yet Invoiced: 0.00\u00a0€',
    );
  });

  test('Odoo test_sale_order_line_edit vector: 2 x 2000 planned', () => {
    expect(buildThresholdWarningMessage({ ...base, invoiced: 0, notYetInvoiced: 4000 })).toBe(
      'Pay attention, the threshold of your Declaration of Intent test 2019-threshold 1000 of 1,000.00\u00a0€ is exceeded by 3,000.00\u00a0€, this document included.\n' +
        'Invoiced: 0.00\u00a0€; Not Yet Invoiced: 4,000.00\u00a0€',
    );
  });

  test('decides at the currency rounding', () => {
    // 0.004 rounds to 0.00 at 0.01: the threshold is not exceeded.
    expect(buildThresholdWarningMessage({ ...base, invoiced: 1000.004, notYetInvoiced: 0 })).toBe(
      '',
    );
    // 0.01 rounds to 0.01: it is.
    expect(
      buildThresholdWarningMessage({ ...base, invoiced: 1000.01, notYetInvoiced: 0 }),
    ).toContain('is exceeded by 0.01\u00a0€');
  });
});

describe('valid declaration lookup', () => {
  test('domain is Odoo search order and values', () => {
    // declaration_of_intent.py:237-251.
    expect(
      validDeclarationDomain({
        companyId: 10,
        currencyId: 1,
        commercialPartnerId: 20,
        date: '2019-06-01',
      }),
    ).toEqual([
      ['state', '=', 'active'],
      ['company_id', '=', 10],
      ['currency_id', '=', 1],
      ['partner_id', '=', 20],
      ['start_date', '<=', '2019-06-01'],
      ['end_date', '>=', '2019-06-01'],
      ['remaining', '>', 0],
    ]);
  });
});
