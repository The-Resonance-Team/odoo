import { describe, expect, test } from 'bun:test';
import {
  addBaseLinesTaxAmounts,
  type TbaiBaseLineAmounts,
  type TbaiTaxesData,
} from '@odoo/addon-l10n-es-edi-tbai';

function tax(l10nEsType: string, taxAmount: number): TbaiTaxesData {
  return { tax: { l10nEsType }, taxAmount };
}

function line(overrides: Partial<TbaiBaseLineAmounts> = {}): TbaiBaseLineAmounts {
  return {
    discount: 0,
    priceUnit: 100,
    rate: 1,
    quantity: 1,
    name: 'producta',
    taxDetails: { rawTotalExcluded: 100, rawTotalIncluded: 121, taxesData: [tax('sujeto', 21)] },
    ...overrides,
  };
}

// Expected values transcribed from the TicketBAI samples: xml_post.xml has
// Cantidad 5, ImporteUnitario 1000, Descuento 1000, ImporteTotal 4840;
// xml_post_multicurrency has ImporteUnitario 246, Descuento 1230, ImporteTotal 0.
describe('addBaseLinesTaxAmounts (l10n_es_edi_tbai_document.py:475-503)', () => {
  test('a 20% discounted line', () => {
    const invoiceLine = line({
      discount: 20,
      priceUnit: 1000,
      quantity: 5,
      taxDetails: {
        rawTotalExcluded: 4000,
        rawTotalIncluded: 4840,
        taxesData: [tax('sujeto', 840)],
      },
    });
    addBaseLinesTaxAmounts([invoiceLine]);
    expect(invoiceLine.priceSubtotal).toBe(4000);
    expect(invoiceLine.priceTotal).toBe(4840);
    expect(invoiceLine.grossPriceSubtotal).toBe(5000);
    expect(invoiceLine.discountAmount).toBe(1000);
    expect(invoiceLine.grossPriceUnit).toBe(1000);
    expect(invoiceLine.description).toBe('producta');
  });

  test('a withholding tax is added back to the invoice total', () => {
    const invoiceLine = line({
      discount: 0,
      priceUnit: 4000,
      quantity: 1,
      taxDetails: {
        rawTotalExcluded: 4000,
        rawTotalIncluded: 4240,
        taxesData: [tax('sujeto', 840), tax('retencion', -600)],
      },
    });
    addBaseLinesTaxAmounts([invoiceLine]);
    expect(invoiceLine.priceTotal).toBe(4840);
  });

  test('a 100% discount uses the unit price times quantity', () => {
    const invoiceLine = line({
      discount: 100,
      priceUnit: 123,
      rate: 0.5,
      quantity: 5,
      taxDetails: { rawTotalExcluded: 0, rawTotalIncluded: 0, taxesData: [tax('sujeto', 0)] },
    });
    addBaseLinesTaxAmounts([invoiceLine]);
    expect(invoiceLine.grossPriceSubtotal).toBe(1230);
    expect(invoiceLine.discountAmount).toBe(1230);
    expect(invoiceLine.grossPriceUnit).toBe(246);
  });

  test('a zero rate gives a zero unit price and a zero quantity a zero gross unit', () => {
    const noRate = line({ rate: 0 });
    addBaseLinesTaxAmounts([noRate]);
    // price_unit only feeds the 100%-discount branch; the gross unit still comes from the subtotal.
    expect(noRate.grossPriceUnit).toBe(100);

    const noQuantity = line({ quantity: 0 });
    addBaseLinesTaxAmounts([noQuantity]);
    expect(noQuantity.grossPriceUnit).toBe(0);
  });

  test('the description keeps only letters, digits and spaces, max 250 chars', () => {
    const special = line({ name: 'Prod & spécial-1!' });
    addBaseLinesTaxAmounts([special]);
    expect(special.description).toBe('Prod  spcial1');

    const fallback = line({ name: null, productDisplayName: 'Display Name' });
    addBaseLinesTaxAmounts([fallback]);
    expect(fallback.description).toBe('Display Name');

    const long = line({ name: 'a'.repeat(300) });
    addBaseLinesTaxAmounts([long]);
    expect(long.description).toHaveLength(250);
  });
});
