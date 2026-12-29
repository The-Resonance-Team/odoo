import { describe, expect, test } from 'bun:test';

import {
  buildTokenPayload,
  extractAmountData,
  extractReference,
  formatServiceDate,
  getPaymentMethodCode,
  getSpecificRenderingValues,
  planPaymentUpdate,
  splitPartnerName,
  type DpoTokenPayloadInput,
} from '../index';

// Transcribed from odoo-old/addons/payment_dpo/models/payment_transaction.py
// and its tests (pinned 67611077d3ee).

describe('getSpecificRenderingValues', () => {
  test('redirects to the DPO payment page with a GET', () => {
    // Lines 18-35; tests/test_payment_transaction.py:12-26.
    expect(getSpecificRenderingValues('dpo', 'dummy_token')).toEqual({
      api_url: 'https://secure.3gdirectpay.com/payv2.php',
      http_method: 'get',
      url_params: { ID: 'dummy_token' },
    });
  });

  test('a failed token creation renders a null ID', () => {
    // _dpo_create_token returns None after _set_error (lines 80-84).
    expect(getSpecificRenderingValues('dpo', null)?.url_params).toEqual({ ID: null });
  });

  test('another provider falls back', () => {
    expect(getSpecificRenderingValues('stripe', 'tok')).toBeNull();
  });
});

describe('splitPartnerName', () => {
  // payment/utils.py:231-242.
  test('splits the last word as the last name', () => {
    expect(splitPartnerName('Ada Lovelace')).toEqual(['Ada', 'Lovelace']);
    expect(splitPartnerName('Ada King Lovelace')).toEqual(['Ada King', 'Lovelace']);
  });

  test('a single word is a first name', () => {
    expect(splitPartnerName('Cher')).toEqual(['Cher', '']);
  });

  test('collapses surrounding and repeated whitespace like str.split', () => {
    expect(splitPartnerName('  Ada   Lovelace  ')).toEqual(['Ada', 'Lovelace']);
  });

  test('an empty name gives two empty strings, not an IndexError', () => {
    // Odoo raises IndexError on an empty name; documented difference.
    expect(splitPartnerName('')).toEqual(['', '']);
  });
});

describe('formatServiceDate', () => {
  test('formats the UTC create date with zero padding', () => {
    expect(formatServiceDate(new Date(Date.UTC(2026, 11, 25, 13, 5)))).toBe('2026/12/25 13:05');
    expect(formatServiceDate(new Date(Date.UTC(2026, 0, 2, 3, 4)))).toBe('2026/01/02 03:04');
    expect(formatServiceDate(new Date(Date.UTC(2026, 0, 2, 23, 59)))).toBe('2026/01/02 23:59');
  });
});

describe('getPaymentMethodCode', () => {
  test('maps card and mobile and leaves unknown codes unmapped', () => {
    // Line 47: const.PAYMENT_METHODS_MAPPING.get(...).
    expect(getPaymentMethodCode('card')).toBe('CC');
    expect(getPaymentMethodCode('mobile')).toBe('MO');
    expect(getPaymentMethodCode('bitcoin')).toBeNull();
    expect(getPaymentMethodCode(null)).toBeNull();
  });
});

describe('buildTokenPayload', () => {
  const input: DpoTokenPayloadInput = {
    companyToken: '1A2Z3E4R',
    paymentMethodCode: 'card',
    amount: '100.0',
    currencyName: 'KES',
    reference: 'TX-001',
    returnUrl: 'https://shop.example.com/payment/dpo/return',
    partnerName: 'Ada Lovelace',
    partnerEmail: 'ada@example.com',
    partnerCity: 'Nairobi',
    partnerCountryCode: 'KE',
    partnerZip: '00100',
    serviceRef: '1234',
    createdAt: new Date(Date.UTC(2026, 11, 25, 13, 5)),
  };

  test('builds the createToken request exactly as lines 51-78', () => {
    expect(buildTokenPayload(input)).toBe(
      '<?xml version="1.0" encoding="utf-8"?><API3G><CompanyToken>1A2Z3E4R</CompanyToken><Request>createToken</Request><Transaction><DefaultPayment>CC</DefaultPayment><PaymentAmount>100.0</PaymentAmount><PaymentCurrency>KES</PaymentCurrency><CompanyRef>TX-001</CompanyRef><RedirectURL>https://shop.example.com/payment/dpo/return</RedirectURL><BackURL>https://shop.example.com/payment/dpo/return</BackURL><customerEmail>ada@example.com</customerEmail><customerFirstName>Ada</customerFirstName><customerLastName>Lovelace</customerLastName><customerCity>Nairobi</customerCity><customerCountry>KE</customerCountry><customerZip>00100</customerZip></Transaction><Services><Service><ServiceType>1234</ServiceType><ServiceDescription>TX-001</ServiceDescription><ServiceDate>2026/12/25 13:05</ServiceDate></Service></Services></API3G>',
    );
  });

  test('unmapped methods and missing optional values render like Python', () => {
    const payload = buildTokenPayload({
      ...input,
      paymentMethodCode: 'bitcoin',
      partnerName: 'Cher',
      partnerEmail: null,
      partnerCity: null,
      partnerCountryCode: null,
      partnerZip: null,
    });
    expect(payload).toContain('<DefaultPayment>None</DefaultPayment>');
    // An empty Odoo Char is False, interpolated raw by the source.
    expect(payload).toContain('<customerEmail>False</customerEmail>');
    expect(payload).toContain('<customerFirstName>Cher</customerFirstName>');
    expect(payload).toContain('<customerLastName></customerLastName>');
    expect(payload).toContain('<customerCity></customerCity>');
    expect(payload).toContain('<customerCountry></customerCountry>');
    expect(payload).toContain('<customerZip></customerZip>');
  });

  test('does not escape values, faithfully to the f-string source', () => {
    const payload = buildTokenPayload({ ...input, reference: 'A&B <C>' });
    expect(payload).toContain('<CompanyRef>A&B <C></CompanyRef>');
    expect(payload).toContain('<ServiceDescription>A&B <C></ServiceDescription>');
  });
});

