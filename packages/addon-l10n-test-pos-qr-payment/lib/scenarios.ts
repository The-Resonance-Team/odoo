// The POS QR payment test scenarios of Odoo 20's l10n_test_pos_qr_payment.
//
// Source: odoo-old/addons/l10n_test_pos_qr_payment/tests/common.py:6-58 and
// tests/test_pos_qr_payment.py:9-262 (Odoo 20 @ 67611077d3ee). Odoo runs the
// cases as browser tours over the ORM; the rewrite records the same bank and
// partner field values and the expected outcome so the pure functions can run
// without a database or a browser. Product, user, POS config and payment
// method records are out of scope: only the QR-relevant values are kept.

import {
  posQrPaymentMethodValues,
  type PosQrCodeValueRequest,
  type PosQrCountry,
} from './payment-method';
import type { PosQrBank, PosQrCurrency, PosQrPartner } from './types';

/** One transcribed Odoo test method and its expected outcome. */
export interface PosQrScenario {
  /** The Odoo test method this scenario transcribes. */
  readonly id: string;
  readonly country: PosQrCountry;
  readonly expected: 'failure' | 'success';
  /** The payload the Odoo test asserts, when it asserts one (test_03). */
  readonly expectedValue?: string;
  /** An error Odoo reports in the failure dialog (matched as a substring). */
  readonly expectedError?: string;
  readonly request: PosQrCodeValueRequest;
}

const CURRENCIES: Readonly<Record<PosQrCountry, PosQrCurrency>> = {
  BE: { name: 'EUR', rounding: 0.01, decimalPlaces: 2 },
  CH: { name: 'CHF', rounding: 0.01, decimalPlaces: 2 },
  HK: { name: 'HKD', rounding: 0.01, decimalPlaces: 2 },
  BR: { name: 'BRL', rounding: 0.01, decimalPlaces: 2 },
};

/** The test company partner (company_data in Odoo's test helpers). */
function partner(overrides: Partial<PosQrPartner> = {}): PosQrPartner {
  return { name: 'company_1_data', ...overrides };
}

/** A Belgian account on the bank journal (test_pos_qr_payment.py:19-21). */
function beBank(overrides: Partial<PosQrBank> = {}): PosQrBank {
  return {
    accountNumber: 'BE15001559627230',
    sanitizedAccountNumber: 'BE15001559627230',
    accountType: 'iban',
    countryCode: 'BE',
    partner: partner({ countryCode: 'BE' }),
    ...overrides,
  };
}

const CH_ADDRESS = { street: 'Crab street, 11', city: 'Crab City', zip: '4242' } as const;

/** A Swiss account; the company partner address comes from setUpClass (:78-80). */
function chBank(overrides: Partial<PosQrBank> = {}): PosQrBank {
  return {
    accountNumber: 'CH15 3881 5158 3845 3843 7',
    sanitizedAccountNumber: 'CH1538815158384538437',
    accountType: 'iban',
    countryCode: 'CH',
    partner: partner({ ...CH_ADDRESS, countryCode: 'CH' }),
    ...overrides,
  };
}

/** The Swiss customer created by TestUiCH.setUpClass (:102-108). */
function swissCustomer(): PosQrPartner {
  return { name: 'AAA Partner Swiss', ...CH_ADDRESS, countryCode: 'CH' };
}

/** A Hong Kong account; the company partner city is 'HK' (:143). */
function hkBank(overrides: Partial<PosQrBank> = {}): PosQrBank {
  return {
    accountNumber: '123-123456-123',
    sanitizedAccountNumber: '123-123456-123',
    countryCode: 'HK',
    partner: partner({ city: 'HK', countryCode: 'HK' }),
    proxyType: 'none',
    includeReference: false,
    ...overrides,
  };
}

/** A Brazilian account; the company partner is in BR (:216-219). */
function brBank(overrides: Partial<PosQrBank> = {}): PosQrBank {
  return {
    accountNumber: '123456789012345678',
    sanitizedAccountNumber: '123456789012345678',
    countryCode: 'BR',
    partner: partner({ city: 'BR', countryCode: 'BR' }),
    displayName: '123456789012345678',
    proxyType: 'none',
    includeReference: false,
    ...overrides,
  };
}

