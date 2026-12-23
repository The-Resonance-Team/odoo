import { describe, expect, test } from 'bun:test';

import {
  companyParentOfDomain,
  computeDisplayWithholding,
  computeHideTaxBaseAccount,
  filterWithholdingTaxes,
  getWithholdingTaxDomain,
  matchesWithholdingTaxDomain,
  type WithholdingTaxRef,
} from '@odoo/addon-l10n-account-withholding-tax';

const hierarchy = {
  parentById: new Map<number, number | null>([
    [1, null],
    [2, 1],
    [3, 2],
  ]),
};

const wth = (overrides: Partial<WithholdingTaxRef> = {}): WithholdingTaxRef => ({
  typeTaxUse: 'sale',
  isWithholdingTax: true,
  ...overrides,
});

describe('companyParentOfDomain', () => {
  test('a record company is allowed when it is false or a parent of an allowed company', () => {
    // odoo/orm/models.py:162-176: parent_path root first, then False.
    expect(companyParentOfDomain([3], hierarchy)).toEqual([['company_id', 'in', [1, 2, 3, false]]]);
  });

  test('several companies keep the path order and repeats', () => {
    expect(companyParentOfDomain([2, 3], hierarchy)).toEqual([
      ['company_id', 'in', [1, 2, 1, 2, 3, false]],
    ]);
  });

  test('no company only allows shared records', () => {
    expect(companyParentOfDomain([], hierarchy)).toEqual([['company_id', '=', false]]);
  });
});

describe('getWithholdingTaxDomain', () => {
  test('an outbound payment looks for purchase withholding taxes', () => {
    // models/account_withholding_line.py:429-434, Domain.AND in prefix notation.
    expect(getWithholdingTaxDomain([3], hierarchy, 'outbound')).toEqual([
      '&',
      '&',
      ['company_id', 'in', [1, 2, 3, false]],
      ['type_tax_use', '=', 'purchase'],
      ['is_withholding_tax', '=', true],
    ]);
  });

  test('an inbound payment looks for sale withholding taxes', () => {
    const domain = getWithholdingTaxDomain([3], hierarchy, 'inbound');
    expect(domain[3]).toEqual(['type_tax_use', '=', 'sale']);
  });

  test('the matching predicate follows the side and the flag', () => {
    expect(matchesWithholdingTaxDomain(wth(), 'inbound')).toBe(true);
    expect(matchesWithholdingTaxDomain(wth(), 'outbound')).toBe(false);
    expect(matchesWithholdingTaxDomain(wth({ typeTaxUse: 'purchase' }), 'outbound')).toBe(true);
    expect(matchesWithholdingTaxDomain(wth({ isWithholdingTax: false }), 'inbound')).toBe(false);
  });

  test('filtering keeps the matching taxes in order', () => {
    const taxes = [
      wth({ typeTaxUse: 'sale' }),
      wth({ typeTaxUse: 'purchase' }),
      wth({ typeTaxUse: 'sale' }),
    ];
    expect(filterWithholdingTaxes(taxes, 'inbound')).toHaveLength(2);
    expect(filterWithholdingTaxes(taxes, 'outbound')).toHaveLength(1);
  });
});

describe('computeDisplayWithholding', () => {
  // models/account_payment.py:48-65, wizards/account_payment_register.py:126-152.
  test('a company without a matching withholding tax hides the feature', () => {
    expect(
      computeDisplayWithholding({ availableWithholdingTaxes: [], paymentType: 'inbound' }),
    ).toBe(false);
    expect(
      computeDisplayWithholding({
        availableWithholdingTaxes: [wth({ typeTaxUse: 'purchase' })],
        paymentType: 'inbound',
      }),
    ).toBe(false);
  });

  test('a matching tax shows it', () => {
    expect(
      computeDisplayWithholding({ availableWithholdingTaxes: [wth()], paymentType: 'inbound' }),
    ).toBe(true);
  });

  test('a refund line inverts the payment type on the wizard', () => {
    expect(
      computeDisplayWithholding({
        availableWithholdingTaxes: [wth({ typeTaxUse: 'purchase' })],
        paymentType: 'inbound',
        hasRefundLine: true,
      }),
    ).toBe(true);
    expect(
      computeDisplayWithholding({
        availableWithholdingTaxes: [wth()],
        paymentType: 'inbound',
        hasRefundLine: true,
      }),
    ).toBe(false);
  });

  test('the wizard hides it when several entries would be created', () => {
    expect(
      computeDisplayWithholding({
        availableWithholdingTaxes: [wth()],
        paymentType: 'inbound',
        canEditWizard: false,
      }),
    ).toBe(false);
    expect(
      computeDisplayWithholding({
        availableWithholdingTaxes: [wth()],
        paymentType: 'inbound',
        canGroupPayments: true,
        groupPayment: false,
      }),
    ).toBe(false);
    expect(
      computeDisplayWithholding({
        availableWithholdingTaxes: [wth()],
        paymentType: 'inbound',
        canGroupPayments: true,
        groupPayment: true,
      }),
    ).toBe(true);
  });
});

describe('computeHideTaxBaseAccount', () => {
  test('the account column is hidden when the company sets the base account', () => {
    // models/account_payment.py:67-74.
    expect(computeHideTaxBaseAccount(null)).toBe(false);
    expect(computeHideTaxBaseAccount(5)).toBe(true);
  });
});
