import { describe, expect, test } from 'bun:test';

import {
  buildSiReference,
  siInvoiceReference,
  siPartnerReference,
  siReferenceCheckDigit,
} from '../index';
import { isValidStructuredReferenceSi } from '@odoo/addon-account-qr-code-sepa';

// Valid and invalid references transcribed from Odoo 20's account tests
// (odoo-old/addons/account/tests/test_structured_reference.py:111-131).
const ODOO_VALID = ['SI01 25-20-85', '  SI01 25  - 2 0-85  ', 'SI01 19-1235-84505'];
const ODOO_INVALID = [
  'SI01 25-20-84',
  'SI01 19-1235-84504',
  'SI02 25-20-85',
  '0519123584503',
  'SI01 252085',
  'SI01 25-2085',
  'SI01 25--20-85',
  'SI01 ab-cd-ef',
  'SI01 25-20-',
  'SI01',
];

describe('siReferenceCheckDigit', () => {
  test('matches the check digits of Odoo valid vectors', () => {
    // "SI01 25-20-85": core 252085, digits 25208, check 5.
    expect(siReferenceCheckDigit('25208')).toBe(5);
    // "SI01 19-1235-84505": core 19123584505, digits 1912358450, check 5.
    expect(siReferenceCheckDigit('1912358450')).toBe(5);
  });

  test('maps a raw result of 10 or 11 to 0', () => {
    // '6': 6 * 2 = 12, 11 - (12 % 11) = 10 -> 0.
    expect(siReferenceCheckDigit('6')).toBe(0);
    // '0': 0, 11 - 0 = 11 -> 0.
    expect(siReferenceCheckDigit('0')).toBe(0);
    // '1': 11 - (2 % 11) = 9, the ordinary branch.
    expect(siReferenceCheckDigit('1')).toBe(9);
  });
});

describe('buildSiReference', () => {
  test('formats SI01 P1-P2-P3K with the journal id, year tail and p3', () => {
    expect(buildSiReference({ journalId: 1, invoiceYear: 2025, p3: '1' })).toBe('SI01 1-25-13');
  });

  test('takes the last two digits of the year', () => {
    expect(buildSiReference({ journalId: 1, invoiceYear: 1999, p3: '0' })).toBe('SI01 1-99-09');
  });

  test('keeps BigInt ids exact', () => {
    const reference = buildSiReference({
      journalId: 9007199254740993n,
      invoiceYear: 2025,
      p3: '7',
    });
    expect(reference.startsWith('SI01 9007199254740993-25-7')).toBe(true);
  });

  test("every built reference passes Odoo's SI validator", () => {
    for (const reference of [
      buildSiReference({ journalId: 1, invoiceYear: 2025, p3: '1' }),
      buildSiReference({ journalId: 85, invoiceYear: 2025, p3: '20' }),
      buildSiReference({ journalId: 3, invoiceYear: 2019, p3: '12358450' }),
    ]) {
      expect(isValidStructuredReferenceSi(reference)).toBe(true);
    }
  });

  test('the Odoo vectors discriminate valid from invalid references', () => {
    for (const reference of ODOO_VALID) expect(isValidStructuredReferenceSi(reference)).toBe(true);
    for (const reference of ODOO_INVALID) {
      expect(isValidStructuredReferenceSi(reference)).toBe(false);
    }
  });
});

describe('siPartnerReference', () => {
  test('uses the partner id as P3', () => {
    expect(siPartnerReference({ partnerId: 42, journalId: 3, invoiceYear: 2025 })).toBe(
      buildSiReference({ journalId: 3, invoiceYear: 2025, p3: '42' }),
    );
  });

  test('stays valid for a partner id longer than the 12 weights', () => {
    const reference = siPartnerReference({
      partnerId: 123456789012345678n,
      journalId: 1,
      invoiceYear: 2025,
    });
    expect(isValidStructuredReferenceSi(reference)).toBe(true);
  });
});

describe('siInvoiceReference', () => {
  test('uses the trailing digit run without leading zeros', () => {
    expect(siInvoiceReference({ name: 'INV/2025/00042', journalId: 3, invoiceYear: 2025 })).toBe(
      buildSiReference({ journalId: 3, invoiceYear: 2025, p3: '42' }),
    );
  });

  test('a zero trailing run becomes "0"', () => {
    expect(siInvoiceReference({ name: 'INV/2025/000', journalId: 3, invoiceYear: 2025 })).toBe(
      buildSiReference({ journalId: 3, invoiceYear: 2025, p3: '0' }),
    );
  });

  test('a name without trailing digits or no name becomes "0"', () => {
    const expected = buildSiReference({ journalId: 3, invoiceYear: 2025, p3: '0' });
    expect(siInvoiceReference({ name: 'INV/2025/A', journalId: 3, invoiceYear: 2025 })).toBe(
      expected,
    );
    expect(siInvoiceReference({ name: null, journalId: 3, invoiceYear: 2025 })).toBe(expected);
  });

  test('keeps a digit run longer than Number.MAX_SAFE_INTEGER exact', () => {
    const reference = siInvoiceReference({
      name: 'INV/2025/9007199254740993',
      journalId: 3,
      invoiceYear: 2025,
    });
    expect(reference.startsWith('SI01 3-25-9007199254740993')).toBe(true);
    expect(isValidStructuredReferenceSi(reference)).toBe(true);
  });
});
