import { describe, expect, test } from 'bun:test';

import { joLineTaxTotal } from '@odoo/addon-l10n-jo-edi';

import { groupingFunction, salesLine, specialLine } from './fixtures';

describe('Jordan line tax total', () => {
  test('income taxpayers have no line tax total', () => {
    expect(
      joLineTaxTotal({
        baseLine: salesLine(),
        taxGroupingFunction: groupingFunction,
        isIncomeTaxPayer: true,
        currencyName: 'JO',
      }),
    ).toBeNull();
  });

  test('sales line (type_3.xml): percent tax, rounding amount 990', () => {
    const node = joLineTaxTotal({
      baseLine: salesLine(),
      taxGroupingFunction: groupingFunction,
      isIncomeTaxPayer: false,
      currencyName: 'JO',
    });
    expect(node!['cbc:TaxAmount']).toEqual({ _text: '90.000', currencyID: 'JO' });
    expect(node!['cbc:RoundingAmount']).toEqual({ _text: '990.000', currencyID: 'JO' });
    expect(node!['cac:TaxSubtotal']).toHaveLength(1);
  });

  test('special line (type_5.xml): two subtotals, only percent counts in TaxAmount', () => {
    const node = joLineTaxTotal({
      baseLine: specialLine(),
      taxGroupingFunction: groupingFunction,
      isIncomeTaxPayer: false,
      currencyName: 'JO',
    });
    expect(node!['cbc:TaxAmount']).toEqual({ _text: '11.000', currencyID: 'JO' });
    expect(node!['cbc:RoundingAmount']).toEqual({ _text: '121.000', currencyID: 'JO' });
    expect(node!['cac:TaxSubtotal']).toEqual([
      {
        'cbc:TaxableAmount': { _text: '100.000', currencyID: 'JO' },
        'cbc:TaxAmount': { _text: '10.000', currencyID: 'JO' },
        'cac:TaxCategory': {
          'cbc:ID': { _text: 'S', schemeID: 'UN/ECE 5305', schemeAgencyID: '6' },
          'cbc:Percent': null,
          'cac:TaxScheme': {
            'cbc:ID': { _text: 'OTH', schemeID: 'UN/ECE 5153', schemeAgencyID: '6' },
          },
        },
      },
      {
        'cbc:TaxableAmount': { _text: '100.000', currencyID: 'JO' },
        'cbc:TaxAmount': { _text: '11.000', currencyID: 'JO' },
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
});
