import { describe, expect, test } from 'bun:test';

import { lineTaxTotal, prepaymentLineNode } from '@odoo/addon-l10n-sa-edi';

// Ported from odoo-old/addons/l10n_sa_edi/models/zatca_ubl_mixin.py:175-202
// and account_edi_xml_ubl_21_zatca.py:203-284. The down-payment vectors are
// the sale-order scenario of tests/test_edi_zatca.py:203-330, reduced to the
// aggregated tax values Odoo computes.

const key = {
  taxCategoryCode: 'S',
  taxExemptionReasonCode: null,
  taxExemptionReason: null,
  amount: 15,
  amountType: 'percent',
};

const aggregated = [
  { groupingKey: key, baseAmountCurrency: 100, taxAmountCurrency: 15 },
  { groupingKey: null, baseAmountCurrency: 50, taxAmountCurrency: 5 },
];

describe('line tax total (zatca_ubl_mixin.py:175-202)', () => {
  test('tax amount and net rounding amount, skipping null keys', () => {
    expect(lineTaxTotal({ aggregatedTaxDetails: aggregated, currencyDp: 2 })).toEqual({
      taxAmount: '15.00',
      roundingAmount: '115.00',
    });
  });

  test('no details is zero', () => {
    expect(lineTaxTotal({ aggregatedTaxDetails: [], currencyDp: 2 })).toEqual({
      taxAmount: '0.00',
      roundingAmount: '0.00',
    });
  });
});

describe('prepayment line node (account_edi_xml_ubl_21_zatca.py:203-253)', () => {
  test('a fixed quantity, a document reference and a zero price', () => {
    const node = prepaymentLineNode({
      lineIndex: 3,
      prepaymentMoveName: 'INV/2022/00001',
      prepaymentMoveIssueDate: new Date('2022-09-05T05:20:02Z'),
      currencyName: 'SAR',
      currencyDp: 2,
      aggregatedTaxDetails: aggregated,
    });
    expect(node.id).toBe('3');
    expect(node.invoicedQuantity).toEqual({ text: '1.0', unitCode: 'C62' });
    expect(node.lineExtensionAmount).toEqual({ text: '0.00', currencyId: 'SAR' });
    expect(node.documentReference).toEqual({
      id: 'INV/2022/00001',
      issueDate: '2022-09-05',
      issueTime: '08:20:02',
      documentTypeCode: '386',
    });
    expect(node.item.description).toBe('Down Payment');
    expect(node.item.name).toBe('Down Payment');
    expect(node.item.classifiedTaxCategories).toEqual([
      { code: 'S', percent: 15, exemptionReasonCode: null, exemptionReason: null },
    ]);
    expect(node.price).toEqual({ priceAmount: { text: '0', currencyId: 'SAR' } });
    expect(node.taxTotal.taxSubtotals).toHaveLength(1);
  });

  test('a missing prepayment issue date leaves the date and time empty', () => {
    const node = prepaymentLineNode({
      lineIndex: 1,
      prepaymentMoveName: 'INV/1',
      prepaymentMoveIssueDate: null,
      currencyName: 'SAR',
      currencyDp: 2,
      aggregatedTaxDetails: [],
    });
    expect(node.documentReference.issueDate).toBeNull();
    expect(node.documentReference.issueTime).toBeNull();
  });
});
