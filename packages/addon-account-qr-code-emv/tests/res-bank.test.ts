import { describe, expect, test } from 'bun:test';

import {
  checkForQrCodeErrors,
  getAvailableQrMethods,
  getErrorMessagesForQr,
  getQrCodeGenerationParams,
  getQrCodeValsList,
  getQrVals,
  merchantCity,
  merchantName,
  removeAccents,
  sanitizeComment,
  type EmvBank,
  type EmvQrInput,
} from '@odoo/addon-account-qr-code-emv';

const EUR = { name: 'EUR', rounding: 0.01 };

function bank(overrides: Partial<EmvBank> = {}): EmvBank {
  return {
    countryCode: 'BE',
    accountNumber: 'BE15001559627230',
    partner: { name: 'company_1_data', city: 'Brussels' },
    includeReference: false,
    proxyType: 'none',
    proxyValue: '660704060000129',
    ...overrides,
  };
}

function qrInput(
  overrides: Partial<EmvQrInput & { qrMethod: string }> = {},
): EmvQrInput & { qrMethod: string } {
  return {
    qrMethod: 'emv_qr',
    bank: bank(),
    amount: 100,
    currency: EUR,
    ...overrides,
  };
}

// The l10n_vn test file exercises the base helpers on top of the EMV builder;
// account_qr_code_emv itself has no tests/, so these expectations are derived
// from res_bank.py (Odoo 20 @ 67611077d3ee) unless a case is cited.
describe('_remove_accents (res_bank.py:37-39)', () => {
  test('folds accents and the d/D with stroke (l10n_vn test file:104-107)', () => {
    expect(removeAccents('áÁéÉóÓíÍúÚýÝđĐ')).toBe('aAeEoOiIuUyYdD');
  });

  test('keeps unaccented text', () => {
    expect(removeAccents('company_1_data')).toBe('company_1_data');
  });
});

describe('merchant name and city (:92-94)', () => {
  test('name falls back to NA and is cut at 25 code points', () => {
    expect(merchantName(null)).toBe('NA');
    expect(merchantName('')).toBe('NA');
    expect(merchantName('company_1_data')).toBe('company_1_data');
    expect(merchantName('x'.repeat(30))).toBe('x'.repeat(25));
    expect(merchantName('đơn hàng')).toBe('don hang');
  });

  test('city is empty when unset and cut at 15 code points', () => {
    expect(merchantCity(null)).toBe('');
    expect(merchantCity('Brussels')).toBe('Brussels');
    expect(merchantCity('y'.repeat(20))).toBe('y'.repeat(15));
  });
});

describe('comment sanitizing (:95-96)', () => {
  test('keeps only the allowed characters after folding accents', () => {
    expect(sanitizeComment('A@B#C&D+E/F-G.H_I J')).toBe('A@B#C&D+E/F-G.H_I J');
    expect(sanitizeComment('Hello, Wörld! (test)')).toBe('Hello World test');
  });

  test('structured communication wins over free communication', () => {
    const fields = getQrCodeValsList(
      qrInput({ freeCommunication: 'FREE', structuredCommunication: 'STRUCT/1' }),
    );
    expect(fields.at(-1)).toEqual([62, null]);
    const withReference = getQrCodeValsList(
      qrInput({
        bank: bank({ includeReference: true }),
        freeCommunication: 'FREE',
        structuredCommunication: 'STRUCT/1',
        getAdditionalDataField: (comment) => comment,
      }),
    );
    expect(withReference.at(-1)).toEqual([62, 'STRUCT/1']);
  });
});

describe('_get_qr_code_vals_list (:85-109)', () => {
  test('the ordered fields with the default hooks', () => {
    expect(getQrCodeValsList(qrInput())).toEqual([
      [0, '01'],
      [1, '12'],
      [null, null],
      [52, '0000'],
      [53, '978'],
      [54, 100],
      [58, 'BE'],
      [59, 'company_1_data'],
      [60, 'Brussels'],
      [62, null],
    ]);
  });

  test('a zero amount at the currency rounding is omitted', () => {
    const field = getQrCodeValsList(qrInput({ amount: 0.001 })).find(([tag]) => tag === 54);
    expect(field).toEqual([54, null]);
  });

  test('an integral amount loses its decimal part, a fractional one keeps it', () => {
    expect(getQrCodeValsList(qrInput({ amount: 100.0 })).find(([tag]) => tag === 54)).toEqual([
      54, 100,
    ]);
    expect(getQrCodeValsList(qrInput({ amount: 100.5 })).find(([tag]) => tag === 54)).toEqual([
      54, 100.5,
    ]);
  });

  test('merchant account information and category code are hooks', () => {
    const fields = getQrCodeValsList(
      qrInput({ merchantAccountInfo: [38, '0010A000000727'], merchantCategoryCode: '5411' }),
    );
    expect(fields[2]).toEqual([38, '0010A000000727']);
    expect(fields[3]).toEqual([52, '5411']);
  });

  test('the additional data field hook only runs with include_reference', () => {
    let calls = 0;
    const hook = (comment: string) => {
      calls += 1;
      return '08' + comment;
    };
    expect(getQrCodeValsList(qrInput({ getAdditionalDataField: hook })).at(-1)).toEqual([62, null]);
    expect(calls).toBe(0);
    expect(
      getQrCodeValsList(
        qrInput({ bank: bank({ includeReference: true }), getAdditionalDataField: hook }),
      ).at(-1),
    ).toEqual([62, '08']);
    expect(calls).toBe(1);
  });
});

