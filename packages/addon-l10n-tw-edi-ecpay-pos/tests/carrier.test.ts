import { describe, expect, test } from 'bun:test';

import {
  CARRIER_TYPE_REGEX,
  LOVE_CODE_REGEX,
  MOBILE_BARCODE_REGEX,
  carrierNumberPlaceholder,
  carrierStateFromOrder,
  showCarrierNumber,
  showCarrierNumber2,
  showCarrierType,
  showReEnterCarrierNumber,
  showReEnterLoveCode,
  showValidateCarrierNumber,
  showValidateLoveCode,
  validateCarrierInfo,
  type EcpayInfoState,
} from '@odoo/addon-l10n-tw-edi-ecpay-pos';

function state(overrides: Partial<EcpayInfoState> = {}): EcpayInfoState {
  return {
    isDonate: false,
    loveCode: '',
    carrierType: '1',
    carrierNumber: '',
    carrierNumber2: '',
    validCarrierNumber: false,
    validLoveCode: false,
    ...overrides,
  };
}

describe('ECPay carrier popup state', () => {
  test('carrierStateFromOrder applies the JS defaults', () => {
    expect(carrierStateFromOrder({})).toEqual({
      isDonate: false,
      loveCode: '',
      carrierType: '1',
      carrierNumber: '',
      carrierNumber2: '',
      validCarrierNumber: false,
      validLoveCode: false,
    });
    expect(
      carrierStateFromOrder({
        loveCode: '123',
        carrierType: '3',
        carrierNumber: '/ABC1234',
        carrierNumber2: false,
      }),
    ).toEqual({
      isDonate: true,
      loveCode: '123',
      carrierType: '3',
      carrierNumber: '/ABC1234',
      carrierNumber2: '',
      validCarrierNumber: false,
      validLoveCode: false,
    });
  });

  test('the carrier regexes are the Odoo ones', () => {
    expect(CARRIER_TYPE_REGEX.test('AB12345678901234')).toBe(true);
    expect(CARRIER_TYPE_REGEX.test('ab12345678901234')).toBe(false);
    expect(CARRIER_TYPE_REGEX.test('AB1234567890123')).toBe(false);

    expect(MOBILE_BARCODE_REGEX.test('/ABC1234')).toBe(true);
    expect(MOBILE_BARCODE_REGEX.test('/abc+12.')).toBe(true);
    expect(MOBILE_BARCODE_REGEX.test('ABC1234')).toBe(false);
    expect(MOBILE_BARCODE_REGEX.test('/ABC123')).toBe(false);

    expect(LOVE_CODE_REGEX.test('123')).toBe(true);
    expect(LOVE_CODE_REGEX.test('1234567')).toBe(true);
    expect(LOVE_CODE_REGEX.test('12')).toBe(false);
    expect(LOVE_CODE_REGEX.test('12345678')).toBe(false);
    expect(LOVE_CODE_REGEX.test('x12')).toBe(true);
    expect(LOVE_CODE_REGEX.test('X123456')).toBe(true);
    expect(LOVE_CODE_REGEX.test('x1')).toBe(false);
  });

  test('visibility getters', () => {
    expect(showCarrierType(true)).toBe(false);
    expect(showCarrierType(false)).toBe(true);

    expect(showCarrierNumber('1')).toBe(false);
    expect(showCarrierNumber('2')).toBe(true);
    expect(showCarrierNumber('5')).toBe(true);
    expect(showCarrierNumber2('3')).toBe(false);
    expect(showCarrierNumber2('4')).toBe(true);
    expect(showCarrierNumber2('5')).toBe(true);

    expect(showValidateCarrierNumber(state({ carrierType: '3', carrierNumber: '/ABC1234' }))).toBe(
      true,
    );
    expect(
      showValidateCarrierNumber(
        state({ carrierType: '3', carrierNumber: '/ABC1234', validCarrierNumber: true }),
      ),
    ).toBe(false);
    expect(showValidateCarrierNumber(state({ carrierType: '2', carrierNumber: 'AB123' }))).toBe(
      false,
    );

    expect(showValidateLoveCode(state({ isDonate: true, loveCode: '123' }))).toBe(true);
    expect(
      showValidateLoveCode(state({ isDonate: true, loveCode: '123', validLoveCode: true })),
    ).toBe(false);

    expect(
      showReEnterCarrierNumber(
        state({ carrierType: '3', carrierNumber: '/ABC1234', validCarrierNumber: true }),
      ),
    ).toBe(true);
    expect(showReEnterCarrierNumber(state({ carrierType: '3', validCarrierNumber: true }))).toBe(
      true,
    );
    expect(showReEnterLoveCode(state({ isDonate: true, validLoveCode: true }))).toBe(true);
    expect(showReEnterLoveCode(state({ isDonate: true }))).toBe(false);
  });

  test('carrierNumberPlaceholder maps the carrier type', () => {
    expect(carrierNumberPlaceholder('1')).toBeNull();
    expect(carrierNumberPlaceholder('2')).toBe('2 capital letters following 14 digits');
    expect(carrierNumberPlaceholder('3')).toBe('/ following 7 alphanumeric or +-. string');
    expect(carrierNumberPlaceholder('4')).toBe('Card hidden code');
    expect(carrierNumberPlaceholder('5')).toBe('Card hidden code');
  });
});

