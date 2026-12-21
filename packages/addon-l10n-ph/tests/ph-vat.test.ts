import { describe, expect, test } from 'bun:test';

import { checkPhVat, phEntityIsCompany, phVatBranchCode } from '@odoo/addon-l10n-ph';

describe('checkPhVat (base res_partner.py check_vat_ph)', () => {
  test('accepts a 9-digit TIN with or without a 3-5 digit branch code', () => {
    // The branch codes of l10n_ph/tests/common.py partners.
    for (const vat of ['789-456-123', '789-456-123-456', '789-456-123-123', '123-456-789-123']) {
      expect(checkPhVat(vat), vat).toBe(true);
    }
    expect(checkPhVat('123-456-789-12345')).toBe(true);
  });

  test('rejects a wrong shape or length', () => {
    for (const vat of [
      '123456789',
      '123-456-78',
      '123-456-789-12',
      '123-456-789-123456',
      '123-456-789-123-456',
      '123-45-6789',
      'abc-def-ghi',
      '123-456-789-1234567',
    ]) {
      expect(checkPhVat(vat), vat).toBe(false);
    }
  });

  test("keeps Python's trailing-newline acceptance at the 11-17 length bounds", () => {
    expect(checkPhVat('123-456-789\n')).toBe(true);
  });
});

describe('phVatBranchCode (_compute_branch_code)', () => {
  test('reads the branch group without its dash', () => {
    expect(phVatBranchCode('PH', '123-456-789-123')).toBe('123');
    expect(phVatBranchCode('PH', '123-456-789-00123')).toBe('00123');
  });

  test('is false when there is no branch group', () => {
    expect(phVatBranchCode('PH', '789-456-123')).toBe(false);
    expect(phVatBranchCode('PH', '123-456-789\n')).toBe(false);
  });

  test('is false outside the Philippines or without a VAT', () => {
    expect(phVatBranchCode('US', '123-456-789-123')).toBe(false);
    expect(phVatBranchCode('PH', '')).toBe(false);
    expect(phVatBranchCode('PH', null)).toBe(false);
    expect(phVatBranchCode(null, '123-456-789-123')).toBe(false);
  });

  test('accepts every branch length the regex allows and rejects longer ones', () => {
    expect(phVatBranchCode('PH', '123-456-789-1234')).toBe('1234');
    expect(phVatBranchCode('PH', '123-456-789-12345')).toBe('12345');
    expect(phVatBranchCode('PH', '123-456-789-123456')).toBe(false);
  });
});

describe('phEntityIsCompany (_compute_is_company override)', () => {
  test('decides PH partners from the entity type', () => {
    expect(phEntityIsCompany('PH', 'corporation')).toBe(true);
    expect(phEntityIsCompany('PH', 'individual')).toBe(false);
  });

  test('is null when the standard compute applies', () => {
    expect(phEntityIsCompany('PH', null)).toBeNull();
    expect(phEntityIsCompany('US', 'corporation')).toBeNull();
  });
});
