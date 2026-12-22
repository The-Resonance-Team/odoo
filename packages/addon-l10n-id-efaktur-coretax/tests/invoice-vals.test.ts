import { describe, expect, test } from 'bun:test';

import {
  IDR_ROUNDING,
  TAX_GROUP,
  buildInvoiceLineVals,
  buildInvoiceVals,
  markNegativeLinesAsGlobalDiscount,
  prepareEfakturVals,
  remainingNegativeBaseLines,
} from '@odoo/addon-l10n-id-efaktur-coretax';

import { sampleHeader, sampleLine } from './fixtures';

describe('negative-line dispatch pre-step', () => {
  interface TestLine {
    readonly id: number;
    readonly taxIds: readonly string[];
    readonly displayType: string;
    readonly specialType: string | null;
    readonly isNegative: boolean;
  }
  const lines: TestLine[] = [
    { id: 1, taxIds: ['t1'], displayType: 'product', specialType: null, isNegative: true },
    { id: 2, taxIds: ['t1'], displayType: 'product', specialType: null, isNegative: false },
    { id: 3, taxIds: [], displayType: 'product', specialType: null, isNegative: true },
    { id: 4, taxIds: ['t2'], displayType: 'discount', specialType: null, isNegative: true },
    {
      id: 5,
      taxIds: ['t1'],
      displayType: 'product',
      specialType: 'global_discount',
      isNegative: true,
    },
  ];

  test('product lines with taxes are kept and negative ones become global discounts', () => {
    const result = markNegativeLinesAsGlobalDiscount(lines);
    expect(result.map((line) => line.id)).toEqual([1, 2, 5]);
    expect(result[0].specialType).toBe('global_discount');
    expect(result[1].specialType).toBeNull();
    // An existing special type is preserved.
    expect(result[2].specialType).toBe('global_discount');
    // The input is not mutated.
    expect(lines[0].specialType).toBeNull();
  });

  test('remaining negative base lines compare at the company currency rounding', () => {
    const baseLines = [
      { id: 1, totalExcluded: -0.01 },
      { id: 2, totalExcluded: 0 },
      { id: 3, totalExcluded: 0.01 },
      { id: 4, totalExcluded: -10 },
    ];
    expect(remainingNegativeBaseLines(baseLines, 0.01).map((line) => line.id)).toEqual([1, 4]);
    // -0.4 rounds to 0 at a rounding of 1, so only -10 remains.
    expect(remainingNegativeBaseLines(baseLines, 1).map((line) => line.id)).toEqual([4]);
  });

  test('IDR rounding is 0.01', () => {
    expect(IDR_ROUNDING).toBe(0.01);
  });
});

describe('invoice header values', () => {
  test('the Odoo sample.xml header', () => {
    expect(buildInvoiceVals(sampleHeader)).toEqual({
      TIN: '1234567890123456',
      TaxInvoiceDate: '2019-05-01',
      TaxInvoiceOpt: 'Normal',
      TrxCode: '04',
      AddInfo: '',
      CustomDoc: '',
      CustomDocMonthYear: '',
      RefDesc: 'INV/2019/00001',
      FacilityStamp: '',
      SellerIDTKU: '1234567890123456000000',
      BuyerDocument: 'TIN',
      BuyerTin: '1234567890123457',
      BuyerCountry: 'IDN',
      BuyerDocumentNumber: '',
      BuyerName: 'partner_a',
      BuyerAdress: 'Indonesia',
      BuyerEmail: '',
      BuyerIDTKU: '1234567890123457000000',
    });
  });

  test('a passport buyer has no buyer TIN and joins vat with the TKU branch', () => {
    // Vector from test_efaktur_xml_partner_edit.
    const vals = buildInvoiceVals({
      ...sampleHeader,
      buyerDocumentType: 'Passport',
      buyerVat: '1234567890999999',
      buyerTku: '222222',
      buyerDocumentNumber: 'A123456',
    });
    expect(vals.BuyerTin).toBe('0000000000000000');
    expect(vals.BuyerDocument).toBe('Passport');
    expect(vals.BuyerDocumentNumber).toBe('A123456');
    expect(vals.BuyerIDTKU).toBe('1234567890999999222222');
  });

  test('NIK and Other map to National ID and Other ID', () => {
    expect(buildInvoiceVals({ ...sampleHeader, buyerDocumentType: 'NIK' }).BuyerDocument).toBe(
      'National ID',
    );
    expect(buildInvoiceVals({ ...sampleHeader, buyerDocumentType: 'Other' }).BuyerDocument).toBe(
      'Other ID',
    );
  });

  test('code 07 fills AddInfo, FacilityStamp, custom document and month-year', () => {
    // Vector from test_efaktur_xml_trx_07.
    const vals = buildInvoiceVals({
      ...sampleHeader,
      trxCode: '07',
      addInfo07: 'TD.00505',
      facilityInfo07: 'TD.01105',
      addInfo08: 'TD.00509',
      facilityInfo08: 'TD.01109',
      customDoc: 'custom doc',
      customDocMonthYear: '2019-05-01',
    });
    expect(vals.AddInfo).toBe('TD.00505');
    expect(vals.FacilityStamp).toBe('TD.01105');
    expect(vals.CustomDoc).toBe('custom doc');
    expect(vals.CustomDocMonthYear).toBe('052019');
  });

  test('code 08 uses the 08 add-info pair', () => {
    const vals = buildInvoiceVals({
      ...sampleHeader,
      trxCode: '08',
      addInfo07: 'TD.00505',
      facilityInfo07: 'TD.01105',
      addInfo08: 'TD.00509',
      facilityInfo08: 'TD.01109',
    });
    expect(vals.AddInfo).toBe('TD.00509');
    expect(vals.FacilityStamp).toBe('TD.01109');
  });

  test('an unknown or missing country leaves BuyerCountry null', () => {
    expect(buildInvoiceVals({ ...sampleHeader, buyerCountryCode: 'ZZ' }).BuyerCountry).toBeNull();
    expect(buildInvoiceVals({ ...sampleHeader, buyerCountryCode: null }).BuyerCountry).toBeNull();
  });
});