describe('ECPay carrier validation', () => {
  test('donation rules run first and in order', () => {
    expect(validateCarrierInfo(state({ isDonate: true }))).toEqual({
      valid: false,
      message: 'Please enter a love code',
      data: {},
    });
    expect(validateCarrierInfo(state({ isDonate: true, loveCode: '12' }))).toEqual({
      valid: false,
      message: 'Please enter a valid love code (3-7 digits)',
      data: {},
    });
    expect(validateCarrierInfo(state({ isDonate: true, loveCode: '123' }))).toEqual({
      valid: false,
      message: 'Please validate the love code before continuing',
      data: {},
    });
    expect(
      validateCarrierInfo(state({ isDonate: true, loveCode: ' 123 ', validLoveCode: true })),
    ).toEqual({ valid: true, message: 'Data is valid', data: { loveCode: '123' } });
  });

  test('citizen digital certificate needs two capitals and 14 digits', () => {
    expect(validateCarrierInfo(state({ carrierType: '2', carrierNumber: 'AB123' }))).toEqual({
      valid: false,
      message: 'Please enter a valid carrier number (2 capital letters followed by 14 digits)',
      data: {},
    });
    expect(
      validateCarrierInfo(state({ carrierType: '2', carrierNumber: 'AB12345678901234' })),
    ).toEqual({
      valid: true,
      message: 'Data is valid',
      data: { carrierType: '2', carrierNumber: 'AB12345678901234' },
    });
  });

  test('mobile barcode checks the format before the validation flag', () => {
    expect(validateCarrierInfo(state({ carrierType: '3', carrierNumber: 'ABC1234' }))).toEqual({
      valid: false,
      message: 'Please enter a valid mobile barcode (/ following 7 alphanumeric or +-. string)',
      data: {},
    });
    expect(validateCarrierInfo(state({ carrierType: '3', carrierNumber: '/ABC1234' }))).toEqual({
      valid: false,
      message: 'Please validate the carrier number before continuing',
      data: {},
    });
    expect(
      validateCarrierInfo(
        state({ carrierType: '3', carrierNumber: '/ABC1234', validCarrierNumber: true }),
      ),
    ).toEqual({
      valid: true,
      message: 'Data is valid',
      data: { carrierType: '3', carrierNumber: '/ABC1234' },
    });
  });

  test('smart cards need both numbers', () => {
    expect(
      validateCarrierInfo(state({ carrierType: '4', carrierNumber: '123', carrierNumber2: '' })),
    ).toEqual({
      valid: false,
      message: 'Please enter carrier number and carrier number 2',
      data: {},
    });
    expect(
      validateCarrierInfo(state({ carrierType: '5', carrierNumber: '123', carrierNumber2: '456' })),
    ).toEqual({
      valid: true,
      message: 'Data is valid',
      data: { carrierType: '5', carrierNumber: '123', carrierNumber2: '456' },
    });
  });

  test('the member account carries only its type', () => {
    expect(validateCarrierInfo(state({ carrierType: '1' }))).toEqual({
      valid: true,
      message: 'Data is valid',
      data: { carrierType: '1' },
    });
  });
});
