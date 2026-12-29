import { describe, expect, test } from 'bun:test';

import {
  ASIAPAY_RETURN_URL,
  ASIAPAY_WEBHOOK_URL,
  applyPaymentDataUpdates,
  computeAsiapayReferencePrefix,
  extractAmountData,
  extractReference,
  getRenderingValues,
} from '@odoo/addon-payment-asiapay';

// The Odoo tests freeze time with freezegun('2011-11-02 12:00:21') for the
// reference assertions (tests/test_payment_transaction.py).
const FROZEN_NOW = new Date(Date.UTC(2011, 10, 2, 12, 0, 21));
const DATETIME_SUFFIX = '20111102120021';

// tests/common.py: merchant id, secret, sha1 and EUR.
const SECRET = 'coincoin_motherducker';
const MERCHANT_ID = '123456789';
const RETURN_URL = 'http://localhost:8069/payment/asiapay/return';
const API_URL = 'https://test.paydollar.com/b2cDemo/eng/payment/payForm.jsp';

describe('controller URLs (controllers/main.py:13-14)', () => {
  test('the return and webhook routes', () => {
    expect(ASIAPAY_RETURN_URL).toBe('/payment/asiapay/return');
    expect(ASIAPAY_WEBHOOK_URL).toBe('/payment/asiapay/webhook');
  });
});

describe('_compute_reference (payment_transaction.py:18-47)', () => {
  test('the default prefix is singularized', () => {
    // test_reference_is_singularized
    expect(computeAsiapayReferencePrefix({ now: FROZEN_NOW })).toBe(`tx-${DATETIME_SUFFIX}`);
  });

  test('the document-derived prefix is used when no prefix is given', () => {
    // test_reference_is_computed_based_on_document_name
    expect(
      computeAsiapayReferencePrefix({
        documentPrefix: 'MISC/2011/11/0001',
        now: FROZEN_NOW,
      }),
    ).toBe(`MISC/2011/11/0001-${DATETIME_SUFFIX}`);
  });

  test('the prefix is stripped to 35 characters', () => {
    // test_reference_is_stripped_at_max_length
    const reference = computeAsiapayReferencePrefix({
      prefix: 'this is a long reference of more than 35 characters',
      now: FROZEN_NOW,
    });
    expect(reference).toBe(`this is a long refer-${DATETIME_SUFFIX}`);
    expect(reference).toHaveLength(35);
  });

  test('a custom prefix wins over the document prefix', () => {
    expect(
      computeAsiapayReferencePrefix({
        prefix: 'custom',
        documentPrefix: 'MISC/2011/11/0001',
        now: FROZEN_NOW,
      }),
    ).toBe(`custom-${DATETIME_SUFFIX}`);
  });

  test('an empty prefix falls back to the document prefix', () => {
    expect(
      computeAsiapayReferencePrefix({
        prefix: '',
        documentPrefix: 'MISC/2011/11/0001',
        now: FROZEN_NOW,
      }),
    ).toBe(`MISC/2011/11/0001-${DATETIME_SUFFIX}`);
  });

  test('the separator counts against the 35 characters', () => {
    expect(
      computeAsiapayReferencePrefix({
        prefix: 'abcdefghijklmnopqrstuvwxyz',
        separator: '--',
        now: FROZEN_NOW,
      }),
    ).toBe(`abcdefghijklmnopqrs--${DATETIME_SUFFIX}`);
  });
});

describe('_get_specific_rendering_values (payment_transaction.py:49-100)', () => {
  test('no item is missing from the rendering values', () => {
    // test_no_item_missing_from_rendering_values, with the real signature
    // instead of the patched dummy one: the outgoing vector is the same data.
    const values = getRenderingValues({
      merchantId: MERCHANT_ID,
      amount: 1111.11,
      reference: 'Test Transaction',
      currencyName: 'EUR',
      returnUrl: RETURN_URL,
      apiUrl: API_URL,
      lang: 'en_US',
      paymentMethodCode: null,
      secureHashSecret: SECRET,
      secureHashFunction: 'sha1',
    });
    expect(values).toEqual({
      api_url: API_URL,
      url_params: {
        merchantId: MERCHANT_ID,
        amount: 1111.11,
        orderRef: 'Test Transaction',
        currCode: '978',
        mpsMode: 'SCP',
        successUrl: RETURN_URL,
        failUrl: RETURN_URL,
        cancelUrl: RETURN_URL,
        payType: 'N',
        lang: 'E',
        payMethod: 'ALL',
        secureHash: '41667af8f428b5a55f44e14e5ab942f57da1ea31',
      },
    });
  });

  test("the input keys keep Odoo's form order", () => {
    // test_no_input_missing_from_redirect_form: expected_input_keys.
    const values = getRenderingValues({
      merchantId: MERCHANT_ID,
      amount: 1111.11,
      reference: 'Test Transaction',
      currencyName: 'EUR',
      returnUrl: RETURN_URL,
      apiUrl: API_URL,
      secureHashSecret: SECRET,
      secureHashFunction: 'sha1',
    });
    expect(Object.keys(values.url_params)).toEqual([
      'merchantId',
      'amount',
      'orderRef',
      'currCode',
      'mpsMode',
      'successUrl',
      'failUrl',
      'cancelUrl',
      'payType',
      'lang',
      'payMethod',
      'secureHash',
    ]);
  });

  test('the payment method code is mapped, unknown codes become ALL', () => {
    const base = {
      merchantId: MERCHANT_ID,
      amount: 1111.11,
      reference: 'Test Transaction',
      currencyName: 'EUR',
      returnUrl: RETURN_URL,
      apiUrl: API_URL,
      secureHashSecret: SECRET,
      secureHashFunction: 'sha1' as const,
    };
    expect(getRenderingValues({ ...base, paymentMethodCode: 'card' }).url_params.payMethod).toBe(
      'CC',
    );
    expect(getRenderingValues({ ...base, paymentMethodCode: 'nope' }).url_params.payMethod).toBe(
      'ALL',
    );
  });

  test('maps the language tag, its country prefix or the fallback', () => {
    const base = {
      merchantId: MERCHANT_ID,
      amount: 1,
      reference: 'REF',
      currencyName: 'EUR',
      returnUrl: RETURN_URL,
      apiUrl: API_URL,
      secureHashSecret: SECRET,
      secureHashFunction: 'sha1' as const,
    };
    expect(getRenderingValues({ ...base, lang: 'vi_VN' }).url_params.lang).toBe('S');
    expect(getRenderingValues({ ...base, lang: 'en_GB' }).url_params.lang).toBe('E');
    expect(getRenderingValues({ ...base, lang: 'pt_BR' }).url_params.lang).toBe('E');
    expect(getRenderingValues(base).url_params.lang).toBe('E');
  });

  test('an unsupported currency raises like the Python KeyError', () => {
    expect(() =>
      getRenderingValues({
        merchantId: MERCHANT_ID,
        amount: 1,
        reference: 'REF',
        currencyName: 'AFN',
        returnUrl: RETURN_URL,
        apiUrl: API_URL,
        secureHashSecret: SECRET,
        secureHashFunction: 'sha1',
      }),
    ).toThrow('unsupported AsiaPay currency: AFN');
  });
});

