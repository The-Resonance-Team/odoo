import { describe, expect, test } from 'bun:test';

import { TEST_GST_NUMBER, TEST_GST_NUMBER_BVM, isValidGstin } from '@odoo/addon-l10n-in-ewaybill';

describe('isValidGstin', () => {
  test('accepts the six GSTIN formats', () => {
    // normal, UN/ON body, revised NRI, NRI, TDS, TCS
    for (const vat of [
      '24AAGCC7144L6ZE',
      '24ABCPM8965E1ZE',
      '1234ABC12345UN1',
      '1234ABC12345ABC',
      '1234ABC12345NR1',
      '12ABCD12345A1D1',
      '24AAGCC7144L1C1',
    ]) {
      expect(isValidGstin(vat), vat).toBe(true);
    }
  });

  test('always accepts the two EDI test GSTINs', () => {
    expect(isValidGstin(TEST_GST_NUMBER)).toBe(true);
    expect(isValidGstin(TEST_GST_NUMBER_BVM)).toBe(true);
  });

  test('rejects empty, short, lowercase and malformed values', () => {
    for (const vat of [
      null,
      undefined,
      '',
      '24AAGCC7144L6Z',
      '24AAGCC7144L6ZE1',
      '24aagcc7144l6ze',
      'XXAAGCC7144L6ZE',
    ]) {
      expect(isValidGstin(vat), String(vat)).toBe(false);
    }
  });
});
