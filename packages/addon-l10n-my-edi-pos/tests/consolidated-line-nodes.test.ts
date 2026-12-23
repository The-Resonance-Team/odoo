import { describe, expect, test } from 'bun:test';

import {
  consolidatedGrossSubtotalAndDiscount,
  consolidatedItemNode,
  consolidatedItemPriceExtension,
} from '@odoo/addon-l10n-my-edi-pos';

describe('consolidatedItemNode (account_edi_xml_ubl_my.py:387-401)', () => {
  test('the line name is the item name and description, classified 004/CLASS', () => {
    expect(consolidatedItemNode('Order 1-Order 3')).toEqual({
      'cac:Item': {
        'cbc:Description': { _text: 'Order 1-Order 3' },
        'cbc:Name': { _text: 'Order 1-Order 3' },
        'cac:CommodityClassification': {
          'cbc:ItemClassificationCode': { _text: '004', listID: 'CLASS' },
        },
      },
    });
  });
});

describe('consolidatedItemPriceExtension (account_edi_xml_ubl_my.py:403-415)', () => {
  test('the tax-excluded total in the document currency', () => {
    expect(
      consolidatedItemPriceExtension({
        totalExcluded: 500,
        currencyName: 'MYR',
        currencyDecimalPlaces: 2,
      }),
    ).toEqual({
      'cac:ItemPriceExtension': {
        'cbc:Amount': { _text: '500.00', currencyID: 'MYR' },
      },
    });
  });

  test('the amount uses the currency decimals', () => {
    expect(
      consolidatedItemPriceExtension({
        totalExcluded: 1.005,
        currencyName: 'USD',
        currencyDecimalPlaces: 2,
      })['cac:ItemPriceExtension']['cbc:Amount']._text,
    ).toBe('1.01');
  });
});

describe('consolidatedGrossSubtotalAndDiscount (account_edi_xml_ubl_my.py:417-435)', () => {
  test('the pre-computed discount replaces the base value and raises the gross unit price', () => {
    // Odoo test_consolidate_invoices_with_different_discounts: 600 undiscounted, 500 after discounts.
    const values = consolidatedGrossSubtotalAndDiscount(
      {
        discountAmount: 0,
        discountAmountCurrency: 0,
        grossPriceUnit: 500,
        grossPriceUnitCurrency: 500,
        grossSubtotal: 500,
      },
      { discountAmount: 100, discountAmountCurrency: 100 },
    );
    expect(values.discountAmount).toBe(100);
    expect(values.discountAmountCurrency).toBe(100);
    expect(values.grossPriceUnit).toBe(600);
    expect(values.grossPriceUnitCurrency).toBe(600);
    expect(values.grossSubtotal).toBe(500);
  });
});
