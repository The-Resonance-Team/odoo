import { describe, expect, test } from 'bun:test';

import {
  gstLineCode,
  gstReverseChargeForTax,
  gstTaxDetailsByLineCode,
  gstTaxType,
  type GstTagIds,
} from '@odoo/addon-l10n-in';

const tags: GstTagIds = { igst: 1, cgst: 2, sgst: 3, cess: 4, stateCess: 5 };

describe('GST tax type from tags', () => {
  test('first match in igst, cgst, sgst, cess order', () => {
    expect(gstTaxType(tags, [])).toBe(null);
    expect(gstTaxType(tags, [4])).toBe('cess');
    expect(gstTaxType(tags, [3])).toBe('sgst');
    expect(gstTaxType(tags, [2, 1])).toBe('igst');
    expect(gstTaxType(tags, [2, 3])).toBe('cgst');
    expect(gstTaxType(tags, [1, 2])).toBe('igst');
  });
});

describe('GST line code', () => {
  const base = {
    taxAmountCurrency: 100,
    currencyRounding: 0.01,
    tagIds: [] as number[],
    tags,
    amountType: 'percent',
    reverseCharge: false,
  };

  test('zero amounts and untagged taxes stay other', () => {
    expect(gstLineCode({ ...base, taxAmountCurrency: 0 })).toBe('other');
    // 0.004 rounds to zero at 0.01.
    expect(gstLineCode({ ...base, taxAmountCurrency: 0.004, tagIds: [1] })).toBe('other');
    expect(gstLineCode({ ...base, taxAmountCurrency: 0.005, tagIds: [1] })).toBe('igst');
  });

  test('GST tags map to their code, with a reverse-charge suffix', () => {
    expect(gstLineCode({ ...base, tagIds: [1] })).toBe('igst');
    expect(gstLineCode({ ...base, tagIds: [2] })).toBe('cgst');
    expect(gstLineCode({ ...base, tagIds: [3] })).toBe('sgst');
    expect(gstLineCode({ ...base, tagIds: [1], reverseCharge: true })).toBe('igst_rc');
  });

  test('cgst, sgst, igst order without break: the last matching GST tag wins', () => {
    expect(gstLineCode({ ...base, tagIds: [1, 2] })).toBe('igst');
    expect(gstLineCode({ ...base, tagIds: [3, 2] })).toBe('sgst');
    expect(gstLineCode({ ...base, tagIds: [3, 2, 1] })).toBe('igst');
  });

  test('cess wins over GST tags and a fixed amount is non-ad-valorem', () => {
    expect(gstLineCode({ ...base, tagIds: [1, 4] })).toBe('cess');
    expect(gstLineCode({ ...base, tagIds: [4], amountType: 'fixed' })).toBe('cess_non_advol');
    expect(gstLineCode({ ...base, tagIds: [5] })).toBe('state_cess');
    expect(gstLineCode({ ...base, tagIds: [5], amountType: 'fixed' })).toBe('state_cess_non_advol');
  });
});

describe('reverse charge for overseas/SEZ taxes', () => {
  test('cleared only when every tax repartition line carries IGST', () => {
    expect(
      gstReverseChargeForTax({
        gstTreatment: 'overseas',
        isReverseCharge: true,
        igstTagId: 1,
        taxRepartitionTagIds: [[9, 1], [1]],
      }),
    ).toBe(false);
    expect(
      gstReverseChargeForTax({
        gstTreatment: 'special_economic_zone',
        isReverseCharge: true,
        igstTagId: 1,
        taxRepartitionTagIds: [[9]],
      }),
    ).toBe(true);
    // all([]) is true: no tax repartition line also clears it.
    expect(
      gstReverseChargeForTax({
        gstTreatment: 'overseas',
        isReverseCharge: true,
        igstTagId: 1,
        taxRepartitionTagIds: [],
      }),
    ).toBe(false);
    expect(
      gstReverseChargeForTax({
        gstTreatment: 'regular',
        isReverseCharge: true,
        igstTagId: 1,
        taxRepartitionTagIds: [[9]],
      }),
    ).toBe(true);
  });
});

describe('tax details by line code', () => {
  test('keeps the first rate and sums amounts per line code', () => {
    expect(
      gstTaxDetailsByLineCode([
        {
          lineCode: 'igst',
          taxAmount: 18,
          taxAmountCurrency: 18,
          tax: { amount: 18, reverseCharge: false },
        },
        {
          lineCode: 'igst',
          taxAmount: 9,
          taxAmountCurrency: 9,
          tax: { amount: 18, reverseCharge: false },
        },
        {
          lineCode: 'cess',
          taxAmount: 1,
          taxAmountCurrency: 1,
          tax: { amount: 5, reverseCharge: false },
        },
        {
          lineCode: 'cgst_rc',
          taxAmount: 2,
          taxAmountCurrency: 2,
          tax: { amount: 9, reverseCharge: true },
        },
      ]),
    ).toEqual({
      igst_rate: 18,
      igst_amount: 27,
      igst_amount_currency: 27,
      cess_rate: 5,
      cess_amount: 1,
      cess_amount_currency: 1,
      cgst_rc_rate: 9,
      cgst_rc_amount: 2,
      cgst_rc_amount_currency: 2,
      is_reverse_charge: true,
    });
  });

  test('an empty input gives an empty record', () => {
    expect(gstTaxDetailsByLineCode([])).toEqual({});
  });
});
