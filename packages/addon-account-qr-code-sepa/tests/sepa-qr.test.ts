import { describe, expect, test } from 'bun:test';

import {
  checkSepaQrCodeErrors,
  floatRepr,
  getAvailableSepaQrMethods,
  getSepaErrorMessages,
  getSepaQrCodeGenerationParams,
  getSepaQrVals,
  type SepaBank,
  type SepaCurrency,
  type SepaQrInput,
} from '@odoo/addon-account-qr-code-sepa';

const EUR: SepaCurrency = { name: 'EUR', rounding: 0.01, decimalPlaces: 2 };
const USD: SepaCurrency = { name: 'USD', rounding: 0.01, decimalPlaces: 2 };

function bank(overrides: Partial<SepaBank> = {}): SepaBank {
  return {
    bankBic: null,
    holderName: null,
    partnerName: 'company_1_data',
    sanitizedAccountNumber: 'BE15001559627230',
    accountType: 'iban',
    ...overrides,
  };
}

function qrInput(overrides: Partial<SepaQrInput> = {}): SepaQrInput {
  return {
    qrMethod: 'sct_qr',
    bank: bank(),
    amount: 100,
    currency: EUR,
    ...overrides,
  };
}

// Cases from odoo-old/addons/account_qr_code_sepa/tests/test_sepa_qr.py
// (Odoo 20 @ 67611077d3ee) where they are pure; the rest come from
// models/res_bank.py.
describe('_get_qr_vals (res_bank.py:11-36)', () => {
  test('a free communication stays unstructured (test file:83-113)', () => {
    expect(
      getSepaQrVals(
        qrInput({
          freeCommunication: 'A free communication',
          structuredCommunication: 'A free communication',
        }),
      ),
    ).toEqual([
      'BCD',
      '002',
      '1',
      'SCT',
      '',
      'company_1_data',
      'BE15001559627230',
      'EUR100.00',
      '',
      '',
      'A free communication',
      '',
    ]);
  });

  test('a valid structured communication is sanitized and replaces the comment (test file:115-138)', () => {
    expect(
      getSepaQrVals(
        qrInput({
          freeCommunication: ' 5 000 0567 89012345 ',
          structuredCommunication: ' 5 000 0567 89012345 ',
        }),
      ),
    ).toEqual([
      'BCD',
      '002',
      '1',
      'SCT',
      '',
      'company_1_data',
      'BE15001559627230',
      'EUR100.00',
      '',
      '5000056789012345',
      '',
      '',
    ]);
  });

  test('the BIC, holder name and account number fill their lines', () => {
    const vals = getSepaQrVals(
      qrInput({
        bank: bank({
          bankBic: 'GEBABEBB',
          holderName: 'Holder',
          sanitizedAccountNumber: 'BE68539007547034',
        }),
      }),
    ) as string[];
    expect(vals[4]).toBe('GEBABEBB');
    expect(vals[5]).toBe('Holder');
    expect(vals[6]).toBe('BE68539007547034');
  });

  test('the holder name falls back to the partner name and is cut at 71 code points', () => {
    expect(
      (getSepaQrVals(qrInput({ bank: bank({ partnerName: 'p'.repeat(80) }) })) as string[])[5],
    ).toBe('p'.repeat(71));
  });

  test('the free comment is cut at 141 code points', () => {
    const vals = getSepaQrVals(qrInput({ freeCommunication: 'c'.repeat(150) })) as string[];
    expect(vals[10]).toBe('c'.repeat(141));
  });

  test('another method returns null so the caller falls back to the next addon', () => {
    expect(getSepaQrVals(qrInput({ qrMethod: 'emv_qr' }))).toBeNull();
  });
});

describe('float_repr (odoo/tools/float_utils.py:313-330)', () => {
  test('fixed fractional digits', () => {
    expect(floatRepr(100, 2)).toBe('100.00');
    expect(floatRepr(100.5, 2)).toBe('100.50');
    expect(floatRepr(123456789.1234, 2)).toBe('123456789.12');
  });

  test('a value zero at the precision becomes 0.0', () => {
    expect(floatRepr(0.001, 2)).toBe('0.00');
    expect(floatRepr(-0.001, 2)).toBe('0.00');
  });
});

