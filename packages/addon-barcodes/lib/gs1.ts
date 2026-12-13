// Pure ports of the GS1 helpers the barcode models call.
// Sources: odoo-old/odoo/tools/barcode.py
//   get_barcode_check_digit :50-72
//   check_barcode_encoding  :75-93
// Called from odoo-old/addons/barcodes/models/barcode_nomenclature.py
//   sanitize_ean             :26-33
//   sanitize_upc             :35-41
//   parse_nomenclature_barcode :114-140

import { BarcodeError } from './errors';

/** The encodings Odoo's check_barcode_encoding knows, plus the rule default. */
export type BarcodeEncoding = 'any' | 'ean8' | 'ean13' | 'upca' | 'gtin14' | 'sscc';

const BARCODE_SIZES: Readonly<Record<Exclude<BarcodeEncoding, 'any'>, number>> = {
  ean8: 8,
  ean13: 13,
  gtin14: 14,
  upca: 12,
  sscc: 18,
};

/**
 * Python's `numeric_barcode[-2::-1]`: drop the check digit and reverse. A
 * one-character barcode slices to the empty string.
 */
function reversedWithoutLast(value: string): string {
  let reversed = '';
  for (let index = value.length - 2; index >= 0; index -= 1) {
    reversed += value[index];
  }
  return reversed;
}

/**
 * `get_barcode_check_digit` (odoo/tools/barcode.py:50-72): the GTIN check
 * digit. The last digit is not part of the sum; the reversed code makes the
 * weighting independent of the barcode length.
 */
export function getBarcodeCheckDigit(numericBarcode: string): number {
  let oddSum = 0;
  let evenSum = 0;
  const code = reversedWithoutLast(numericBarcode);
  for (let index = 0; index < code.length; index += 1) {
    const digit = code[index];
    if (!/^\d$/.test(digit)) {
      throw new BarcodeError('invalid-digit', `Barcode '${numericBarcode}' is not numeric.`);
    }
    if (index % 2 === 0) {
      evenSum += Number(digit);
    } else {
      oddSum += Number(digit);
    }
  }
  const total = evenSum * 3 + oddSum;
  return (10 - (total % 10)) % 10;
}

/**
 * `check_barcode_encoding` (odoo/tools/barcode.py:75-93): `any` always
 * matches; otherwise the barcode must have the encoding's length, be all
 * digits, carry a valid check digit, and an EAN-13 never starts with 0.
 *
 * Odoo indexes `barcode[0]` before checking the length, so an empty barcode
 * with an EAN-13 rule raises IndexError there; the port treats it as no match.
 */
export function checkBarcodeEncoding(barcode: string, encoding: BarcodeEncoding): boolean {
  if (encoding === 'any') {
    return true;
  }
  const size = BARCODE_SIZES[encoding];
  return (
    (encoding !== 'ean13' || barcode[0] !== '0') &&
    barcode.length === size &&
    /^\d+$/.test(barcode) &&
    getBarcodeCheckDigit(barcode) === Number(barcode[barcode.length - 1])
  );
}