/** The pos.payment.method.get_qr_code_value arguments of one scenario. */
function request(
  country: PosQrCountry,
  bank: PosQrBank,
  overrides: Partial<PosQrCodeValueRequest> = {},
): PosQrCodeValueRequest {
  const method = posQrPaymentMethodValues(country);
  return {
    paymentMethodType: method.paymentMethodType,
    qrCodeMethod: method.qrCodeMethod,
    bank,
    amount: 48,
    currency: CURRENCIES[country],
    debtorPartner: null,
    freeCommunication: 'Order 00042',
    structuredCommunication: '',
    companyCountryCode: country,
    ...overrides,
  };
}

function scenario(
  id: string,
  country: PosQrCountry,
  expected: 'failure' | 'success',
  scenarioRequest: PosQrCodeValueRequest,
  extra: { expectedValue?: string; expectedError?: string } = {},
): PosQrScenario {
  return { id, country, expected, request: scenarioRequest, ...extra };
}

/**
 * The nine Odoo test methods, in source order. The failure cases run before
 * the test fixes the missing field; the success cases repeat with valid data.
 * test_03 asserts the exact FPS payload the POS client draws.
 */
export const POS_QR_SCENARIOS: readonly PosQrScenario[] = Object.freeze([
  scenario(
    'test_01_pos_order_with_sepa_qr_payment_fail',
    'BE',
    'failure',
    request(
      'BE',
      beBank({
        accountNumber: 'SA4420000001234567891234',
        sanitizedAccountNumber: 'SA4420000001234567891234',
      }),
    ),
    { expectedError: "Can't generate a SEPA QR code with a non SEPA iban." },
  ),
  scenario('test_02_pos_order_with_sepa_qr_payment', 'BE', 'success', request('BE', beBank())),
  scenario(
    'test_01_pos_order_with_swiss_qr_payment_fail',
    'CH',
    'failure',
    request('CH', chBank()),
    { expectedError: "The debtor partner's address isn't located in Switzerland." },
  ),
  scenario(
    'test_02_pos_order_with_swiss_qr_payment',
    'CH',
    'success',
    request('CH', chBank(), { debtorPartner: swissCustomer() }),
  ),
  scenario('test_01_pos_order_with_fps_qr_payment_fail', 'HK', 'failure', request('HK', hkBank()), {
    expectedError: 'The FPS Type must be either ID, Mobile or Email to generate a FPS QR code.',
  }),
  scenario(
    'test_02_pos_order_with_emv_qr_payment',
    'HK',
    'success',
    request(
      'HK',
      hkBank({ proxyType: 'mobile', proxyValue: '+852-67891234', includeReference: true }),
    ),
  ),
  scenario(
    'test_03_pos_emv_qr_payment_value',
    'HK',
    'success',
    request(
      'HK',
      hkBank({ proxyType: 'mobile', proxyValue: '+852-67891234', includeReference: true }),
      { amount: 4.8 },
    ),
    {
      expectedValue:
        '00020101021226330012hk.com.hkicl0313+852-6789123452040000530334454034.85802HK5914company_1_data6002HK62150511Order 000426304EBF2',
    },
  ),
  scenario('test_01_pos_order_with_pix_qr_payment_fail', 'BR', 'failure', request('BR', brBank()), {
    expectedError:
      'To generate a Pix code the account identifier type for 123456789012345678 must be Email Address, Mobile Number, CPF/CNPJ (BR) or Random Key (BR).',
  }),
  scenario(
    'test_02_pos_order_with_pix_qr_payment',
    'BR',
    'success',
    request(
      'BR',
      brBank({
        proxyType: 'br_random',
        proxyValue: '71d6c6e1-64ea-4a11-9560-a10870c40ca2',
        includeReference: true,
      }),
    ),
  ),
]);
