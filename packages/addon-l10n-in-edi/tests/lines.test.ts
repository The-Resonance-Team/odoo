import { describe, expect, test } from 'bun:test';

import {
  checkInvalidHsnCode,
  checkLineValidation,
  getLineDetails,
  isGlobalDiscount,
  type EdiValidationLine,
} from '@odoo/addon-l10n-in-edi';

import { makeLine, makeLineTaxDetails, makeTaxEntry } from './fixtures';

// Ported from odoo-old/addons/l10n_in_edi/models/account_move.py:496-562,
// models/account_move_line.py:8-58 and
// odoo-old/addons/l10n_in/models/account_move_line.py:60-71
// (Odoo 20 @ 67611077d3ee).

describe('getLineDetails', () => {
  test('converts the signed balance into the tax-excluded unit price', () => {
    const item = getLineDetails({
      index: 1,
      line: makeLine({
        quantity: 2,
        discount: 10,
        balance: -1800,
        hsnCode: '99ABC1234',
        uomCode: 'UNT-Unit',
        label: 'My\nProduct',
      }),
      lineTaxDetails: makeLineTaxDetails(
        [makeTaxEntry('cgst', 162, { taxRate: 9 }), makeTaxEntry('sgst', 162, { taxRate: 9 })],
        324,
      ),
      isPriceAdjustment: false,
      isInbound: true,
    });
    expect(item).toEqual({
      SlNo: '1',
      IsServc: 'Y',
      HsnCd: '991234',
      Qty: 2.0,
      Unit: 'UNT',
      UnitPrice: 1000.0,
      TotAmt: 2000.0,
      Discount: 200.0,
      AssAmt: 1800.0,
      GstRt: 18.0,
      IgstAmt: 0.0,
      CgstAmt: 162.0,
      SgstAmt: 162.0,
      CesRt: 0.0,
      CesAmt: 0.0,
      CesNonAdvlAmt: 0.0,
      StateCesRt: 0.0,
      StateCesAmt: 0.0,
      StateCesNonAdvlAmt: 0.0,
      OthChrg: 0.0,
      TotItemVal: 2124.0,
      PrdDesc: 'My Product',
    });
  });

  test('a full discount uses the converted company-currency price', () => {
    const item = getLineDetails({
      index: 2,
      line: makeLine({
        discount: 100,
        balance: 0,
        priceUnit: 1000,
        priceUnitInCompanyCurrency: 1234.5678,
        uomCode: null,
      }),
      lineTaxDetails: makeLineTaxDetails([], 0),
      isPriceAdjustment: false,
      isInbound: true,
    });
    expect(item.UnitPrice).toBe(1234.568);
    expect(item.TotAmt).toBe(1234.57);
    expect(item.Discount).toBe(1234.57);
    expect(item.Unit).toBe('OTH');
    expect(item.PrdDesc).toBe('Product');
  });

  test('a zero quantity also uses the converted price', () => {
    const item = getLineDetails({
      index: 1,
      line: makeLine({ quantity: 0, balance: 0, priceUnitInCompanyCurrency: 500 }),
      lineTaxDetails: makeLineTaxDetails([], 0),
      isPriceAdjustment: false,
      isInbound: true,
    });
    expect(item.Qty).toBe(0.0);
    expect(item.UnitPrice).toBe(500.0);
    expect(item.TotAmt).toBe(0.0);
  });

  test('negative unit price and quantity are flipped to positive', () => {
    const item = getLineDetails({
      index: 1,
      line: makeLine({ quantity: -1, balance: -1000, priceUnit: -1000 }),
      lineTaxDetails: makeLineTaxDetails([], 0),
      isPriceAdjustment: false,
      isInbound: true,
    });
    expect(item.Qty).toBe(1.0);
    expect(item.UnitPrice).toBe(1000.0);
  });

  test('price adjustment reports zero quantity and unit price but keeps totals', () => {
    const item = getLineDetails({
      index: 1,
      line: makeLine({ balance: -900, discount: 10 }),
      lineTaxDetails: makeLineTaxDetails([], 0),
      isPriceAdjustment: true,
      isInbound: true,
    });
    expect(item.Qty).toBe(0.0);
    expect(item.UnitPrice).toBe(0.0);
    expect(item.TotAmt).toBe(1000.0);
    expect(item.AssAmt).toBe(900.0);
  });

  test('the description is truncated to 300 code points', () => {
    const item = getLineDetails({
      index: 1,
      line: makeLine({ label: '😀'.repeat(310) }),
      lineTaxDetails: makeLineTaxDetails([], 0),
      isPriceAdjustment: false,
      isInbound: false,
    });
    expect(Array.from(item.PrdDesc!)).toHaveLength(300);
  });
});