describe('_extract_reference (payment_transaction.py:102-106)', () => {
  test('the Ref field is returned, absent or null becomes null', () => {
    expect(extractReference({ Ref: 'Test Transaction' })).toBe('Test Transaction');
    expect(extractReference({})).toBeNull();
    expect(extractReference({ Ref: null })).toBeNull();
  });
});

describe('_apply_updates (payment_transaction.py:108-146)', () => {
  const webhookData = {
    src: 'dummy',
    prc: 'dummy',
    successcode: '0',
    Ref: 'Test Transaction',
    PayRef: 'dummy',
    Cur: 'EUR',
    Amt: '1111.11',
    payerAuth: 'dummy',
    secureHash: '3e5bf55d9a23969130a6686db7aa4f0230956d0a',
  };

  test('a successful payment confirms the transaction', () => {
    // test_apply_updates_confirms_transaction
    expect(applyPaymentDataUpdates(webhookData)).toEqual({
      providerReference: 'dummy',
      paymentMethodCode: null,
      state: 'done',
      errorMessage: null,
      warning: null,
    });
  });

  test('the payMethod is mapped back to a generic code', () => {
    expect(applyPaymentDataUpdates({ ...webhookData, payMethod: 'CC' }).paymentMethodCode).toBe(
      'card',
    );
    expect(
      applyPaymentDataUpdates({ ...webhookData, payMethod: 'PayMaya' }).paymentMethodCode,
    ).toBe('paymaya');
  });

  test('an error success code sets the error with both codes', () => {
    expect(applyPaymentDataUpdates({ ...webhookData, successcode: '1' })).toEqual({
      providerReference: 'dummy',
      paymentMethodCode: null,
      state: 'error',
      errorMessage: 'Success code: 1. Primary response code: dummy.',
      warning: null,
    });
  });

  test('an unknown success code warns and sets an error', () => {
    const updates = applyPaymentDataUpdates(
      { ...webhookData, successcode: '9' },
      'Test Transaction',
    );
    expect(updates.state).toBe('error');
    expect(updates.errorMessage).toBe('Unknown success code: 9');
    expect(updates.warning).toBe(
      'Received data with invalid success code (9) for transaction with primary response ' +
        'code dummy and reference Test Transaction.',
    );
  });

  test('a missing success code raises like the Python ValidationError', () => {
    const data: Record<string, string> = { ...webhookData };
    delete data.successcode;
    expect(() => applyPaymentDataUpdates(data)).toThrow('Received data with missing success code.');
  });

  test('a missing primary response code formats as Python None', () => {
    const data: Record<string, string> = { ...webhookData, successcode: '1' };
    delete data.prc;
    expect(applyPaymentDataUpdates(data).errorMessage).toBe(
      'Success code: 1. Primary response code: None.',
    );
  });
});

describe('_extract_amount_data (payment_transaction.py:148-158)', () => {
  test('the amount is a float and the currency is the provider one', () => {
    expect(extractAmountData({ Amt: '1111.11' }, 'EUR')).toEqual({
      amount: 1111.11,
      currencyCode: 'EUR',
    });
    expect(extractAmountData({ Amt: 42 }, 'EUR')).toEqual({ amount: 42, currencyCode: 'EUR' });
  });

  test('a missing or non-numeric amount raises like float()', () => {
    expect(() => extractAmountData({}, 'EUR')).toThrow('Received data with missing amount.');
    expect(() => extractAmountData({ Amt: 'abc' }, 'EUR')).toThrow(
      'Received data with invalid amount: abc',
    );
  });
});