describe('_get_qr_vals (:111-120)', () => {
  test('serializes the fields, the CRC placeholder and the uppercase CRC', () => {
    expect(getQrVals(qrInput())).toBe(
      '00020101021252040000530397854031005802BE5914company_1_data6008Brussels630421BD',
    );
  });

  test('another method returns null so the caller falls back to the next addon', () => {
    expect(getQrVals(qrInput({ qrMethod: 'sct_qr' }))).toBeNull();
  });
});

describe('_get_qr_code_generation_params (:122-132)', () => {
  test('the barcode values for EMV', () => {
    expect(getQrCodeGenerationParams(qrInput())).toEqual({
      barcodeType: 'QR',
      quiet: 0,
      width: 128,
      height: 128,
      humanreadable: 1,
      value: '00020101021252040000530397854031005802BE5914company_1_data6008Brussels630421BD',
    });
  });

  test('another method returns null', () => {
    expect(getQrCodeGenerationParams(qrInput({ qrMethod: 'sct_qr' }))).toBeNull();
  });
});

describe('_check_for_qr_code_errors (:134-144)', () => {
  test('the checks run in Odoo order', () => {
    expect(
      checkForQrCodeErrors({
        qrMethod: 'emv_qr',
        bank: bank({ partner: { name: 'x', city: null } }),
      }),
    ).toBe('Missing Merchant City.');
    expect(checkForQrCodeErrors({ qrMethod: 'emv_qr', bank: bank({ proxyType: null }) })).toBe(
      'Missing Account Identifier Type.',
    );
    expect(checkForQrCodeErrors({ qrMethod: 'emv_qr', bank: bank({ proxyValue: null }) })).toBe(
      'Missing Identifier Value.',
    );
    expect(checkForQrCodeErrors({ qrMethod: 'emv_qr', bank: bank() })).toBeNull();
  });

  test('the merchant account check fires only when the hook returns None', () => {
    expect(
      checkForQrCodeErrors({ qrMethod: 'emv_qr', bank: bank(), merchantAccountInfo: null }),
    ).toBe('Missing Merchant Account Information.');
    // The base hook returns (None, None), a truthy tuple.
    expect(
      checkForQrCodeErrors({ qrMethod: 'emv_qr', bank: bank(), merchantAccountInfo: [null, null] }),
    ).toBeNull();
  });

  test('another method returns null', () => {
    expect(checkForQrCodeErrors({ qrMethod: 'sct_qr', bank: bank({ partner: null }) })).toBeNull();
  });
});

describe('_get_available_qr_methods (:146-151)', () => {
  test('the EMV method is appended with priority 30', () => {
    expect(getAvailableQrMethods([['sct_qr', 'SEPA Credit Transfer QR', 20]])).toEqual([
      ['sct_qr', 'SEPA Credit Transfer QR', 20],
      ['emv_qr', 'EMV Merchant-Presented QR-code', 30],
    ]);
  });

  test('a localization name replaces the default label', () => {
    expect(getAvailableQrMethods([], 'VietQR Code')).toEqual([['emv_qr', 'VietQR Code', 30]]);
  });
});

describe('_get_error_messages_for_qr (:153-158)', () => {
  test('requires a bank account', () => {
    expect(getErrorMessagesForQr('emv_qr', null)).toBe(
      'A bank account is required for EMV QR Code generation.',
    );
  });

  test('reports the account country when no localization claims it', () => {
    expect(getErrorMessagesForQr('emv_qr', bank())).toBe(
      'No EMV QR Code is available for the country of the account BE15001559627230.',
    );
    expect(getErrorMessagesForQr('emv_qr', bank({ accountNumber: null }))).toBe(
      'No EMV QR Code is available for the country of the account False.',
    );
  });

  test('another method returns null', () => {
    expect(getErrorMessagesForQr('sct_qr', bank())).toBeNull();
  });
});
