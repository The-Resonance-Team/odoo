import { describe, expect, test } from 'bun:test';

import {
  buildRequestHeaders,
  buildRequestUrl,
  checkCurrencyIsSupported,
  getDefaultPaymentMethodCodes,
  getSupportedCurrencies,
  parseResponseContent,
  parseResponseError,
  PROVIDER_CODE_ONDELETE,
  PROVIDER_CODE_SELECTION,
  QFPAY_PROVIDER_FIELDS,
  SUPPORTED_CURRENCIES,
} from '@odoo/addon-payment-qfpay';

describe('_get_supported_currencies (payment_provider.py:24-31)', () => {
  test('QFPay keeps only supported currencies', () => {
    expect(getSupportedCurrencies('qfpay', ['HKD', 'XXX', 'EUR'])).toEqual(['HKD', 'EUR']);
  });

  test('another provider keeps the super() result', () => {
    expect(getSupportedCurrencies('stripe', ['HKD', 'XXX'])).toEqual(['HKD', 'XXX']);
  });
});

describe('_check_currency_is_supported (payment_provider.py:35-45)', () => {
  test('at least one currency is required', () => {
    expect(checkCurrencyIsSupported('qfpay', [])).toBe(
      'At least one currency must be selected for QFPay.',
    );
  });

  test('unsupported currencies are refused', () => {
    expect(checkCurrencyIsSupported('qfpay', ['HKD', 'XXX'])).toBe(
      'Only currencies supported by QFPay can be selected.',
    );
  });

  test('supported currencies pass', () => {
    expect(checkCurrencyIsSupported('qfpay', ['HKD', 'EUR'])).toBeNull();
  });

  test('other providers are not checked by this addon', () => {
    expect(checkCurrencyIsSupported('stripe', [])).toBeNull();
  });
});

describe('_get_default_payment_method_codes (payment_provider.py:49-54)', () => {
  test('QFPay activates its seven primary methods', () => {
    expect([...(getDefaultPaymentMethodCodes('qfpay') ?? [])].sort()).toEqual([
      'alipay',
      'alipay_hk',
      'card',
      'fps',
      'payme',
      'unionpay',
      'wechat_pay',
    ]);
  });

  test('another provider falls back to super()', () => {
    expect(getDefaultPaymentMethodCodes('stripe')).toBeNull();
  });
});

describe('_build_request_url (payment_provider.py:80-94)', () => {
  test('live and test hosts', () => {
    expect(buildRequestUrl('/payment_element/v1/create_payment_intent', true)).toBe(
      'https://openapi-hk.qfapi.com/payment_element/v1/create_payment_intent',
    );
    expect(buildRequestUrl('/payment_element/v1/create_payment_intent', false)).toBe(
      'https://openapi-int.qfapi.com/payment_element/v1/create_payment_intent',
    );
  });
});

describe('_build_request_headers (payment_provider.py:96-104)', () => {
  test('app code, MD5 signature and sign type', () => {
    expect(
      buildRequestHeaders(
        {
          out_trade_no: 'Test Transaction',
          txamt: '111111',
          txcurrcd: 'HKD',
          goods_name: '',
        },
        'mock-app-code',
        'mock-app-key',
      ),
    ).toEqual({
      'X-QF-APPCODE': 'mock-app-code',
      'X-QF-SIGN': 'B8414E0AE7D243FF303D198BAE218195',
      'X-QF-SIGNTYPE': 'MD5',
    });
  });
});

describe('_parse_response_error (payment_provider.py:106-112)', () => {
  test('respmsg wins, resperr is the fallback', () => {
    expect(parseResponseError({ respmsg: 'boom', resperr: 'other' })).toBe('boom');
    expect(parseResponseError({ resperr: 'other' })).toBe('other');
    expect(parseResponseError({ respmsg: '', resperr: 'other' })).toBe('other');
    expect(parseResponseError({})).toBeUndefined();
  });
});

describe('_parse_response_content (payment_provider.py:114-125)', () => {
  test("respcd '0000' is accepted", () => {
    const content = { respcd: '0000', payment_intent: 'token' };
    expect(parseResponseContent(content)).toEqual({ status: 'accepted', content });
  });

  test('another code is rejected with the parsed error', () => {
    expect(parseResponseContent({ respcd: '9999', respmsg: 'boom' })).toEqual({
      status: 'rejected',
      message: 'The payment provider rejected the request.\nboom',
    });
  });

  test('a missing error message formats as None', () => {
    expect(parseResponseContent({ respcd: '9999' })).toEqual({
      status: 'rejected',
      message: 'The payment provider rejected the request.\nNone',
    });
  });
});

describe('provider field metadata', () => {
  test('selection add and ondelete', () => {
    expect(PROVIDER_CODE_SELECTION).toEqual({ qfpay: 'QFPay' });
    expect(PROVIDER_CODE_ONDELETE).toEqual({ qfpay: 'set default' });
  });

  test('credential field specs', () => {
    expect(QFPAY_PROVIDER_FIELDS.map((field) => field.name)).toEqual([
      'qfpay_app_code',
      'qfpay_app_key',
    ]);
    expect(QFPAY_PROVIDER_FIELDS[1].groups).toBe('base.group_system');
  });

  test('the supported currency list matches const.py', () => {
    expect([...SUPPORTED_CURRENCIES]).toHaveLength(13);
    expect(SUPPORTED_CURRENCIES).toContain('HKD');
    expect(SUPPORTED_CURRENCIES).toContain('AUD');
  });
});
