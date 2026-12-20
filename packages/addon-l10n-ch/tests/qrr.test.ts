import { describe, expect, test } from 'bun:test';

import {
  computeQrrNumber,
  getQrrNumber,
  isSwissPaymentReferenceValid,
  paymentReferenceWarning,
  processSaleOrderReference,
  QRR_NUMBER_LENGTH,
  spaceQrrReference,
  spaceScorReference,
  SWISS_INVOICE_REFERENCE_MODEL,
  SWISS_PAYMENT_REFERENCE_WARNING,
} from '@odoo/addon-l10n-ch';

const QR_IBAN = 'CH21 3080 8001 2345 6782 7';
const QRR = '210000000003139471430009017';

describe('computeQrrNumber (account_invoice.py:61-68)', () => {
  test('pads to 26 digits and appends the mod10r digit', () => {
    expect(computeQrrNumber('00000000000000001234567890')).toBe('000000000000000012345678903');
    expect(QRR_NUMBER_LENGTH).toBe(27);
  });

  test('keeps only the last 26 characters', () => {
    // test_gen_qrr_reference.py:87-101: INV/123456789012345678901234567890.
    expect(computeQrrNumber('123456789012345678901234567890')).toBe('567890123456789012345678901');
  });
});

describe('getQrrNumber (account_invoice.py:45-59)', () => {
  test('uses the digits of the invoice name when a QR-IBAN is set', () => {
    // test_gen_qrr_reference.py:73-86: INV/01234567890.
    expect(getQrrNumber({ qrIban: QR_IBAN, name: 'INV/01234567890' })).toBe(
      '000000000000000012345678903',
    );
  });

  test('needs both a QR-IBAN and a name', () => {
    expect(getQrrNumber({ qrIban: null, name: 'INV/01234567890' })).toBeNull();
    expect(getQrrNumber({ qrIban: QR_IBAN, name: null })).toBeNull();
  });
});

describe('reference spacing (account_invoice.py:85-101)', () => {
  test('QRR is grouped by five from the right, with a trailing space', () => {
    expect(spaceQrrReference('000000000000000012345678903')).toBe(
      '00 00000 00000 00001 23456 78903 ',
    );
    expect(spaceQrrReference('123')).toBe('123 ');
  });

  test('SCOR is grouped by four from the left, without a trailing space', () => {
    expect(spaceScorReference('RF18539007547034')).toBe('RF18 5390 0754 7034');
    expect(spaceScorReference('RF712348231')).toBe('RF71 2348 231');
  });
});

describe('isSwissPaymentReferenceValid (account_payment.py:24-36)', () => {
  test('accepts spaces and requires the mod10r check', () => {
    expect(isSwissPaymentReferenceValid(QRR)).toBe(true);
    expect(isSwissPaymentReferenceValid('21 00000 00003 13947 14300 09017')).toBe(true);
    expect(isSwissPaymentReferenceValid('000000000000000000000012371')).toBe(true);
    expect(isSwissPaymentReferenceValid('210000000003139471430009018')).toBe(false);
    expect(isSwissPaymentReferenceValid('12345')).toBe(false);
    expect(isSwissPaymentReferenceValid('21 00000 00003 13947 14300 09017x')).toBe(false);
    expect(isSwissPaymentReferenceValid(null)).toBe(false);
  });
});

describe('paymentReferenceWarning (account_payment.py:14-22)', () => {
  const base = {
    paymentType: 'outbound',
    partnerCountryCode: 'CH',
    qrIban: QR_IBAN,
    memo: 'not a reference',
  };

  test('warns for an outbound QR-IBAN payment with a bad reference', () => {
    expect(paymentReferenceWarning(base)).toBe(SWISS_PAYMENT_REFERENCE_WARNING);
  });

  test('no warning when the reference is valid or the case does not apply', () => {
    expect(paymentReferenceWarning({ ...base, memo: QRR })).toBeNull();
    expect(paymentReferenceWarning({ ...base, paymentType: 'inbound' })).toBeNull();
    expect(paymentReferenceWarning({ ...base, partnerCountryCode: 'FR' })).toBeNull();
    expect(paymentReferenceWarning({ ...base, qrIban: null })).toBeNull();
  });
});

describe('processSaleOrderReference (account_journal.py:14-23)', () => {
  test('with the Swiss model, letters become code points and the result is a QRR', () => {
    expect(processSaleOrderReference('S00001', 'ch')).toBe('000000000000000000083000014');
    expect(SWISS_INVOICE_REFERENCE_MODEL.label).toBe(
      'Switzerland (12 34560 00103 88500 1000 19188)',
    );
  });

  test('other models keep the base behavior, which is not ported', () => {
    expect(processSaleOrderReference('S00001', 'odoo')).toBe('S00001');
    expect(processSaleOrderReference('S00001')).toBe('S00001');
  });
});
