import { describe, expect, test } from 'bun:test';

import {
  availableCzkQrMethods,
  buildCzkQrPayload,
  czkQrCodeGenerationParams,
  czQrErrorMessages,
  czQrInvoiceSearchDomain,
  pythonFloatRepr,
  sanitizeBankAccountNumber,
  type CzkQrInput,
} from '@odoo/addon-l10n-cz';

// Ported from odoo-old/addons/l10n_cz/tests/test_cz_qr.py (Odoo 20 @
// 67611077d3ee). Odoo builds these through the ORM; the rewrite calls the
// pure functions with the same field values.
const IBAN = 'CZ6508000000192000145399';

function qrInput(overrides: Partial<CzkQrInput> = {}): CzkQrInput {
  return {
    accountNumber: IBAN,
    amount: 100.0,
    currencyName: 'CZK',
    invoice: { name: 'INV/2026/0001', invoiceDateDue: '2026-06-02' },
    freeCommunication: 'INV/2026/0001',
    holderName: 'CZ Company',
    partnerName: 'CZ Company partner',
    ...overrides,
  };
}

describe('CZK QR payload (test_cz_qr_vals, test file:72-97)', () => {
  test('the Odoo expected SPD string', () => {
    expect(buildCzkQrPayload(qrInput())).toBe(
      'SPD*1.0*ACC:CZ6508000000192000145399*AM:100.0*CC:CZK*DT:20260602*' +
        'MSG:INV/2026/0001*RN:CZ Company*PT:IP*X-VS:20260001*',
    );
  });

  test('holder name falls back to the partner name', () => {
    expect(buildCzkQrPayload(qrInput({ holderName: null }))).toContain('RN:CZ Company partner*');
  });

  test('falsy values are omitted, like the dict comprehension in Odoo', () => {
    expect(
      buildCzkQrPayload(
        qrInput({
          amount: 0,
          invoice: null,
          freeCommunication: null,
          holderName: null,
          partnerName: 'Jan Novák',
        }),
      ),
    ).toBe(`SPD*1.0*ACC:${IBAN}*CC:CZK*RN:Jan Novák*PT:IP*`);
  });

  test('MSG is cut at 60 and RN at 35 code points', () => {
    const payload = buildCzkQrPayload(
      qrInput({ freeCommunication: 'x'.repeat(61), holderName: 'y'.repeat(36) }),
    );
    expect(payload).toContain(`MSG:${'x'.repeat(60)}*`);
    expect(payload).toContain(`RN:${'y'.repeat(35)}*`);
  });

  test('the amount keeps Python float repr, and the account is sanitized', () => {
    expect(
      buildCzkQrPayload(qrInput({ accountNumber: 'cz65 0800 0000 1920 0014 5399', amount: 100.5 })),
    ).toContain(`ACC:${IBAN}*AM:100.5*`);
  });

  test('an all-empty payload keeps the SPD wrapper', () => {
    expect(
      buildCzkQrPayload(
        qrInput({
          accountNumber: null,
          amount: 0,
          currencyName: '',
          invoice: null,
          freeCommunication: null,
          holderName: null,
          partnerName: null,
        }),
      ),
    ).toBe('SPD*1.0*PT:IP*');
  });

  test('generation params are the QR values with no quiet zone', () => {
    expect(czkQrCodeGenerationParams(qrInput())).toEqual({
      barcodeType: 'QR',
      quiet: 0,
      width: 128,
      height: 128,
      value: buildCzkQrPayload(qrInput()) as string,
    });
  });
});

describe('CZK QR error messages (test_cz_qr_code_generation, test file:37-60)', () => {
  test('all three messages, in Odoo order, joined with CRLF', () => {
    expect(
      czQrErrorMessages({
        currencyIsCzk: false,
        accountType: 'bank',
        sanitizedAccountNumber: null,
      }),
    ).toBe(
      'The bank account currency must be CZK to generate the QR code.\r\n' +
        'The bank account type must be IBAN to generate the QR code.\r\n' +
        'An IBAN account number is required to generate the QR code.',
    );
  });

  test('one message when only the currency is wrong', () => {
    expect(
      czQrErrorMessages({
        currencyIsCzk: false,
        accountType: 'iban',
        sanitizedAccountNumber: IBAN,
      }),
    ).toBe('The bank account currency must be CZK to generate the QR code.');
  });

  test('null when every check passes', () => {
    expect(
      czQrErrorMessages({ currencyIsCzk: true, accountType: 'iban', sanitizedAccountNumber: IBAN }),
    ).toBeNull();
  });
});

describe('CZK QR methods and search domain', () => {
  test('the method is appended with priority 50', () => {
    expect(availableCzkQrMethods([['sct_qr', 'SEPA', 20]])).toEqual([
      ['sct_qr', 'SEPA', 20],
      ['czk_qr', 'CZK QR', 50],
    ]);
  });

  test('the invoice domain is the OR on payment reference and name', () => {
    expect(czQrInvoiceSearchDomain('INV/1')).toEqual([
      '|',
      ['payment_reference', '=', 'INV/1'],
      ['name', '=', 'INV/1'],
    ]);
    expect(czQrInvoiceSearchDomain(null)).toEqual([
      '|',
      ['payment_reference', '=', ''],
      ['name', '=', ''],
    ]);
  });
});

describe('helper semantics', () => {
  test('account sanitization removes non-word characters and uppercases', () => {
    expect(sanitizeBankAccountNumber('cz65 0800 0000 1920 0014 5399')).toBe(IBAN);
    expect(sanitizeBankAccountNumber('123-456/789')).toBe('123456789');
    expect(sanitizeBankAccountNumber(null)).toBeNull();
    expect(sanitizeBankAccountNumber('')).toBeNull();
  });

  test('pythonFloatRepr matches CPython repr', () => {
    expect(pythonFloatRepr(100)).toBe('100.0');
    expect(pythonFloatRepr(100.5)).toBe('100.5');
    expect(pythonFloatRepr(0.1)).toBe('0.1');
    expect(pythonFloatRepr(0)).toBe('0.0');
    expect(pythonFloatRepr(-0)).toBe('-0.0');
    expect(pythonFloatRepr(1e16)).toBe('1e+16');
    expect(pythonFloatRepr(1e-5)).toBe('1e-05');
    expect(pythonFloatRepr(Number.NaN)).toBe('nan');
  });
});
