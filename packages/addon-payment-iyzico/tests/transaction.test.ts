import { describe, expect, test } from 'bun:test';

import {
  buildRenderingValues,
  extractAmountData,
  paymentStatusOutcome,
  planApplyUpdates,
  prepareCfInitializePayload,
  resolvePaymentMethodCode,
  splitPartnerName,
} from '../index';
import type { CfInitializeInput, PaymentData } from '../index';

// Odoo 20 source: odoo-old/addons/payment_iyzico/models/payment_transaction.py
// :36-140. Odoo's own tests: tests/test_payment_transaction.py
// test_no_item_missing_from_cf_initialize_payload, ..._apply_updates_*.

const partner = {
  id: 7,
  name: 'Jane Mary Doe',
  address: '1 Main St',
  city: 'Istanbul',
  countryName: 'Turkey',
  email: 'jane@example.com',
};

const input: CfInitializeInput = {
  transactionId: 42,
  amount: 100.5,
  reference: 'SO042',
  partner,
  currencyName: 'TRY',
  language: 'tr_TR',
  baseUrl: 'https://shop.example.com',
};

describe('splitPartnerName (payment/utils.py split_partner_name)', () => {
  test('the last word is the last name', () => {
    expect(splitPartnerName('Jane Doe')).toEqual(['Jane', 'Doe']);
    expect(splitPartnerName('Jane Mary Doe')).toEqual(['Jane Mary', 'Doe']);
  });

  test('a single word is the first name', () => {
    expect(splitPartnerName('Jane')).toEqual(['Jane', '']);
  });

  test('splits on Python whitespace and drops empty parts', () => {
    expect(splitPartnerName('  Jane \t Mary\u00a0Doe  ')).toEqual(['Jane Mary', 'Doe']);
  });

  test('an empty name has no parts; Odoo would raise IndexError', () => {
    expect(splitPartnerName('')).toEqual(['', '']);
    expect(splitPartnerName(' \t ')).toEqual(['', '']);
  });
});

describe('prepareCfInitializePayload (_iyzico_prepare_cf_initialize_payload)', () => {
  test('builds every request value from the transaction fields', () => {
    expect(prepareCfInitializePayload(input)).toEqual({
      basketItems: [
        {
          id: 42,
          price: 100.5,
          name: 'Odoo purchase',
          category1: 'Service',
          itemType: 'VIRTUAL',
        },
      ],
      billingAddress: {
        address: '1 Main St',
        contactName: 'Jane Mary Doe',
        city: 'Istanbul',
        country: 'Turkey',
      },
      buyer: {
        id: 7,
        name: 'Jane Mary',
        surname: 'Doe',
        identityNumber: '00007',
        email: 'jane@example.com',
        registrationAddress: '1 Main St',
        city: 'Istanbul',
        country: 'Turkey',
        ip: '0',
      },
      callbackUrl: 'https://shop.example.com/payment/iyzico/return?tx_ref=SO042',
      basketId: 'SO042',
      currency: 'TRY',
      locale: 'tr',
      paidPrice: 100.5,
      paymentSource: 'ODOO',
      price: 100.5,
    });
  });

  test('keeps the base URL path and encodes the reference', () => {
    const payload = prepareCfInitializePayload({
      ...input,
      reference: 'SO/1 +x',
      baseUrl: 'https://shop.example.com/shop/',
      language: 'en_US',
      partner: { ...partner, id: 123456, name: 'Jane' },
    });
    expect(payload.callbackUrl).toBe(
      'https://shop.example.com/shop/payment/iyzico/return?tx_ref=SO%2F1+%2Bx',
    );
    expect(payload.locale).toBe('en');
    expect(payload.buyer.identityNumber).toBe('123456');
    expect(payload.buyer.name).toBe('Jane');
    expect(payload.buyer.surname).toBe('');
  });
});

describe('buildRenderingValues (_get_specific_rendering_values)', () => {
  test('returns the payment page URL, GET and its query parameters', () => {
    expect(
      buildRenderingValues('https://pay.example.com/form?token=abc&lang=tr&empty=&flag&token=def'),
    ).toEqual({
      api_url: 'https://pay.example.com/form?token=abc&lang=tr&empty=&flag&token=def',
      http_method: 'get',
      url_params: { token: 'def', lang: 'tr' },
    });
  });

  test('a URL without query yields no parameters', () => {
    expect(buildRenderingValues('https://pay.example.com/form').url_params).toEqual({});
  });
});

describe('resolvePaymentMethodCode (_get_pm_from_code with the Iyzico mapping)', () => {
  const available = ['card', 'bank_transfer', 'mastercard', 'visa', 'amex', 'troy'];

  test('maps Iyzico-specific codes back to the generic code', () => {
    expect(resolvePaymentMethodCode('master_card', available)).toBe('mastercard');
    expect(resolvePaymentMethodCode('american_express', available)).toBe('amex');
  });

  test('keeps a generic code that is already known', () => {
    expect(resolvePaymentMethodCode('visa', available)).toBe('visa');
  });

  test('an unmapped or missing method is null', () => {
    expect(resolvePaymentMethodCode('discover', available)).toBeNull();
    expect(resolvePaymentMethodCode('', available)).toBeNull();
  });
});

