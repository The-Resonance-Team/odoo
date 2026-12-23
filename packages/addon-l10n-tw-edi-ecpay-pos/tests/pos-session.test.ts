import { describe, expect, test } from 'bun:test';

import {
  loveCodeError,
  loveCodeRequest,
  mobileBarcodeError,
  mobileBarcodeRequest,
} from '@odoo/addon-l10n-tw-edi-ecpay-pos';

describe('ECPay carrier validation', () => {
  test('the request bodies are the Odoo payloads', () => {
    expect(mobileBarcodeRequest('1234', '/ABC1234')).toEqual({
      MerchantID: '1234',
      BarCode: '/ABC1234',
    });
    expect(loveCodeRequest('1234', '123')).toEqual({ MerchantID: '1234', LoveCode: '123' });
    expect(mobileBarcodeRequest(false, '/ABC1234')).toEqual({
      MerchantID: false,
      BarCode: '/ABC1234',
    });
  });

  test('mobileBarcodeError accepts only RtnCode 1 with IsExist Y', () => {
    expect(mobileBarcodeError({ RtnCode: 1, IsExist: 'Y' })).toBeNull();
    expect(mobileBarcodeError({ RtnCode: 0, IsExist: 'Y' })).toBe('Mobile barcode is invalid!');
    expect(mobileBarcodeError({ RtnCode: 1, IsExist: 'N' })).toBe('Mobile barcode is invalid!');
    // Python compares with the integer 1, so the string "1" is an error.
    expect(mobileBarcodeError({ RtnCode: '1', IsExist: 'Y' })).toBe('Mobile barcode is invalid!');
    expect(mobileBarcodeError({})).toBe('Mobile barcode is invalid!');
  });

  test('loveCodeError accepts only RtnCode 1 with IsExist Y', () => {
    expect(loveCodeError({ RtnCode: 1, IsExist: 'Y' })).toBeNull();
    expect(loveCodeError({ RtnCode: 2, IsExist: 'Y' })).toBe('Love code is invalid!');
    expect(loveCodeError({ RtnCode: 1, IsExist: '' })).toBe('Love code is invalid!');
    expect(loveCodeError({})).toBe('Love code is invalid!');
  });
});
