import { describe, expect, test } from 'bun:test';

import {
  buildPkInvoiceLine,
  buildPkInvoiceLines,
  formatPkHsCode,
  type PkCurrency,
  type PkInvoiceLineInput,
  type PkTaxValues,
} from '@odoo/addon-l10n-pk-edi';

// Vectors from odoo-old/addons/l10n_pk_edi/tests/test_l10n_pk_edi_payload.py
// and the FBR sandbox fixtures in data/l10n_pk_edi_data.py (Odoo 20 @ 67611077d3ee).
const PKR: PkCurrency = { decimalPlaces: 2, rounding: 0.01 };

function taxValues(overrides: Partial<PkTaxValues> = {}): PkTaxValues {
  return {
    salesTaxRates: [18],
    salesTaxTotal: 18,
    furtherTaxTotal: 0,
    withholdingTaxTotal: 0,
    ...overrides,
  };
}

type TestLine = PkInvoiceLineInput & { readonly displayType?: string | false | null };

function line(overrides: Partial<TestLine> = {}): TestLine {
  return {
    name: 'Ceiling Fan',
    productDisplayName: 'Ceiling Fan',
    hsCode: '01012100',
    quantity: 1,
    priceUnit: 100,
    priceSubtotal: 100,
    priceTotal: 118,
    discount: 0,
    productListPrice: 100,
    uomCode: '69',
    saleType: '75',
    sroScheduleName: false,
    sroItemSerialNo: false,
    taxValues: taxValues(),
    ...overrides,
  };
}

describe('formatPkHsCode (account_move.py:286-289)', () => {
  test('inserts the dot after four digits', () => {
    expect(formatPkHsCode('01012100')).toBe('0101.2100');
    expect(formatPkHsCode('0101.2100')).toBe('0101.2100');
    expect(formatPkHsCode(' 0101 21 00 ')).toBe('0101.2100');
    expect(formatPkHsCode('721410')).toBe('7214.10');
  });

  test('an empty code stays empty', () => {
    expect(formatPkHsCode(false)).toBe('');
    expect(formatPkHsCode(null)).toBe('');
    expect(formatPkHsCode('')).toBe('');
  });
});

