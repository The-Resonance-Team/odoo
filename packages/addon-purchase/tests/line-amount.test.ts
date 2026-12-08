// Odoo 20 source: odoo-old/addons/purchase/models/purchase_order_line.py:152-165
// (_compute_amount) and :241-244 (_compute_price_subtotal_to_invoice).
import { describe, expect, test } from 'bun:test';

import { computePurchaseLineAmount, computePurchaseLinePriceSubtotalToInvoice } from '../index';

import { baseLine, company, tax } from './helpers';

describe('computePurchaseLineAmount (_compute_amount, purchase_order_line.py:153-165)', () => {
  test('one line with an excluded tax', () => {
    expect(computePurchaseLineAmount(baseLine({ priceUnit: 100, quantity: 2 }), company)).toEqual({
      priceSubtotal: 200,
      priceTotal: 220,
      priceTax: 20,
    });
  });

  test('one line with an included tax', () => {
    expect(
      computePurchaseLineAmount(
        baseLine({ priceUnit: 110, taxes: [tax({ priceIncludeOverride: 'tax_included' })] }),
        company,
      ),
    ).toEqual({ priceSubtotal: 100, priceTotal: 110, priceTax: 10 });
  });

  test('the document tax mode drives an included vendor tax', () => {
    expect(
      computePurchaseLineAmount(
        baseLine({ priceUnit: 110, documentTaxMode: 'tax_included' }),
        company,
      ),
    ).toEqual({ priceSubtotal: 100, priceTotal: 110, priceTax: 10 });
  });

  test('several taxes add their amounts', () => {
    const amounts = computePurchaseLineAmount(
      baseLine({
        taxes: [tax(), tax({ id: 2, sequence: 2, amount: 5, taxGroup: undefined })],
      }),
      company,
    );
    expect(amounts).toEqual({ priceSubtotal: 100, priceTotal: 115, priceTax: 15 });
  });

  test('a discount lowers the taxed base', () => {
    expect(
      computePurchaseLineAmount(baseLine({ priceUnit: 100, quantity: 2, discount: 25 }), company),
    ).toEqual({ priceSubtotal: 150, priceTotal: 165, priceTax: 15 });
  });
});

describe('computePurchaseLinePriceSubtotalToInvoice (_compute_price_subtotal_to_invoice, :242-244)', () => {
  test('the invoiced share of the subtotal', () => {
    expect(computePurchaseLinePriceSubtotalToInvoice(200, 4, 1)).toBe(50);
  });

  test('a zero quantity gives zero', () => {
    expect(computePurchaseLinePriceSubtotalToInvoice(200, 0, 1)).toBe(0);
  });
});
