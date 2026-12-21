import { describe, expect, test } from 'bun:test';

import {
  SE_OCR_DEFAULT_LENGTH,
  SE_OCR_MIN_LENGTH,
  SE_OCR_REFERENCE_MODELS,
  SeOcrError,
  checkSeOcrLength,
  checkSeVendorPaymentReference,
  isDecimalText,
  isValidLuhn,
  luhnCheckDigit,
  luhnChecksum,
  seOcr2,
  seOcr3,
  seOcr4,
  seOcrPartnerSource,
  seOcrReference,
  seOcrReferenceForInvoice,
  seOcrReferenceForPartner,
  seVendorDefaultReferenceWarning,
  seVendorPaymentReferenceOnchange,
} from '@odoo/addon-l10n-se';

const VENDOR_OCR_MESSAGE =
  "Vendor require OCR Number as payment reference. Payment reference isn't a valid OCR Number.";

describe('Luhn (python-stdnum semantics)', () => {
  test('checksum and validity', () => {
    expect(luhnChecksum('79927398713')).toBe(70);
    expect(isValidLuhn('79927398713')).toBe(true);
    expect(isValidLuhn('12345674')).toBe(true);
    expect(isValidLuhn('12345679')).toBe(false);
    expect(isValidLuhn('')).toBe(false);
    expect(isValidLuhn(null)).toBe(false);
    expect(isValidLuhn('1234A674')).toBe(false);
  });

  test('calc_check_digit checksums the number plus a zero', () => {
    expect(luhnCheckDigit('1234567')).toBe('4');
    expect(luhnCheckDigit('7992739871')).toBe('3');
    expect(luhnCheckDigit('')).toBe('0');
  });

  test('non-digits throw instead of Python int()', () => {
    expect(() => luhnChecksum('12A')).toThrow(TypeError);
  });
});

describe('Swedish OCR reference builders (account_move.py:12-43)', () => {
  test('OCR level 1 & 2 appends the check digit', () => {
    expect(seOcr2('1234567')).toBe('12345674');
    expect(seOcr2('42')).toBe('422');
  });

  test('OCR level 3 prefixes the first length digit', () => {
    expect(seOcr3('1234567')).toBe('123456790');
    // len 9 -> str(11)[:1] -> '1'
    expect(seOcr3('123456789')).toBe('12345678911');
  });

  test('OCR level 4 pads to the configured length', () => {
    expect(seOcr4('123', 6)).toBe('001230');
    expect(seOcr4('12345', 6)).toBe('123455');
    expect(seOcr4('12345')).toBe('123455');
    expect(seOcr4('12', 8)).toBe('00000125');
  });

  test('OCR level 4 refuses a reference longer than the setting', () => {
    expect(() => seOcr4('123456', 6)).toThrow(SeOcrError);
    try {
      seOcr4('123456', 6);
    } catch (error) {
      expect(error).toBeInstanceOf(SeOcrError);
      expect((error as SeOcrError).code).toBe('ocr_reference_too_long');
      expect((error as Error).message).toBe(
        'OCR Reference Number length is greater than allowed. Allowed length in invoice journal setting is 6.',
      );
    }
  });

  test('the model dispatch and its selection values', () => {
    expect(seOcrReference('se_ocr2', '1234567')).toBe('12345674');
    expect(seOcrReference('se_ocr3', '1234567')).toBe('123456790');
    expect(seOcrReference('se_ocr4', '123', 6)).toBe('001230');
    expect(seOcrReference('partner', '1234567')).toBe('1234567');
    expect(SE_OCR_REFERENCE_MODELS.map((model) => model.value)).toEqual([
      'se_ocr2',
      'se_ocr3',
      'se_ocr4',
    ]);
    expect(SE_OCR_REFERENCE_MODELS.map((model) => model.label)).toEqual([
      'Sweden OCR Level 1 & 2 (1255)',
      'Sweden OCR Level 3 (12658)',
      'Sweden OCR Level 4 (001271)',
    ]);
    expect(SE_OCR_DEFAULT_LENGTH).toBe(6);
    expect(SE_OCR_MIN_LENGTH).toBe(6);
  });

  test('partner source prefers a decimal ref over the id', () => {
    expect(seOcrPartnerSource({ ref: '1234567', id: 99 })).toBe('1234567');
    expect(seOcrPartnerSource({ ref: 'CUST-1', id: 99 })).toBe('99');
    expect(seOcrPartnerSource({ ref: null, id: 99 })).toBe('99');
    expect(seOcrPartnerSource({ ref: '', id: 99 })).toBe('99');
    expect(isDecimalText('123')).toBe(true);
    expect(isDecimalText('')).toBe(false);
    expect(isDecimalText('12.3')).toBe(false);
    expect(seOcrReferenceForPartner('se_ocr2', { ref: '1234567', id: 99 })).toBe('12345674');
    expect(seOcrReferenceForPartner('se_ocr2', { ref: 'CUST-1', id: 42 })).toBe('422');
    expect(seOcrReferenceForInvoice('se_ocr2', 42)).toBe('422');
    expect(seOcrReferenceForInvoice('se_ocr2', 42n)).toBe('422');
  });
});