describe('extractReference', () => {
  test('reads CompanyRef for DPO', () => {
    // Lines 90-95; tests/test_payment_transaction.py:28-32 and common.py:83.
    expect(extractReference('dpo', { CompanyRef: 'Test Transaction' })).toBe('Test Transaction');
  });

  test('a missing reference is null', () => {
    expect(extractReference('dpo', {})).toBeNull();
  });

  test('another provider falls back to the generic extraction', () => {
    expect(extractReference('stripe', { CompanyRef: 'Test Transaction' })).toBeNull();
  });
});

describe('planPaymentUpdate', () => {
  // Lines 97-127.
  test.each(['003', '007'])('pending code %s', (code) => {
    expect(planPaymentUpdate('dpo', { Result: code })?.state).toBe('pending');
  });

  test.each(['001', '005', '000', '002'])('authorized and done code %s sets done', (code) => {
    // The authorized bucket also calls _set_done (lines 106-109).
    expect(planPaymentUpdate('dpo', { Result: code })?.state).toBe('done');
  });

  test.each(['900', '901', '902', '903', '904', '950'])('cancel code %s', (code) => {
    expect(planPaymentUpdate('dpo', { Result: code })?.state).toBe('cancel');
  });

  test.each(['801', '802', '803', '804'])('error code %s carries the explanation', (code) => {
    const plan = planPaymentUpdate('dpo', { Result: code, ResultExplanation: 'Declined' });
    expect(plan?.state).toBe('error');
    expect(plan?.message).toBe(
      `An error occurred during processing of your payment (code ${code}: Declined). Please try again.`,
    );
    expect(plan?.knownStatus).toBe(true);
  });

  test('the addon payment data confirms the transaction', () => {
    // tests/test_payment_transaction.py:34-39 and common.py:81-87.
    const plan = planPaymentUpdate('dpo', {
      TransID: '123456',
      CompanyRef: 'Test Transaction',
      CustomerCreditType: 'VISA',
      Result: '000',
      ResultExplanation: 'Success',
    });
    expect(plan?.state).toBe('done');
  });

  test('an unknown status is an error and not a known status', () => {
    const plan = planPaymentUpdate('dpo', { Result: '999' });
    expect(plan?.state).toBe('error');
    expect(plan?.message).toBe('Unknown status code: 999');
    expect(plan?.knownStatus).toBe(false);
  });

  test('a missing status interpolates as None', () => {
    expect(planPaymentUpdate('dpo', {})?.message).toBe('Unknown status code: None');
  });

  test('a missing explanation interpolates as None', () => {
    expect(planPaymentUpdate('dpo', { Result: '801' })?.message).toBe(
      'An error occurred during processing of your payment (code 801: None). Please try again.',
    );
  });

  test('another provider falls back', () => {
    expect(planPaymentUpdate('stripe', { Result: '000' })).toBeNull();
  });
});

describe('extractAmountData', () => {
  test('reads the amount as a float and the currency code', () => {
    // Lines 129-136.
    expect(
      extractAmountData('dpo', { TransactionAmount: '12.34', TransactionCurrency: 'KES' }),
    ).toEqual({ amount: 12.34, currencyCode: 'KES' });
  });

  test('missing values do not raise, unlike float(None)', () => {
    // Documented difference: Odoo raises TypeError on a missing amount.
    expect(extractAmountData('dpo', {})).toEqual({ amount: null, currencyCode: null });
  });

  test('a non-numeric amount is NaN, unlike a Python ValueError', () => {
    const data = extractAmountData('dpo', { TransactionAmount: 'abc', TransactionCurrency: 'KES' });
    expect(Number.isNaN(data?.amount)).toBe(true);
    expect(data?.currencyCode).toBe('KES');
  });

  test('another provider falls back', () => {
    expect(extractAmountData('stripe', { TransactionAmount: '1' })).toBeNull();
  });
});
