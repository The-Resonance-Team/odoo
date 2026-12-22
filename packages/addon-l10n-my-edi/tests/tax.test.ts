import { describe, expect, test } from 'bun:test';

import {
  computeMalaysianTaxType,
  displayTaxExemptionReason,
  taxCategoryValues,
  taxGroupingKey,
} from '@odoo/addon-l10n-my-edi';

// Ported from odoo-old/addons/l10n_my_edi/models/account_tax.py:37-50 and
// account_edi_xml_ubl_my.py:161-190, 335-349 (Odoo 20 @ 67611077d3ee).

describe('Malaysian tax type (account_tax.py:37-50)', () => {
  test('outside Malaysia the type is unset', () => {
    expect(
      computeMalaysianTaxType({ amount: 10, countryCode: 'US', taxScope: 'consu' }),
    ).toBeNull();
    expect(computeMalaysianTaxType({ amount: 10, taxScope: 'consu' })).toBeNull();
  });

  test('the scope picks sales, service or not applicable', () => {
    expect(computeMalaysianTaxType({ amount: 10, countryCode: 'MY', taxScope: 'consu' })).toBe(
      '01',
    );
    expect(computeMalaysianTaxType({ amount: 8, countryCode: 'MY', taxScope: 'service' })).toBe(
      '02',
    );
    expect(computeMalaysianTaxType({ amount: 6, countryCode: 'MY', taxScope: null })).toBe('06');
  });

  test('a zero-amount tax with a scope is an exemption', () => {
    expect(computeMalaysianTaxType({ amount: 0, countryCode: 'MY', taxScope: 'consu' })).toBe('E');
    // Without a scope, the zero amount falls through to the scope checks.
    expect(computeMalaysianTaxType({ amount: 0, countryCode: 'MY', taxScope: null })).toBe('06');
  });
});

describe('tax grouping key (account_edi_xml_ubl_my.py:161-190)', () => {
  const saleTax = { taxType: '01' as const, amount: 10, amountType: 'percent' };

  test('a line without tax on a regular invoice returns null (the caller raises)', () => {
    expect(taxGroupingKey({ isConsolidated: false })).toBeNull();
  });

  test('a line without tax on a consolidated invoice uses category 06', () => {
    expect(taxGroupingKey({ isConsolidated: true })).toEqual({
      taxCategoryCode: '06',
      taxExemptionReason: undefined,
      amount: 0,
      amountType: 'percent',
    });
  });

  test('a regular tax keeps its type, amount and amount type', () => {
    expect(
      taxGroupingKey({ tax: { ...saleTax, amountType: 'fixed' }, isConsolidated: false }),
    ).toEqual({
      taxCategoryCode: '01',
      taxExemptionReason: undefined,
      amount: 10,
      amountType: 'fixed',
    });
  });

  test('only an exempt tax carries a reason, document first then tax', () => {
    const exempt = {
      taxType: 'E' as const,
      amount: 0,
      amountType: 'percent',
      exemptionReason: 'Tax reason',
    };
    expect(
      taxGroupingKey({ tax: exempt, isConsolidated: false, documentExemptionReason: 'Doc reason' })!
        .taxExemptionReason,
    ).toBe('Doc reason');
    expect(taxGroupingKey({ tax: exempt, isConsolidated: false })!.taxExemptionReason).toBe(
      'Tax reason',
    );
    expect(
      taxGroupingKey({
        tax: saleTax,
        isConsolidated: false,
        documentExemptionReason: 'Doc reason',
      })!.taxExemptionReason,
    ).toBeUndefined();
  });

  test('an unset tax type stays unset, as in Odoo', () => {
    expect(
      taxGroupingKey({
        tax: { taxType: null, amount: 5, amountType: 'percent' },
        isConsolidated: false,
      })?.taxCategoryCode,
    ).toBeNull();
  });
});

describe('tax category values (account_edi_xml_ubl_my.py:335-349)', () => {
  test('a percent key exposes the percent', () => {
    expect(taxCategoryValues({ taxCategoryCode: '01', amount: 10, amountType: 'percent' })).toEqual(
      {
        id: '01',
        name: undefined,
        percent: 10,
        taxExemptionReason: undefined,
        taxScheme: { id: 'OTH', schemeId: 'UN/ECE 5153', schemeAgencyId: '6' },
      },
    );
  });

  test('a non-percent key omits the percent and the reason doubles as the name', () => {
    const values = taxCategoryValues({
      taxCategoryCode: 'E',
      taxExemptionReason: 'Exempt',
      amount: 0,
      amountType: 'fixed',
    });
    expect(values.percent).toBeUndefined();
    expect(values.name).toBe('Exempt');
    expect(values.taxExemptionReason).toBe('Exempt');
  });
});

describe('exemption reason visibility (account_move.py:102-108)', () => {
  test('shown with a proxy user and at least one exempt tax', () => {
    expect(displayTaxExemptionReason({ hasProxyUser: true, taxTypes: ['01', 'E'] })).toBe(true);
    expect(displayTaxExemptionReason({ hasProxyUser: true, taxTypes: ['01'] })).toBe(false);
    expect(displayTaxExemptionReason({ hasProxyUser: false, taxTypes: ['E'] })).toBe(false);
  });
});