describe('invoice line values', () => {
  test('the Odoo sample.xml good/service line', () => {
    expect(buildInvoiceLineVals(sampleLine)).toEqual({
      Opt: 'A',
      Code: '000000',
      Name: 'product_a',
      Unit: 'UM.0018',
      Price: '100000.00',
      Qty: '1.0',
      TotalDiscount: '0.00',
      TaxBase: '100000.00',
      OtherTaxBase: '91666.67',
      VATRate: '12',
      VAT: '11000.00',
      STLGRate: '0.0',
      STLG: '0.00',
    });
  });

  test('luxury goods keep the full tax base and pay 12%', () => {
    // Vector from test_efaktur_xml_other_tax_base_per_tax_group.
    const vals = buildInvoiceLineVals({
      ...sampleLine,
      taxes: [{ amount: 12, taxGroupId: TAX_GROUP.luxuryGoods }],
    });
    expect(vals.TaxBase).toBe('100000.00');
    expect(vals.OtherTaxBase).toBe('100000.00');
    expect(vals.VAT).toBe('12000.00');
  });

  test('zero-rated PPN still counts as PPN for the rate and base', () => {
    const vals = buildInvoiceLineVals({
      ...sampleLine,
      taxes: [{ amount: 0, taxGroupId: TAX_GROUP.zeroRated }],
    });
    expect(vals.OtherTaxBase).toBe('100000.00');
    expect(vals.VATRate).toBe('12');
    expect(vals.VAT).toBe('12000.00');
  });

  test('a tax outside the PPN groups leaves the VAT fields at zero', () => {
    // Vector from test_efaktur_with_new_tax_group_in_different_line.
    const vals = buildInvoiceLineVals({
      ...sampleLine,
      taxes: [{ amount: -5, taxGroupId: 'pph_tax_group' }],
    });
    expect(vals.OtherTaxBase).toBe('0.00');
    expect(vals.VATRate).toBe('0.0');
    expect(vals.VAT).toBe('0.00');
    expect(vals.STLGRate).toBe('0.0');
    expect(vals.STLG).toBe('0.00');
  });

  test('STLG is computed on the other tax base', () => {
    const vals = buildInvoiceLineVals({
      ...sampleLine,
      taxes: [{ amount: 20, taxGroupId: TAX_GROUP.stlg }],
    });
    expect(vals.VATRate).toBe('12');
    expect(vals.VAT).toBe('12000.00');
    expect(vals.STLGRate).toBe('20.0');
    expect(vals.STLG).toBe('20000.00');
  });

  test('tax-included price with a discount', () => {
    // Vector from test_efaktur_tax_include_with_discount.
    const vals = buildInvoiceLineVals({
      ...sampleLine,
      taxes: [{ amount: 11, taxGroupId: TAX_GROUP.default }],
      taxDetails: { rawGrossPriceUnit: 100000, discountAmount: 10000, totalExcluded: 90000 },
    });
    expect(vals.Price).toBe('100000.00');
    expect(vals.TotalDiscount).toBe('10000.00');
    expect(vals.TaxBase).toBe('90000.00');
    expect(vals.OtherTaxBase).toBe('90000.00');
    expect(vals.VAT).toBe('10800.00');
  });

  test('services are Opt B, newlines are flattened and missing codes fall back', () => {
    const vals = buildInvoiceLineVals({
      ...sampleLine,
      productType: 'service',
      productCode: null,
      uomCode: null,
      label: 'line1\nline2',
    });
    expect(vals.Opt).toBe('B');
    expect(vals.Name).toBe('line1 line2');
    expect(vals.Code).toBe('000000');
    expect(vals.Unit).toBe('UM.0018');
  });

  test('quantities render like Python floats', () => {
    expect(buildInvoiceLineVals({ ...sampleLine, quantity: 3 }).Qty).toBe('3.0');
    expect(buildInvoiceLineVals({ ...sampleLine, quantity: 1.5 }).Qty).toBe('1.5');
    expect(buildInvoiceLineVals({ ...sampleLine, quantity: 0 }).Qty).toBe('0.0');
  });
});

describe('prepareEfakturVals', () => {
  test('keeps posted moves and appends one line per base line', () => {
    const prepared = prepareEfakturVals([
      { state: 'posted', header: sampleHeader, lines: [sampleLine] },
      { state: 'draft', header: { ...sampleHeader, name: 'DRAFT' }, lines: [sampleLine] },
    ]);
    expect(prepared).toHaveLength(1);
    expect(prepared[0].RefDesc).toBe('INV/2019/00001');
    expect(prepared[0].lines).toHaveLength(1);
    expect(prepared[0].lines[0].TaxBase).toBe('100000.00');
  });
});