describe('journal OCR length constraint (account_journal.py:21-25)', () => {
  test('lengths below 6 are rejected', () => {
    const message =
      'OCR Reference Number length need to be greater than 5. ' +
      'Please correct settings under invoice journal settings.';
    expect(checkSeOcrLength(5)).toBe(message);
    expect(checkSeOcrLength(0)).toBe(message);
    expect(checkSeOcrLength(6)).toBeNull();
    expect(checkSeOcrLength(12)).toBeNull();
  });
});

describe('vendor payment reference (account_move.py:64-77)', () => {
  const base = {
    paymentReference: '12345674',
    state: 'draft',
    partner: { checkVendorOcr: true },
    moveType: 'in_invoice',
    fiscalCountryCode: 'SE',
  } as const;

  test('checks only vendor bills of OCR-checking partners in a Swedish company', () => {
    expect(checkSeVendorPaymentReference(base)).toBeNull();
    expect(checkSeVendorPaymentReference({ ...base, paymentReference: '12345679' })).toBe(
      VENDOR_OCR_MESSAGE,
    );
    expect(
      checkSeVendorPaymentReference({ ...base, partner: { checkVendorOcr: false } }),
    ).toBeNull();
    expect(checkSeVendorPaymentReference({ ...base, moveType: 'out_invoice' })).toBeNull();
    expect(checkSeVendorPaymentReference({ ...base, fiscalCountryCode: 'DE' })).toBeNull();
    expect(checkSeVendorPaymentReference({ ...base, partner: null })).toBeNull();
  });

  test('a posted bill with no reference is invalid, like luhn.validate("")', () => {
    expect(
      checkSeVendorPaymentReference({ ...base, paymentReference: null, state: 'draft' }),
    ).toBeNull();
    expect(
      checkSeVendorPaymentReference({ ...base, paymentReference: null, state: 'posted' }),
    ).toBe(VENDOR_OCR_MESSAGE);
    expect(checkSeVendorPaymentReference({ ...base, paymentReference: 'ABC' })).toBe(
      VENDOR_OCR_MESSAGE,
    );
  });
});

describe('partner onchanges (account_move.py:57-62, res_partner.py:14-21)', () => {
  test('partner onchange copies the default vendor reference to a vendor bill', () => {
    expect(
      seVendorPaymentReferenceOnchange({
        partner: { defaultVendorPaymentRef: '12345674' },
        moveType: 'in_invoice',
      }),
    ).toBe('12345674');
    expect(
      seVendorPaymentReferenceOnchange({
        partner: { defaultVendorPaymentRef: '12345674' },
        moveType: 'out_invoice',
      }),
    ).toBeNull();
    expect(seVendorPaymentReferenceOnchange({ partner: null, moveType: 'in_invoice' })).toBeNull();
    expect(
      seVendorPaymentReferenceOnchange({
        partner: { defaultVendorPaymentRef: '' },
        moveType: 'in_invoice',
      }),
    ).toBeNull();
  });

  test('default vendor OCR warning', () => {
    expect(
      seVendorDefaultReferenceWarning({
        defaultVendorPaymentRef: '12345679',
        checkVendorOcr: true,
      }),
    ).toEqual({
      title: 'Warning',
      message: "Default vendor OCR number isn't a valid OCR number.",
    });
    expect(
      seVendorDefaultReferenceWarning({
        defaultVendorPaymentRef: '12345674',
        checkVendorOcr: true,
      }),
    ).toBeNull();
    expect(
      seVendorDefaultReferenceWarning({
        defaultVendorPaymentRef: '12345679',
        checkVendorOcr: false,
      }),
    ).toBeNull();
    expect(
      seVendorDefaultReferenceWarning({ defaultVendorPaymentRef: '', checkVendorOcr: true }),
    ).toBeNull();
    // Odoo compares only against "", so an unset null enters the check too.
    expect(
      seVendorDefaultReferenceWarning({ defaultVendorPaymentRef: null, checkVendorOcr: true }),
    ).not.toBeNull();
  });
});
