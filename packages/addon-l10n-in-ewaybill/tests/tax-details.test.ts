import { describe, expect, test } from 'bun:test';

import {
  getEwaybillLineDetails,
  getTaxDetailsByLineCode,
  prepareEwaybillTaxDetailsJsonPayload,
  type EwaybillTaxDetails,
} from '@odoo/addon-l10n-in-ewaybill';

import { makeLine, makeTaxDetail, makeTaxDetails } from './fixtures';

describe('getTaxDetailsByLineCode', () => {
  test('keeps the first rate and sums amounts per line code', () => {
    const details = getTaxDetailsByLineCode(
      makeTaxDetails([
        makeTaxDetail({ rate: 2.5, lineCode: 'cgst', taxAmount: 22.5, taxAmountCurrency: 22.5 }),
        makeTaxDetail({ rate: 6, lineCode: 'cgst', taxAmount: 54, taxAmountCurrency: 54 }),
      ]),
    );
    expect(details.cgst_rate).toBe(2.5);
    expect(details.cgst_amount).toBe(76.5);
    expect(details.cgst_amount_currency).toBe(76.5);
  });

  test('flags reverse charge', () => {
    const details = getTaxDetailsByLineCode(
      makeTaxDetails([makeTaxDetail({ lineCode: 'igst_rc', taxAmount: -18, reverseCharge: true })]),
    );
    expect(details.is_reverse_charge).toBe(true);
    expect(details.igst_rc_amount).toBe(-18);
  });
});

describe('getEwaybillLineDetails', () => {
  test('uses the UoM code before the dash and falls back to OTH', () => {
    expect(getEwaybillLineDetails(makeLine({ uomCode: 'DOZ' }), {}, false).qtyUnit).toBe('DOZ');
    expect(getEwaybillLineDetails(makeLine({ uomCode: 'UNT-X' }), {}, false).qtyUnit).toBe('UNT');
    expect(getEwaybillLineDetails(makeLine({ uomCode: null }), {}, false).qtyUnit).toBe('OTH');
  });

  test('leaves the taxable amount signed by the inbound direction', () => {
    expect(getEwaybillLineDetails(makeLine({ balance: 900 }), {}, true).taxableAmount).toBe(-900);
    expect(getEwaybillLineDetails(makeLine({ balance: 900 }), {}, false).taxableAmount).toBe(900);
  });

  test('a line without GST rates gets all three rate keys at zero (Odoo full-discount vector)', () => {
    const details = getEwaybillLineDetails(
      makeLine({ balance: 0, taxIds: [] }),
      makeTaxDetails([
        makeTaxDetail({ rate: 0, lineCode: 'cgst' }),
        makeTaxDetail({ rate: 0, lineCode: 'sgst' }),
      ]),
      false,
    );
    expect(details).toEqual({
      productName: 'product_a',
      hsnCode: '111111',
      productDesc: 'product_a',
      quantity: 1,
      qtyUnit: 'UNT',
      taxableAmount: 0,
      cgstRate: 0,
      sgstRate: 0,
      igstRate: 0,
    });
  });

  test('extracts HSN digits, truncates at 100 code points and adds the cess rate', () => {
    const longName = 'x'.repeat(150);
    const details = getEwaybillLineDetails(
      makeLine({ productName: longName, name: longName, hsnCode: 'HSN-333333' }),
      makeTaxDetails([makeTaxDetail({ rate: 5, lineCode: 'cess' })]),
      false,
    );
    expect(details.hsnCode).toBe('333333');
    expect((details.productName as string).length).toBe(100);
    expect((details.productDesc as string).length).toBe(100);
    expect(details.cessRate).toBe(5);
  });
});

describe('prepareEwaybillTaxDetailsJsonPayload', () => {
  test('Odoo global discount vector: the discount line lands in otherValue and totInvValue', () => {
    const productLine = makeLine({ balance: 1000 });
    const discountLine = makeLine({
      productId: null,
      productName: null,
      name: 'Global Discount Line',
      hsnCode: null,
      taxIds: [],
      balance: -100,
    });
    const taxDetails: EwaybillTaxDetails = {
      baseAmount: 1000,
      taxAmount: 50,
      taxDetails: makeTaxDetails([
        makeTaxDetail({ rate: 2.5, lineCode: 'cgst', taxAmount: 25 }),
        makeTaxDetail({ rate: 2.5, lineCode: 'sgst', taxAmount: 25 }),
      ]),
      taxDetailsPerRecord: new Map([
        [
          productLine,
          makeTaxDetails([
            makeTaxDetail({ rate: 2.5, lineCode: 'cgst', taxAmount: 25 }),
            makeTaxDetail({ rate: 2.5, lineCode: 'sgst', taxAmount: 25 }),
          ]),
        ],
        [discountLine, {}],
      ]),
    };
    const payload = prepareEwaybillTaxDetailsJsonPayload({
      taxDetails,
      roundingBalances: [],
      isInbound: false,
      gstTreatment: 'regular',
      shipToCountryCode: 'IN',
    });
    expect(payload).toEqual({
      itemList: [
        {
          productName: 'product_a',
          hsnCode: '111111',
          productDesc: 'product_a',
          quantity: 1,
          qtyUnit: 'UNT',
          taxableAmount: 1000,
          cgstRate: 2.5,
          sgstRate: 2.5,
        },
      ],
      totalValue: 1000,
      cgstValue: 25,
      sgstValue: 25,
      igstValue: 0,
      cessValue: 0,
      cessNonAdvolValue: 0,
      otherValue: -100,
      totInvValue: 950,
    });
  });

  test('overseas ship-to adds negative reverse-charge amounts back to the invoice value', () => {
    const payload = prepareEwaybillTaxDetailsJsonPayload({
      taxDetails: {
        baseAmount: 1000,
        taxAmount: 0,
        taxDetails: makeTaxDetails([
          makeTaxDetail({ lineCode: 'igst_rc', taxAmount: -180, reverseCharge: true }),
        ]),
        taxDetailsPerRecord: new Map(),
      },
      roundingBalances: [],
      isInbound: false,
      gstTreatment: 'overseas',
      shipToCountryCode: 'US',
    });
    expect(payload.totInvValue).toBe(1180);
  });

  test('rounding lines are added with the move sign', () => {
    const payload = prepareEwaybillTaxDetailsJsonPayload({
      taxDetails: {
        baseAmount: 1000,
        taxAmount: 180,
        taxDetails: {},
        taxDetailsPerRecord: new Map(),
      },
      roundingBalances: [-0.4],
      isInbound: false,
      gstTreatment: 'regular',
      shipToCountryCode: 'IN',
    });
    expect(payload.totInvValue).toBe(1179.6);
    expect(payload.otherValue).toBe(-0.4);
  });
});
