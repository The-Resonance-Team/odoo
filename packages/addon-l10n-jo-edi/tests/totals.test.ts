import { describe, expect, test } from 'bun:test';

import {
  joDocumentAllowanceCharge,
  joDocumentTaxTotal,
  joMonetaryTotalNode,
  joMonetaryTotals,
} from '@odoo/addon-l10n-jo-edi';

import { groupingFunction, makeBaseLine, salesLine, specialLine } from './fixtures';

describe('Jordan monetary totals', () => {
  test('sales invoice (type_3.xml): gross 1000, discount 100, total 990', () => {
    const totals = joMonetaryTotals({
      baseLines: [salesLine()],
      totalGroupingFunction: groupingFunction,
      isSalesRefund: false,
    });
    expect(totals).toEqual({
      taxExclusiveAmount: 1000,
      taxInclusiveAmount: 990,
      allowanceTotalAmount: 100,
      prepaidAmount: null,
      payableAmount: 990,
      monetaryTotalTag: 'cac:LegalMonetaryTotal',
    });
    expect(joMonetaryTotalNode({ totals, currencyName: 'JO' })).toEqual({
      'cbc:TaxExclusiveAmount': { _text: '1000.000', currencyID: 'JO' },
      'cbc:TaxInclusiveAmount': { _text: '990.000', currencyID: 'JO' },
      'cbc:AllowanceTotalAmount': { _text: '100.000', currencyID: 'JO' },
      'cbc:PrepaidAmount': null,
      'cbc:PayableAmount': { _text: '990.000', currencyID: 'JO' },
    });
  });

  test('special invoice (type_5.xml): fixed and general taxes both enter the total', () => {
    const totals = joMonetaryTotals({
      baseLines: [specialLine()],
      totalGroupingFunction: groupingFunction,
      isSalesRefund: false,
    });
    expect(totals.taxExclusiveAmount).toBe(100);
    expect(totals.allowanceTotalAmount).toBe(0);
    expect(totals.taxInclusiveAmount).toBe(121);
    expect(totals.payableAmount).toBe(121);
  });

  test('refund (type_4.xml): PrepaidAmount is 0', () => {
    const totals = joMonetaryTotals({
      baseLines: [salesLine()],
      totalGroupingFunction: groupingFunction,
      isSalesRefund: true,
    });
    expect(totals.prepaidAmount).toBe(0);
    expect(joMonetaryTotalNode({ totals, currencyName: 'JO' })['cbc:PrepaidAmount']).toEqual({
      _text: '0.000',
      currencyID: 'JO',
    });
  });

  test('several lines aggregate in order', () => {
    const second = makeBaseLine({
      id: 2,
      priceUnit: 5,
      quantity: 100,
      discount: 10,
      rawTotalExcludedCurrency: 450,
      totalExcludedCurrency: 450,
      totalIncludedCurrency: 495,
      taxes: [
        {
          id: 1,
          amount: 10,
          amountType: 'percent',
          baseAmountCurrency: 450,
          taxAmountCurrency: 45,
        },
      ],
    });
    const totals = joMonetaryTotals({
      baseLines: [salesLine(), second],
      totalGroupingFunction: groupingFunction,
      isSalesRefund: false,
    });
    expect(totals.taxExclusiveAmount).toBe(1500);
    expect(totals.allowanceTotalAmount).toBe(150);
    expect(totals.taxInclusiveAmount).toBe(1485);
  });

  test('a debit note uses the requested monetary total tag', () => {
    expect(
      joMonetaryTotals({
        baseLines: [salesLine()],
        totalGroupingFunction: groupingFunction,
        isSalesRefund: false,
        documentType: 'debit_note',
      }).monetaryTotalTag,
    ).toBe('cac:RequestedMonetaryTotal');
  });
});

describe('Jordan document tax total', () => {
  test('income taxpayers have no tax total', () => {
    expect(
      joDocumentTaxTotal({
        isIncomeTaxPayer: true,
        isSalesRefund: false,
        baseLines: [salesLine()],
        taxGroupingFunction: groupingFunction,
        currencyName: 'JO',
      }),
    ).toBeNull();
  });

  test('a sales invoice has only the total tax amount (type_3.xml)', () => {
    const node = joDocumentTaxTotal({
      isIncomeTaxPayer: false,
      isSalesRefund: false,
      baseLines: [salesLine()],
      taxGroupingFunction: groupingFunction,
      currencyName: 'JO',
    });
    expect(node).toEqual({
      'cbc:TaxAmount': { _text: '90.000', currencyID: 'JO' },
      'cac:TaxSubtotal': null,
      'cac:WithholdingTaxTotal': null,
    });
  });

  test('a sales refund keeps the tax subtotals (type_4.xml)', () => {
    const node = joDocumentTaxTotal({
      isIncomeTaxPayer: false,
      isSalesRefund: true,
      baseLines: [salesLine()],
      taxGroupingFunction: groupingFunction,
      currencyName: 'JO',
    });
    expect(node!['cbc:TaxAmount']).toEqual({ _text: '90.000', currencyID: 'JO' });
    expect(node!['cac:TaxSubtotal']).toEqual([
      {
        'cbc:TaxableAmount': { _text: '900.000', currencyID: 'JO' },
        'cbc:TaxAmount': { _text: '90.000', currencyID: 'JO' },
        'cbc:Percent': null,
        'cac:TaxCategory': {
          'cbc:ID': { _text: 'S', schemeID: 'UN/ECE 5305', schemeAgencyID: '6' },
          'cbc:Percent': { _text: 10 },
          'cac:TaxScheme': {
            'cbc:ID': { _text: 'VAT', schemeID: 'UN/ECE 5153', schemeAgencyID: '6' },
          },
        },
      },
    ]);
  });

  test('fixed taxes are left out of the document total (type_5.xml)', () => {
    const node = joDocumentTaxTotal({
      isIncomeTaxPayer: false,
      isSalesRefund: false,
      baseLines: [specialLine()],
      taxGroupingFunction: groupingFunction,
      currencyName: 'JO',
    });
    expect(node!['cbc:TaxAmount']).toEqual({ _text: '11.000', currencyID: 'JO' });
  });
});

describe('Jordan document allowance charge', () => {
  test('one node recaps the line discounts (type_3.xml)', () => {
    expect(joDocumentAllowanceCharge({ baseLines: [salesLine()], currencyName: 'JO' })).toEqual({
      'cbc:ChargeIndicator': { _text: 'false' },
      'cbc:AllowanceChargeReason': { _text: 'discount' },
      'cbc:Amount': { _text: '100.000', currencyID: 'JO' },
    });
  });

  test('it sums several lines', () => {
    const second = makeBaseLine({
      id: 2,
      priceUnit: 5,
      quantity: 10,
      discount: 0,
      rawTotalExcludedCurrency: 50,
      totalExcludedCurrency: 50,
      totalIncludedCurrency: 50,
    });
    const node = joDocumentAllowanceCharge({
      baseLines: [salesLine(), second],
      currencyName: 'JO',
    });
    expect(node['cbc:Amount']).toEqual({ _text: '100.000', currencyID: 'JO' });
  });
});
