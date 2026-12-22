import { describe, expect, test } from 'bun:test';

import {
  joClearItemDescription,
  joDocumentTaxSubtotalNode,
  joLineAllowanceChargeNode,
  joLineClassifiedTaxCategoryNode,
  joLineEdiId,
  joLineIdNode,
  joLinePriceNode,
  joLineQuantityUnitCode,
  joLineTaxSubtotalNode,
  joTaxCategoryNode,
} from '@odoo/addon-l10n-jo-edi';

describe('Jordan UBL line nodes', () => {
  test('document subtotal drops its own Percent, line subtotal has none', () => {
    const groupingKey = {
      key: 'p',
      taxCategoryCode: 'S',
      amount: 10,
      amountType: 'percent',
    };
    const documentSubtotal = joDocumentTaxSubtotalNode({
      groupingKey,
      taxableAmountCurrency: 900,
      taxAmountCurrency: 90,
      currencyName: 'JO',
    });
    expect(documentSubtotal['cbc:TaxableAmount']).toEqual({
      _text: '900.000',
      currencyID: 'JO',
    });
    expect(documentSubtotal['cbc:TaxAmount']).toEqual({ _text: '90.000', currencyID: 'JO' });
    expect(documentSubtotal['cbc:Percent']).toBeNull();
    expect(documentSubtotal['cac:TaxCategory']).toEqual(joTaxCategoryNode(groupingKey));

    const lineSubtotal = joLineTaxSubtotalNode({
      groupingKey,
      taxableAmountCurrency: 900,
      taxAmountCurrency: 90,
      currencyName: 'JO',
    });
    expect(lineSubtotal['cbc:Percent']).toBeUndefined();
    expect(lineSubtotal['cac:TaxCategory']).toEqual(joTaxCategoryNode(groupingKey));
  });

  test('line price node carries the gross unit price and the discount (type_3.xml)', () => {
    expect(
      joLinePriceNode({
        grossPriceUnitCurrency: 10,
        discountAmountCurrency: 100,
        currencyName: 'JO',
      }),
    ).toEqual({
      'cac:Price': {
        'cbc:PriceAmount': { _text: '10.000', currencyID: 'JO' },
        'cac:AllowanceCharge': {
          'cbc:ChargeIndicator': { _text: 'false' },
          'cbc:AllowanceChargeReason': { _text: 'DISCOUNT' },
          'cbc:Amount': { _text: '100.000', currencyID: 'JO' },
        },
      },
    });
    const noDiscount = joLinePriceNode({
      grossPriceUnitCurrency: 100,
      discountAmountCurrency: -0,
      currencyName: 'JO',
    });
    const allowance = noDiscount['cac:Price'] as Record<string, Record<string, unknown>>;
    expect((allowance['cac:AllowanceCharge'] as Record<string, unknown>)['cbc:Amount']).toEqual({
      _text: '0.000',
      currencyID: 'JO',
    });
  });

  test('line id uses the matched EDI id, else the line index', () => {
    expect(joLineIdNode({ 1: 4, 3: 2 }, 1)).toEqual({ 'cbc:ID': { _text: 4 } });
    expect(joLineIdNode({ 1: 4, 3: 2 }, 2)).toEqual({ 'cbc:ID': { _text: 2 } });
    expect(joLineEdiId(9)).toBe(9);
    expect(joLineQuantityUnitCode()).toBe('PCE');
  });

  test('item description is cleared and no line tax category or allowance is emitted', () => {
    expect(
      joClearItemDescription({
        'cbc:Name': { _text: 'product_a' },
        'cbc:Description': { _text: 'x' },
      }),
    ).toEqual({
      'cbc:Name': { _text: 'product_a' },
      'cbc:Description': null,
    });
    expect(joLineClassifiedTaxCategoryNode()).toBeNull();
    expect(joLineAllowanceChargeNode()).toBeNull();
  });
});
