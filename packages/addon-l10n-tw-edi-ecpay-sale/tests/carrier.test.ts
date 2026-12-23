import { describe, expect, test } from 'bun:test';

import {
  computeSaleOrderCarrierInfo,
  computeSaleOrderIsPrint,
  computeSaleOrderLoveCode,
  type SaleCarrierInfoValues,
} from '@odoo/addon-l10n-tw-edi-ecpay-sale';

describe('computeSaleOrderIsPrint', () => {
  test('a love code clears the print flag', () => {
    expect(computeSaleOrderIsPrint({ loveCode: 'ABC123' })).toBe(false);
  });

  test('a VAT partner with carrier type 1 or 2 clears it', () => {
    expect(computeSaleOrderIsPrint({ partnerVat: '24153791', carrierType: 1 })).toBe(false);
    expect(computeSaleOrderIsPrint({ partnerVat: '24153791', carrierType: 2 })).toBe(false);
  });

  test('keeps Odoo comparison of the selection string with the integers', () => {
    // sale_order.py:61 compares with [1, 2]; "1" in [1, 2] is false in Python.
    expect(computeSaleOrderIsPrint({ partnerVat: '24153791', carrierType: '1' })).toBeUndefined();
    expect(computeSaleOrderIsPrint({ partnerVat: '24153791', carrierType: '2' })).toBeUndefined();
  });

  test('other carrier types, no VAT or no input leave the stored value', () => {
    expect(computeSaleOrderIsPrint({ partnerVat: '24153791', carrierType: 3 })).toBeUndefined();
    expect(computeSaleOrderIsPrint({ carrierType: 1 })).toBeUndefined();
    expect(computeSaleOrderIsPrint({})).toBeUndefined();
    expect(computeSaleOrderIsPrint({ loveCode: '' })).toBeUndefined();
  });
});

describe('computeSaleOrderLoveCode', () => {
  test('a print flag, carrier type or partner VAT clears the love code', () => {
    expect(computeSaleOrderLoveCode({ isPrint: true })).toBe(false);
    expect(computeSaleOrderLoveCode({ carrierType: '1' })).toBe(false);
    expect(computeSaleOrderLoveCode({ partnerVat: '24153791' })).toBe(false);
  });

  test('nothing set leaves the stored value', () => {
    expect(computeSaleOrderLoveCode({})).toBeUndefined();
    expect(computeSaleOrderLoveCode({ isPrint: false, carrierType: false })).toBeUndefined();
  });
});

describe('computeSaleOrderCarrierInfo', () => {
  test('a print flag or love code clears the type and both numbers', () => {
    const cleared: SaleCarrierInfoValues = {
      carrierType: false,
      carrierNumber: false,
      carrierNumber2: false,
    };
    expect(computeSaleOrderCarrierInfo({ isPrint: true })).toEqual(cleared);
    expect(computeSaleOrderCarrierInfo({ loveCode: 'ABC123' })).toEqual(cleared);
  });

  test('nothing set leaves the stored values', () => {
    expect(computeSaleOrderCarrierInfo({})).toBeUndefined();
    expect(computeSaleOrderCarrierInfo({ isPrint: false, loveCode: false })).toBeUndefined();
  });
});