describe('isGlobalDiscount', () => {
  test('untaxed negative subtotal only', () => {
    expect(isGlobalDiscount({ taxIds: [], priceSubtotal: -100 })).toBe(true);
    expect(isGlobalDiscount({ taxIds: [1], priceSubtotal: -100 })).toBe(false);
    expect(isGlobalDiscount({ taxIds: [], priceSubtotal: 100 })).toBe(false);
  });
});

describe('checkInvalidHsnCode', () => {
  test('missing, invalid and valid HSN codes', () => {
    expect(checkInvalidHsnCode({ hsnCode: null, name: 'Line 1', productName: 'P' })).toBe(
      'HSN code is not set in product line Line 1',
    );
    expect(checkInvalidHsnCode({ hsnCode: '12AB', name: 'Line 1', productName: 'P' })).toBe(
      'Invalid HSN Code (12) in product line P',
    );
    expect(checkInvalidHsnCode({ hsnCode: '123456', name: 'Line 1', productName: 'P' })).toBeNull();
    expect(
      checkInvalidHsnCode({ hsnCode: '123', name: 'Line 1', productName: 'P' }),
    ).not.toBeNull();
  });

  test('the line name is the fallback product description', () => {
    expect(checkInvalidHsnCode({ hsnCode: '123', name: 'Line 1', productName: null })).toBe(
      'Invalid HSN Code (123) in product line Line 1',
    );
  });
});

function validationLine(overrides: Partial<EdiValidationLine> = {}): EdiValidationLine {
  return {
    displayType: 'product',
    taxIds: [1],
    taxTypes: ['gst'],
    discount: 0,
    hsnCode: '111111',
    name: 'Line',
    productName: 'Product',
    priceSubtotal: 1000,
    ...overrides,
  };
}

describe('checkLineValidation', () => {
  test('groups every invalid line by error code in Odoo message order', () => {
    const alerts = checkLineValidation([
      validationLine({ hsnCode: null, discount: -5, taxTypes: [] }),
      validationLine({ hsnCode: '12' }),
      validationLine(),
    ]);
    expect(alerts.map((alert) => alert.code)).toEqual([
      'invalid_hsn',
      'restrict_negative_discount_line',
      'tax_validation',
    ]);
    expect(alerts[0]).toEqual({
      code: 'invalid_hsn',
      level: 'danger',
      message:
        'Missing or invalid HSN/SAC code: Ensure that invoice lines contain 4, 6 or 8 digits',
      lineIndexes: [0, 1],
    });
    expect(alerts[1].level).toBe('warning');
    expect(alerts[1].lineIndexes).toEqual([0]);
    expect(alerts[2].lineIndexes).toEqual([0]);
  });

  test('global discount lines and non-product lines are skipped', () => {
    const alerts = checkLineValidation([
      validationLine({ taxIds: [], priceSubtotal: -100, hsnCode: null, taxTypes: [] }),
      validationLine({ displayType: 'tax', hsnCode: null, taxTypes: [] }),
    ]);
    expect(alerts).toEqual([]);
  });

  test('nil rated, exempt, non-GST and GST taxes all satisfy the tax check', () => {
    for (const taxType of ['nil_rated', 'exempt', 'non_gst']) {
      expect(checkLineValidation([validationLine({ taxTypes: [taxType] })])).toEqual([]);
    }
  });
});
