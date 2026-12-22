import { describe, expect, test } from 'bun:test';

import { allowanceTotalAmount, payableAmount, prepaidAmount } from '@odoo/addon-l10n-sa-edi';

// Ported from odoo-old/addons/l10n_sa_edi/models/account_edi_xml_ubl_21_zatca.py:125-160.
// The cash-rounding vector comes from test_edi_zatca.py:744-779
// (99.55 + 15% -> 114.48, rounding to 115.00) and the fully prepaid one from
// test_edi_zatca.py:830-891 (payable 0.00).

const key = {
  taxCategoryCode: 'S',
  taxExemptionReasonCode: null,
  taxExemptionReason: null,
  amount: 15,
  amountType: 'percent',
};

describe('prepaid amount (account_edi_xml_ubl_21_zatca.py:133-147)', () => {
  test('sums base and tax of truthy grouping keys only', () => {
    expect(
      prepaidAmount([
        { groupingKey: key, baseAmountCurrency: 100, taxAmountCurrency: 15 },
        { groupingKey: null, baseAmountCurrency: 50, taxAmountCurrency: 5 },
        { groupingKey: key, baseAmountCurrency: 10, taxAmountCurrency: 1.5 },
      ]),
    ).toBe(126.5);
  });

  test('no details is zero', () => {
    expect(prepaidAmount([])).toBe(0);
  });
});

describe('payable amount (account_edi_xml_ubl_21_zatca.py:154-157)', () => {
  test('tax inclusive minus prepaid plus cash rounding', () => {
    expect(
      payableAmount({
        taxInclusiveAmountCurrency: 114.48,
        prepaid: 0,
        cashRoundingBaseAmountCurrency: 0.52,
      }),
    ).toBeCloseTo(115, 10);
  });

  test('a fully prepaid invoice is 0.00', () => {
    expect(
      payableAmount({
        taxInclusiveAmountCurrency: 460,
        prepaid: 460,
        cashRoundingBaseAmountCurrency: 0,
      }),
    ).toBe(0);
  });
});

describe('allowance total (account_edi_xml_ubl_21_zatca.py:149-152)', () => {
  test('is always formatted, even at zero', () => {
    expect(allowanceTotalAmount(0, 2)).toBe('0.00');
    expect(allowanceTotalAmount(12.345, 2)).toBe('12.35');
  });
});
