import { describe, expect, test } from 'bun:test';

import { BarcodeError, checkBarcodeEncoding, getBarcodeCheckDigit } from '../index';

// Odoo 20 source: odoo-old/odoo/tools/barcode.py
//   get_barcode_check_digit :50-72
//   check_barcode_encoding  :75-93
// Odoo test cases are transcribed through the barcode tests:
//   addons/barcodes/tests/test_barcode_nomenclature.py
//   test_barcode_nomenclature_parse_barcode_ean8_01 (EAN-8 check digits).

describe('getBarcodeCheckDigit', () => {
  test('a valid EAN-8 barcode yields its last digit', () => {
    // test_barcode_nomenclature_parse_barcode_ean8_01: '12345670' passes.
    expect(getBarcodeCheckDigit('12345670')).toBe(0);
    expect(getBarcodeCheckDigit('02003405')).toBe(5);
  });

  test('a valid EAN-13 barcode yields its last digit', () => {
    // test_barcode_nomenclature_parse_barcode_ean13_01: '1020034051259'.
    expect(getBarcodeCheckDigit('1020034051259')).toBe(9);
  });

  test('a zero barcode yields zero', () => {
    expect(getBarcodeCheckDigit('00000000')).toBe(0);
  });

  test('a non-numeric barcode raises a typed error', () => {
    // Odoo raises ValueError from int(digit); the port raises BarcodeError.
    expect(() => getBarcodeCheckDigit('12a4')).toThrow(BarcodeError);
  });
});

describe('checkBarcodeEncoding', () => {
  test('any always matches', () => {
    expect(checkBarcodeEncoding('not a barcode', 'any')).toBe(true);
  });

  test('EAN-8 checks length, digits and the check digit', () => {
    // test_barcode_nomenclature_parse_barcode_ean8_01.
    expect(checkBarcodeEncoding('12345670', 'ean8')).toBe(true);
    expect(checkBarcodeEncoding('02003405', 'ean8')).toBe(true);
    expect(checkBarcodeEncoding('0002', 'ean8')).toBe(false);
    expect(checkBarcodeEncoding('12345678', 'ean8')).toBe(false);
  });

  test('EAN-13 checks length, digits and the check digit', () => {
    // test_barcode_nomenclature_parse_barcode_ean13_01.
    expect(checkBarcodeEncoding('1020034051259', 'ean13')).toBe(true);
    expect(checkBarcodeEncoding('1020034051258', 'ean13')).toBe(false);
    expect(checkBarcodeEncoding('12345678', 'ean13')).toBe(false);
  });

  test('an EAN-13 never starts with zero', () => {
    // 0123456789012 carries a valid check digit but is a UPC-A padded to EAN-13.
    expect(checkBarcodeEncoding('0123456789012', 'ean13')).toBe(false);
  });

  test('UPC-A checks the 12-digit size', () => {
    expect(checkBarcodeEncoding('123456789012', 'upca')).toBe(true);
    expect(checkBarcodeEncoding('0123456789012', 'upca')).toBe(false);
  });

  test('an empty barcode does not match EAN-13', () => {
    // Odoo raises IndexError on barcode[0] here; the port treats it as no match.
    expect(checkBarcodeEncoding('', 'ean13')).toBe(false);
  });
});
