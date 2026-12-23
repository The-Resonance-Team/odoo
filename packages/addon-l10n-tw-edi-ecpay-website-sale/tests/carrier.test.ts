import { describe, expect, test } from 'bun:test';

import {
  isLoveCodeValid,
  isMobileBarcodeValid,
  isTaxIdValid,
  loveCodeCheckPayload,
  mobileBarcodeCheckPayload,
  taxIdCheckPayload,
} from '@odoo/addon-l10n-tw-edi-ecpay-website-sale';

describe('ECPay carrier request payloads', () => {
  test('mobile barcode uses MerchantID and BarCode', () => {
    expect(mobileBarcodeCheckPayload('1234', '/1234567')).toEqual({
      MerchantID: '1234',
      BarCode: '/1234567',
    });
  });

  test('tax id uses MerchantID and UnifiedBusinessNo', () => {
    expect(taxIdCheckPayload('1234', '24153791')).toEqual({
      MerchantID: '1234',
      UnifiedBusinessNo: '24153791',
    });
  });

  test('love code uses MerchantID and LoveCode', () => {
    expect(loveCodeCheckPayload('1234', '123')).toEqual({
      MerchantID: '1234',
      LoveCode: '123',
    });
  });
});

describe('ECPay carrier response decisions', () => {
  test('mobile barcode needs RtnCode 1 and IsExist "Y"', () => {
    expect(isMobileBarcodeValid({ RtnCode: 1, IsExist: 'Y' })).toBe(true);
    expect(isMobileBarcodeValid({ RtnCode: 0, IsExist: 'Y' })).toBe(false);
    expect(isMobileBarcodeValid({ RtnCode: 1, IsExist: 'N' })).toBe(false);
    // controllers/main.py:24 compares with the number 1; Python "1" == 1 is false.
    expect(isMobileBarcodeValid({ RtnCode: '1', IsExist: 'Y' })).toBe(false);
  });

  test('tax id needs RtnCode 1 and a company name', () => {
    expect(isTaxIdValid({ RtnCode: 1, CompanyName: 'Test Company' })).toBe(true);
    expect(isTaxIdValid({ RtnCode: 1, CompanyName: false })).toBe(false);
    expect(isTaxIdValid({ RtnCode: 0, CompanyName: 'Test Company' })).toBe(false);
  });

  test('love code needs RtnCode 1 and IsExist "Y"', () => {
    expect(isLoveCodeValid({ RtnCode: 1, IsExist: 'Y' })).toBe(true);
    expect(isLoveCodeValid({ RtnCode: 1, IsExist: '' })).toBe(false);
    expect(isLoveCodeValid({ RtnCode: 0, IsExist: 'Y' })).toBe(false);
  });
});
