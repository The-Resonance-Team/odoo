import { describe, expect, test } from 'bun:test';

import {
  appendSwissQrMethod,
  checkSwissQrCode,
  displayQrBankOptions,
  isSwissCountry,
  qrDebtorCheck,
  swissQrErrorMessages,
  SWISS_QR_METHOD,
} from '@odoo/addon-l10n-ch';

const QRR = '210000000003139471430009017';
const creditor = { zip: '2000', city: 'Neuchâtel', countryCode: 'CH' };
const debtor = { zip: '1000', city: 'Lausanne', countryCode: 'CH' };

describe('country helpers (res_bank.py:58-66, 234-241)', () => {
  test('Switzerland and Liechtenstein are the QR-bill countries', () => {
    expect(isSwissCountry('CH')).toBe(true);
    expect(isSwissCountry('LI')).toBe(true);
    expect(isSwissCountry('FR')).toBe(false);
    expect(isSwissCountry(null)).toBe(false);
  });

  test('displayQrBankOptions resolves partner, bank company, then context', () => {
    expect(displayQrBankOptions({ partnerCountryCode: 'CH' })).toBe(true);
    expect(displayQrBankOptions({ partnerCountryCode: 'FR', bankCompanyCountryCode: 'CH' })).toBe(
      false,
    );
    expect(displayQrBankOptions({ bankCompanyCountryCode: 'LI' })).toBe(true);
    expect(displayQrBankOptions({ contextCompanyCountryCode: 'CH' })).toBe(true);
    expect(displayQrBankOptions({})).toBe(false);
  });

  test('qrDebtorCheck accepts only CH/LI debtors', () => {
    expect(qrDebtorCheck({ countryCode: 'CH' })).toBeNull();
    expect(qrDebtorCheck({ countryCode: 'LI' })).toBeNull();
    expect(qrDebtorCheck({ countryCode: 'FR' })).toBe(
      "The debtor partner's address isn't located in Switzerland.",
    );
    expect(qrDebtorCheck(null)).toBe("The debtor partner's address isn't located in Switzerland.");
  });
});

describe('swissQrErrorMessages (res_bank.py:243-257)', () => {
  test('no reason means no banner', () => {
    expect(swissQrErrorMessages({ accountType: 'iban', debtor, currencyName: 'CHF' })).toBeNull();
  });

  test('lists each reason under the header', () => {
    const header = 'The Swiss QR code could not be generated for the following reason(s):';
    expect(swissQrErrorMessages({ accountType: 'bank', debtor, currencyName: 'CHF' })).toBe(
      `${header}\r\nThe account type isn't QR-IBAN or IBAN.`,
    );
    expect(swissQrErrorMessages({ accountType: 'iban', debtor, currencyName: 'USD' })).toBe(
      `${header}\r\nThe currency isn't EUR nor CHF.`,
    );
    expect(
      swissQrErrorMessages({ accountType: 'bank', debtor, currencyName: 'USD' })?.split('\r\n'),
    ).toHaveLength(3);
  });

  test('the debtor reason only appears when a debtor is given', () => {
    expect(swissQrErrorMessages({ accountType: 'iban', currencyName: 'CHF' })).toBeNull();
    expect(
      swissQrErrorMessages({
        accountType: 'iban',
        debtor: { countryCode: 'FR' },
        currencyName: 'CHF',
      }),
    ).toContain("The debtor partner's address isn't located in Switzerland.");
  });
});

describe('checkSwissQrCode (res_bank.py:259-288)', () => {
  test('returns null when every check passes', () => {
    expect(
      checkSwissQrCode({ creditor, debtor, accountNumber: 'CH15 3881 5158 3845 3843 7' }),
    ).toBeNull();
  });

  test('creditor needs zip, city and country', () => {
    const message = checkSwissQrCode({
      creditor: { ...creditor, zip: '' },
      debtor,
      accountNumber: 'CH15 3881 5158 3845 3843 7',
    });
    expect(message).toContain(
      'The partner set on the bank account meant to receive the payment (CH15 3881 5158 3845 3843 7)',
    );
    expect(message).toContain(
      'must have the necessary postal address information (zip, city and country).',
    );
  });

  test('debtor address when a debtor exists', () => {
    expect(
      checkSwissQrCode({
        creditor,
        debtor: { ...debtor, city: '' },
        accountNumber: 'CH15 3881 5158 3845 3843 7',
      }),
    ).toBe(
      'The partner must have the necessary postal address information (zip, city and country).',
    );
  });

  test('a QR-IBAN needs a QR-reference', () => {
    expect(
      checkSwissQrCode({
        creditor,
        debtor,
        accountNumber: 'CH21 3080 8001 2345 6782 7',
        qrIban: 'CH21 3080 8001 2345 6782 7',
        structuredCommunication: 'RF18539007547034',
      }),
    ).toBe(
      'When using a QR-IBAN as the destination account of a QR-code, the payment reference must be a QR-reference.',
    );
    expect(
      checkSwissQrCode({
        creditor,
        debtor,
        accountNumber: 'CH21 3080 8001 2345 6782 7',
        qrIban: 'CH21 3080 8001 2345 6782 7',
        structuredCommunication: QRR,
      }),
    ).toBeNull();
  });

  test('the final debtor check also rejects a missing debtor', () => {
    expect(checkSwissQrCode({ creditor, accountNumber: 'CH15 3881 5158 3845 3843 7' })).toBe(
      "The debtor partner's address isn't located in Switzerland.",
    );
    expect(
      checkSwissQrCode({
        creditor,
        debtor: { countryCode: 'FR', zip: '1', city: 'Paris' },
        accountNumber: 'CH15 3881 5158 3845 3843 7',
      }),
    ).toBe("The debtor partner's address isn't located in Switzerland.");
  });
});

describe('appendSwissQrMethod (res_bank.py:290-293)', () => {
  test('appends the Swiss method after the base methods', () => {
    const base = [{ code: 'sepa', name: 'SEPA QR', sequence: 1 }];
    expect(appendSwissQrMethod(base)).toEqual([...base, SWISS_QR_METHOD]);
    expect(SWISS_QR_METHOD).toEqual({ code: 'ch_qr', name: 'Swiss QR bill', sequence: 10 });
  });
});