describe('buildPkInvoiceLine (account_move.py:212-276)', () => {
  test('standard-rated line, FBR scenario SN001', () => {
    expect(buildPkInvoiceLine(line(), PKR)).toEqual({
      hsCode: '0101.2100',
      productDescription: 'Ceiling Fan',
      rate: '18%',
      uoM: 'Numbers, pieces, units',
      quantity: 1,
      totalValues: 118,
      valueSalesExcludingST: 100,
      fixedNotifiedValueOrRetailPrice: '',
      salesTaxApplicable: 18,
      salesTaxWithheldAtSource: 0,
      extraTax: '',
      furtherTax: 0,
      sroScheduleNo: false,
      fedPayable: 0,
      discount: 0,
      saleType: 'Goods at standard rate (default)',
      sroItemSerialNo: false,
    });
  });

  test('further tax is its own key, FBR scenario SN002', () => {
    const payload = buildPkInvoiceLine(
      line({ priceTotal: 122, taxValues: taxValues({ furtherTaxTotal: 4 }) }),
      PKR,
    );
    expect(payload.furtherTax).toBe(4);
    expect(payload.salesTaxApplicable).toBe(18);
    expect(payload.totalValues).toBe(122);
  });

  test('3rd Schedule goods measure the rate on the retail price net of tax, SN027', () => {
    const payload = buildPkInvoiceLine(line({ saleType: '23', productListPrice: 118 }), PKR);
    expect(payload.rate).toBe('18%');
    expect(payload.fixedNotifiedValueOrRetailPrice).toBe(100);
    expect(payload.salesTaxApplicable).toBe(18);
    expect(payload.saleType).toBe('3rd Schedule Goods');
  });

  test('a discounted 3rd Schedule sale still reports the retail price, SN008', () => {
    const payload = buildPkInvoiceLine(
      line({
        saleType: '23',
        productListPrice: 118,
        priceUnit: 90,
        priceSubtotal: 72,
        priceTotal: 90,
      }),
      PKR,
    );
    expect(payload.rate).toBe('18%');
    expect(payload.fixedNotifiedValueOrRetailPrice).toBe(100);
    expect(payload.valueSalesExcludingST).toBe(72);
    expect(payload.totalValues).toBe(90);
  });

  test('the retail price scales with quantity, not with the gross', () => {
    const payload = buildPkInvoiceLine(
      line({
        saleType: '23',
        productListPrice: 118,
        quantity: 3,
        priceSubtotal: 300,
        priceTotal: 354,
        taxValues: taxValues({ salesTaxTotal: 54 }),
      }),
      PKR,
    );
    expect(payload.fixedNotifiedValueOrRetailPrice).toBe(300);
    expect(payload.salesTaxApplicable).toBe(54);
    expect(payload.rate).toBe('18%');
  });

  test('a fixed-tag sale type overrides the computed rate', () => {
    const payload = buildPkInvoiceLine(
      line({ saleType: '81', taxValues: taxValues({ salesTaxRates: [], salesTaxTotal: 0 }) }),
      PKR,
    );
    expect(payload.rate).toBe('Exempt');
    expect(payload.saleType).toBe('Exempt goods');
  });

  test('every sales tax rate is listed and joined with a comma', () => {
    const payload = buildPkInvoiceLine(
      line({ taxValues: taxValues({ salesTaxRates: [18, 5], salesTaxTotal: 23 }) }),
      PKR,
    );
    expect(payload.rate).toBe('18%,5%');
    expect(payload.salesTaxApplicable).toBe(23);
  });

  test('an integral rate prints without decimals', () => {
    const payload = buildPkInvoiceLine(
      line({ taxValues: taxValues({ salesTaxRates: [5.5], salesTaxTotal: 5.5 }) }),
      PKR,
    );
    expect(payload.rate).toBe('5.5%');
  });

  test('the UoM comes from the line unit, with the Others fallback', () => {
    expect(buildPkInvoiceLine(line({ uomCode: '57' }), PKR).uoM).toBe('Dozen');
    expect(buildPkInvoiceLine(line({ uomCode: false }), PKR).uoM).toBe('Others');
    expect(buildPkInvoiceLine(line({ uomCode: 'nope' }), PKR).uoM).toBe('Others');
  });

  test('withheld tax is reported as an absolute amount', () => {
    const payload = buildPkInvoiceLine(
      line({ taxValues: taxValues({ withholdingTaxTotal: -10 }) }),
      PKR,
    );
    expect(payload.salesTaxWithheldAtSource).toBe(10);
  });

  test('fields are rounded at the currency decimals, quantity at four', () => {
    const payload = buildPkInvoiceLine(
      line({
        quantity: 1.23456,
        priceSubtotal: 10.005,
        priceTotal: 11.806,
        priceUnit: 100,
        discount: 10,
        taxValues: taxValues({ salesTaxTotal: 1.801 }),
      }),
      PKR,
    );
    expect(payload.quantity).toBe(1.2346);
    expect(payload.valueSalesExcludingST).toBe(10.01);
    expect(payload.totalValues).toBe(11.81);
    expect(payload.discount).toBe(12.35);
    expect(payload.salesTaxApplicable).toBe(1.8);
  });

  test('the description replaces newlines and is cut at 200 code points', () => {
    const payload = buildPkInvoiceLine(line({ name: 'A\nB', productDisplayName: 'ignored' }), PKR);
    expect(payload.productDescription).toBe('A B');

    const long = buildPkInvoiceLine(line({ name: 'x'.repeat(250) }), PKR);
    expect(long.productDescription).toHaveLength(200);

    // A non-BMP character counts once, like Python slicing.
    const emoji = buildPkInvoiceLine(line({ name: '😀'.repeat(250) }), PKR);
    expect(Array.from(emoji.productDescription)).toHaveLength(200);
  });

  test('the line name wins over the product display name', () => {
    expect(
      buildPkInvoiceLine(line({ name: false, productDisplayName: 'Product' }), PKR)
        .productDescription,
    ).toBe('Product');
  });

  test('the SRO schedule and item names are carried, false when unset', () => {
    const payload = buildPkInvoiceLine(
      line({ sroScheduleName: 'EIGHTH SCHEDULE Table 1', sroItemSerialNo: '2' }),
      PKR,
    );
    expect(payload.sroScheduleNo).toBe('EIGHTH SCHEDULE Table 1');
    expect(payload.sroItemSerialNo).toBe('2');
  });
});

describe('buildPkInvoiceLines (account_move.py:225-226)', () => {
  test('notes, sections and rounding lines are skipped', () => {
    const lines = [
      line({ displayType: 'product' }),
      line({ displayType: 'line_section' }),
      line({ displayType: 'line_note' }),
      line({ displayType: 'rounding' }),
      line({ displayType: false }),
    ];
    expect(buildPkInvoiceLines(lines, PKR)).toHaveLength(2);
  });
});
