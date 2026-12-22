import { describe, expect, test } from 'bun:test';

import {
  SK_QR_MAX_BENEFICIARY_NAME,
  SK_QR_MAX_PAYMENT_NOTE,
  base32hexDecode,
  base32hexEncode,
  crc32,
  formatSkQrAmount,
  sanitizeAccountNumber,
  skPayBySquareDueDate,
  skPayBySquarePaymentData,
  skPayBySquareVariableSymbol,
  skQrDueDateContext,
} from '@odoo/addon-l10n-sk';

import { EUR, ODOO_QR_VECTORS, bank, fields, invoice } from './helpers/pay-by-square-fixtures';

describe('PAY by square data model (l10n_sk res_bank.py:47-86)', () => {
  test('builds the invoicing vector of the Odoo test', () => {
    const data = fields(skPayBySquarePaymentData(invoice()));
    expect(data).toHaveLength(19);
    expect(data).toEqual([
      '',
      '1',
      '1',
      '123.45',
      'EUR',
      '20260214',
      '202600042', // variable symbol: digits of the payment reference
      '',
      '',
      '',
      'INV/2026/00042', // payment note
      '1',
      'SK7283300000009111111118',
      'FIOZSKBAXXX',
      '0',
      '0',
      'SK Company',
      '',
      '',
    ]);
  });

  test('replaces a tab inside free text so fields cannot shift', () => {
    const data = fields(
      skPayBySquarePaymentData(
        invoice({
          bank: bank({ holderName: 'Fo\to' }),
          freeCommunication: 'INV\t00042',
          structuredCommunication: 'INV\t00042',
        }),
      ),
    );
    expect(data).toHaveLength(19);
    expect(data[10]).toBe('INV 00042');
    expect(data[16]).toBe('Fo o');
  });

  test('structured communication wins over free communication', () => {
    const data = fields(
      skPayBySquarePaymentData(
        invoice({ freeCommunication: 'free', structuredCommunication: 'str' }),
      ),
    );
    expect(data[10]).toBe('str');
    expect(data[6]).toBe('');
  });

  test('the due date is optional and comes from the context value', () => {
    expect(fields(skPayBySquarePaymentData(invoice({ dueDate: null })))[5]).toBe('');
    expect(skQrDueDateContext('2026-02-14')).toEqual({ invoice_date_due: '2026-02-14' });
    expect(skQrDueDateContext(null)).toEqual({ invoice_date_due: null });
  });

  test('truncates the note and the beneficiary name at the data-model limits', () => {
    const longHolder = 'ž'.repeat(SK_QR_MAX_BENEFICIARY_NAME + 10);
    const longNote = 'a'.repeat(SK_QR_MAX_PAYMENT_NOTE + 10);
    const data = fields(
      skPayBySquarePaymentData(
        invoice({
          bank: bank({ holderName: longHolder }),
          freeCommunication: longNote,
          structuredCommunication: null,
        }),
      ),
    );
    expect(data[10]).toHaveLength(SK_QR_MAX_PAYMENT_NOTE);
    expect([...(data[16] as string)]).toHaveLength(SK_QR_MAX_BENEFICIARY_NAME);
  });

  test('builds the minimal reference data model exactly', () => {
    // ODOO_QR_VECTORS[0]: amount, IBAN and due date only, no BIC, no names.
    const data = skPayBySquarePaymentData({
      bank: bank({
        holderName: null,
        partnerName: null,
        bankBic: null,
        accountNumber: 'SK7700000000000000000000',
      }),
      amount: 1,
      currency: EUR,
      dueDate: '2020-07-05',
      freeCommunication: null,
      structuredCommunication: null,
    });
    expect(data).toBe(ODOO_QR_VECTORS[0]?.[0]);
  });

  test('holder name wins over partner name', () => {
    expect(
      fields(skPayBySquarePaymentData(invoice({ bank: bank({ holderName: 'Holder' }) })))[16],
    ).toBe('Holder');
    expect(
      fields(
        skPayBySquarePaymentData(invoice({ bank: bank({ holderName: null, partnerName: null }) })),
      )[16],
    ).toBe('');
  });
});

describe('PAY by square helpers', () => {
  test('variable symbol keeps the last ten digits', () => {
    expect(skPayBySquareVariableSymbol('INV/2026/00042')).toBe('202600042');
    expect(skPayBySquareVariableSymbol('123456789012345')).toBe('6789012345');
    expect(skPayBySquareVariableSymbol('no digits')).toBe('');
  });

  test('due date formats as YYYYMMDD', () => {
    expect(skPayBySquareDueDate('2026-02-14')).toBe('20260214');
    expect(skPayBySquareDueDate('2026-02-14 23:59:59')).toBe('20260214');
    expect(skPayBySquareDueDate(new Date(2026, 1, 14))).toBe('20260214');
    expect(skPayBySquareDueDate(null)).toBe('');
    expect(() => skPayBySquareDueDate('14/02/2026')).toThrow(TypeError);
  });

  test('amounts use currency rounding then the currency decimal places', () => {
    expect(formatSkQrAmount(123.45, EUR)).toBe('123.45');
    expect(formatSkQrAmount(1, EUR)).toBe('1.00');
    expect(formatSkQrAmount(0, EUR)).toBe('0.00');
    expect(formatSkQrAmount(-0.001, EUR)).toBe('0.00');
    expect(formatSkQrAmount(-123.45, EUR)).toBe('-123.45');
    expect(formatSkQrAmount(2.675, EUR)).toBe('2.68');
    expect(formatSkQrAmount(1234.5, { ...EUR, decimalPlaces: 0, rounding: 1 })).toBe('1235');
  });

  test('sanitizes the account number like base', () => {
    expect(sanitizeAccountNumber('SK72 8330-0000/0091')).toBe('SK72833000000091');
    expect(sanitizeAccountNumber(null)).toBeNull();
  });

  test('encodes base32hex and CRC-32 as the Python primitives', () => {
    // RFC 4648 test vectors for base32hex.
    expect(base32hexEncode(new TextEncoder().encode(''))).toBe('');
    expect(base32hexEncode(new TextEncoder().encode('f'))).toBe('CO======');
    expect(base32hexEncode(new TextEncoder().encode('foobar'))).toBe('CPNMUOJ1E8======');
    expect(new TextDecoder().decode(base32hexDecode('CPNMUOJ1E8'))).toBe('foobar');
    expect(base32hexDecode('cpnmuoj1e8======')).toEqual(base32hexDecode('CPNMUOJ1E8'));
    expect(crc32(new TextEncoder().encode(''))).toBe(0);
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });
});