describe('paymentStatusOutcome (the status branch of _apply_updates)', () => {
  test('every pending status is pending', () => {
    for (const status of [
      'INIT_THREEDS',
      'CALLBACK_THREEDS',
      'INIT_BANK_TRANSFER',
      'INIT_CREDIT',
      'PENDING_CREDIT',
    ]) {
      expect(paymentStatusOutcome(status)).toEqual({ state: 'pending' });
    }
  });

  test('SUCCESS is done', () => {
    expect(paymentStatusOutcome('SUCCESS')).toEqual({ state: 'done' });
  });

  test('FAILURE is an error naming the code and the provider explanation', () => {
    expect(paymentStatusOutcome('FAILURE', 'declined')).toEqual({
      state: 'error',
      unknownStatus: false,
      message:
        'An error occurred during processing of your payment (code FAILURE: declined). Please try again.',
    });
  });

  test('a missing explanation formats as Python None', () => {
    expect(paymentStatusOutcome('FAILURE')).toEqual({
      state: 'error',
      unknownStatus: false,
      message:
        'An error occurred during processing of your payment (code FAILURE: None). Please try again.',
    });
  });

  test('an unknown or missing status is an error', () => {
    expect(paymentStatusOutcome('WEIRD')).toEqual({
      state: 'error',
      unknownStatus: true,
      message: 'Unknown status code: WEIRD',
    });
    expect(paymentStatusOutcome(undefined)).toEqual({
      state: 'error',
      unknownStatus: true,
      message: 'Unknown status code: None',
    });
  });
});

describe('planApplyUpdates (_apply_updates)', () => {
  const available = ['card', 'bank_transfer', 'mastercard', 'visa', 'amex', 'troy'];
  const paymentData: PaymentData = {
    basketId: 'SO042',
    paymentId: '24232079',
    paidPrice: 100,
    paymentStatus: 'SUCCESS',
    token: 'dummy_token',
  };

  test('sets the provider reference and confirms a successful payment', () => {
    const plan = planApplyUpdates(paymentData, available);
    expect(plan.providerReference).toBe('24232079');
    expect(plan.paymentMethodCode).toBeNull();
    expect(plan.outcome).toEqual({ state: 'done' });
  });

  test('a card association selects the brand', () => {
    const plan = planApplyUpdates(
      { ...paymentData, cardType: 'CREDIT_CARD', cardAssociation: 'MASTER_CARD' },
      available,
    );
    expect(plan.paymentMethodCode).toBe('mastercard');
  });

  test('a bank name selects bank transfer', () => {
    expect(
      planApplyUpdates({ ...paymentData, bankName: 'dummy' }, available).paymentMethodCode,
    ).toBe('bank_transfer');
  });

  test('a card type wins over a bank name, and a missing association is empty', () => {
    expect(
      planApplyUpdates({ ...paymentData, cardType: 'CREDIT_CARD', bankName: 'dummy' }, available)
        .paymentMethodCode,
    ).toBeNull();
    expect(
      planApplyUpdates(
        { ...paymentData, cardType: 'CREDIT_CARD', cardAssociation: 'DISCOVER' },
        available,
      ).paymentMethodCode,
    ).toBeNull();
  });

  test('a brand the provider does not offer stays unset', () => {
    expect(
      planApplyUpdates(
        { ...paymentData, cardType: 'CREDIT_CARD', cardAssociation: 'MASTER_CARD' },
        ['card', 'visa'],
      ).paymentMethodCode,
    ).toBeNull();
  });

  test('a failure status plans an error', () => {
    expect(
      planApplyUpdates({ paymentStatus: 'FAILURE', errorMessage: 'declined' }, available),
    ).toEqual({
      providerReference: null,
      paymentMethodCode: null,
      outcome: {
        state: 'error',
        unknownStatus: false,
        message:
          'An error occurred during processing of your payment (code FAILURE: declined). Please try again.',
      },
    });
  });

  test('a pending status plans pending', () => {
    expect(planApplyUpdates({ paymentStatus: 'INIT_THREEDS' }, available).outcome).toEqual({
      state: 'pending',
    });
  });

  test('a numeric payment id is kept as received', () => {
    expect(planApplyUpdates({ paymentId: 24232079 }, available).providerReference).toBe(24232079);
  });
});

describe('extractAmountData (_extract_amount_data)', () => {
  test('returns the price and currency', () => {
    expect(extractAmountData({ price: 123.45, currency: 'TRY' })).toEqual({
      amount: 123.45,
      currencyCode: 'TRY',
    });
  });

  test('missing values are null', () => {
    expect(extractAmountData({})).toEqual({ amount: null, currencyCode: null });
  });

  test('a non-scalar price is dropped', () => {
    expect(extractAmountData({ price: { value: 1 }, currency: 42 })).toEqual({
      amount: null,
      currencyCode: null,
    });
  });
});
