import { describe, expect, test } from 'bun:test';
import {
  getVendorBillTaxValues,
  type TbaiVendorLine,
  type TbaiVendorTax,
} from '@odoo/addon-l10n-es-edi-tbai';

function tax(id: number, overrides: Partial<TbaiVendorTax> = {}): TbaiVendorTax {
  return { id, l10nEsType: 'sujeto', amount: 21, ...overrides };
}

function line(overrides: Partial<TbaiVendorLine> = {}): TbaiVendorLine {
  return {
    balance: 0,
    displayType: 'product',
    taxIds: [],
    taxLineId: null,
    taxRepartitionFactorPercent: null,
    ...overrides,
  };
}

// Expected values transcribed from xml_post_in.xml: BaseImponible 4000.00,
// TipoImpositivo 21.0, CuotaIVASoportada 840.00, ImporteTotalFactura 4840.00.
describe('getVendorBillTaxValues (account_move.py:338-365)', () => {
  test('groups the base and tax amounts of a vendor bill', () => {
    const result = getVendorBillTaxValues([
      line({ balance: 4000, taxIds: [tax(1)] }),
      line({
        balance: 840,
        displayType: 'tax',
        taxLineId: tax(1),
        taxRepartitionFactorPercent: 100,
      }),
    ]);
    expect(result.ivaValues).toEqual([{ base: 4000, code: 'C', tax: 840, rec: tax(1) }]);
    expect(result.amountTotal).toBe(4840);
  });

  test('a withholding line is left out of the total and the IVA values', () => {
    const result = getVendorBillTaxValues([
      line({ balance: 4000, taxIds: [tax(1)] }),
      line({
        balance: -600,
        displayType: 'tax',
        taxLineId: tax(2, { l10nEsType: 'retencion' }),
        taxRepartitionFactorPercent: 100,
      }),
    ]);
    expect(result.amountTotal).toBe(4000);
    expect(result.ivaValues).toEqual([{ base: 4000, code: 'C', tax: 0, rec: tax(1) }]);
  });

  test('a surcharge is not grouped', () => {
    const result = getVendorBillTaxValues([
      line({ balance: 4000, taxIds: [tax(1), tax(3, { l10nEsType: 'recargo' })] }),
      line({
        balance: 63,
        displayType: 'tax',
        taxLineId: tax(3, { l10nEsType: 'recargo' }),
        taxRepartitionFactorPercent: 100,
      }),
    ]);
    expect(result.ivaValues).toEqual([{ base: 4000, code: 'C', tax: 0, rec: tax(1) }]);
    expect(result.amountTotal).toBe(4063);
  });

  test('ignored lines are skipped entirely', () => {
    const result = getVendorBillTaxValues([
      line({ balance: 100, taxIds: [tax(1, { l10nEsType: 'ignore' })] }),
      line({
        balance: 50,
        displayType: 'tax',
        taxLineId: tax(2, { l10nEsType: 'ignore' }),
        taxRepartitionFactorPercent: 100,
      }),
      line({ balance: 10, taxIds: [tax(4)] }),
    ]);
    expect(result.amountTotal).toBe(10);
    expect(result.ivaValues).toEqual([{ base: 10, code: 'C', tax: 0, rec: tax(4) }]);
  });

  test('the IVA code: C, I for investment goods, G for services (G wins)', () => {
    expect(
      getVendorBillTaxValues([
        line({ balance: 1, taxIds: [tax(1, { l10nEsBienInversion: true })] }),
      ]).ivaValues[0]!.code,
    ).toBe('I');
    expect(
      getVendorBillTaxValues([line({ balance: 1, taxIds: [tax(1, { taxScope: 'service' })] })])
        .ivaValues[0]!.code,
    ).toBe('G');
    expect(
      getVendorBillTaxValues([
        line({ balance: 1, taxIds: [tax(1, { l10nEsBienInversion: true, taxScope: 'service' })] }),
      ]).ivaValues[0]!.code,
    ).toBe('G');
  });

  test('a -100 repartition factor keeps the base but not the tax', () => {
    const result = getVendorBillTaxValues([
      line({ balance: 4000, taxIds: [tax(1)] }),
      line({
        balance: 840,
        displayType: 'tax',
        taxLineId: tax(1),
        taxRepartitionFactorPercent: -100,
      }),
    ]);
    expect(result.ivaValues).toEqual([{ base: 4000, code: 'C', tax: 0, rec: tax(1) }]);
  });

  test('several lines of the same tax accumulate', () => {
    const result = getVendorBillTaxValues([
      line({ balance: 100, taxIds: [tax(1)] }),
      line({ balance: 50, taxIds: [tax(1)] }),
    ]);
    expect(result.ivaValues).toEqual([{ base: 150, code: 'C', tax: 0, rec: tax(1) }]);
  });

  test('other display types are ignored', () => {
    const result = getVendorBillTaxValues([
      line({ balance: 100, displayType: 'payment_term' }),
      line({ balance: 10, taxIds: [tax(1)] }),
    ]);
    expect(result.amountTotal).toBe(10);
  });
});
