// Odoo 20 source: odoo-old/addons/sale/models/sale_order_line.py:1079-1089
// (_compute_amount).
import { describe, expect, test } from 'bun:test';

import { computeSaleLineAmount } from '../index';

import { baseLine, company, tax } from './helpers';

describe('computeSaleLineAmount (_compute_amount, sale_order_line.py:1080-1089)', () => {
  test('one line with an excluded tax', () => {
    expect(computeSaleLineAmount(baseLine({ priceUnit: 100, quantity: 2 }), company)).toEqual({
      priceSubtotal: 200,
      priceTotal: 220,
      priceTax: 20,
    });
  });

  test('one line with an included tax', () => {
    expect(
      computeSaleLineAmount(
        baseLine({ priceUnit: 110, taxes: [tax({ priceIncludeOverride: 'tax_included' })] }),
        company,
      ),
    ).toEqual({ priceSubtotal: 100, priceTotal: 110, priceTax: 10 });
  });

  test('several taxes add their amounts', () => {
    const amounts = computeSaleLineAmount(
      baseLine({
        taxes: [tax(), tax({ id: 2, sequence: 2, amount: 5, taxGroup: undefined })],
      }),
      company,
    );
    expect(amounts).toEqual({ priceSubtotal: 100, priceTotal: 115, priceTax: 15 });
  });

  test('a discount lowers the taxed base', () => {
    expect(
      computeSaleLineAmount(baseLine({ priceUnit: 100, quantity: 2, discount: 25 }), company),
    ).toEqual({ priceSubtotal: 150, priceTotal: 165, priceTax: 15 });
  });
});