describe('_get_qr_code_generation_params (res_bank.py:38-48)', () => {
  test('the barcode values join the 12 lines with a newline', () => {
    const params = getSepaQrCodeGenerationParams(qrInput());
    expect(params).toEqual({
      barcodeType: 'QR',
      quiet: 0,
      width: 128,
      height: 128,
      humanreadable: 1,
      value: [
        'BCD',
        '002',
        '1',
        'SCT',
        '',
        'company_1_data',
        'BE15001559627230',
        'EUR100.00',
        '',
        '',
        '',
        '',
      ].join('\n'),
    });
  });

  test('another method returns null', () => {
    expect(getSepaQrCodeGenerationParams(qrInput({ qrMethod: 'emv_qr' }))).toBeNull();
  });
});

describe('_get_error_messages_for_qr (res_bank.py:50-67)', () => {
  const sepaZone = ['BE', 'NL', 'DE', 'FI', 'AX'];

  test('a SEPA IBAN in EUR has no error', () => {
    expect(
      getSepaErrorMessages({
        qrMethod: 'sct_qr',
        bank: bank(),
        currency: EUR,
        sepaZoneCountryCodes: sepaZone,
      }),
    ).toBeNull();
  });

  test('another currency is rejected (test file:57-61)', () => {
    expect(
      getSepaErrorMessages({
        qrMethod: 'sct_qr',
        bank: bank(),
        currency: USD,
        sepaZoneCountryCodes: sepaZone,
      }),
    ).toBe("Can't generate a SEPA QR Code with the USD currency.");
  });

  test('a non-IBAN account is rejected', () => {
    expect(
      getSepaErrorMessages({
        qrMethod: 'sct_qr',
        bank: bank({ accountType: 'bank' }),
        currency: EUR,
        sepaZoneCountryCodes: sepaZone,
      }),
    ).toBe("Can't generate a SEPA QR code if the account type isn't IBAN.");
  });

  test('a non-SEPA IBAN is rejected (test file:52-55)', () => {
    expect(
      getSepaErrorMessages({
        qrMethod: 'sct_qr',
        bank: bank({ sanitizedAccountNumber: 'SA4420000001234567891234' }),
        currency: EUR,
        sepaZoneCountryCodes: sepaZone,
      }),
    ).toBe("Can't generate a SEPA QR code with a non SEPA iban.");
  });

  test('AX is in the SEPA zone but not an IBAN prefix', () => {
    expect(
      getSepaErrorMessages({
        qrMethod: 'sct_qr',
        bank: bank({ sanitizedAccountNumber: 'AX123456789' }),
        currency: EUR,
        sepaZoneCountryCodes: sepaZone,
      }),
    ).toBe("Can't generate a SEPA QR code with a non SEPA iban.");
  });

  test('the messages are joined with CRLF in Odoo order', () => {
    expect(
      getSepaErrorMessages({
        qrMethod: 'sct_qr',
        bank: bank({ accountType: 'bank', sanitizedAccountNumber: 'SA44' }),
        currency: USD,
        sepaZoneCountryCodes: sepaZone,
      }),
    ).toBe(
      [
        "Can't generate a SEPA QR Code with the USD currency.",
        "Can't generate a SEPA QR code if the account type isn't IBAN.",
        "Can't generate a SEPA QR code with a non SEPA iban.",
      ].join('\r\n'),
    );
  });

  test('another method returns null', () => {
    expect(
      getSepaErrorMessages({
        qrMethod: 'emv_qr',
        bank: bank(),
        currency: USD,
        sepaZoneCountryCodes: [],
      }),
    ).toBeNull();
  });
});

describe('_check_for_qr_code_errors (res_bank.py:69-74)', () => {
  test('a holder or partner name is required', () => {
    expect(checkSepaQrCodeErrors({ qrMethod: 'sct_qr', bank: bank({ partnerName: null }) })).toBe(
      'The account receiving the payment must have an account holder name or partner name set.',
    );
    expect(
      checkSepaQrCodeErrors({
        qrMethod: 'sct_qr',
        bank: bank({ holderName: 'Holder', partnerName: null }),
      }),
    ).toBeNull();
    expect(checkSepaQrCodeErrors({ qrMethod: 'sct_qr', bank: bank() })).toBeNull();
  });

  test('another method returns null', () => {
    expect(
      checkSepaQrCodeErrors({ qrMethod: 'emv_qr', bank: bank({ partnerName: null }) }),
    ).toBeNull();
  });
});

describe('_get_available_qr_methods (res_bank.py:76-80)', () => {
  test('the SEPA method is appended with priority 20', () => {
    expect(getAvailableSepaQrMethods([['emv_qr', 'EMV', 30]])).toEqual([
      ['emv_qr', 'EMV', 30],
      ['sct_qr', 'SEPA Credit Transfer QR', 20],
    ]);
  });
});
