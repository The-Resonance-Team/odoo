import { describe, expect, test } from 'bun:test';

import { taxOfficeDisplayName } from '@odoo/addon-l10n-pl';

describe('l10n_pl_tax_office display name (models/l10n_pl_tax_office.py:19-21)', () => {
  test('joins code and name with one space', () => {
    expect(taxOfficeDisplayName({ code: '0202', name: 'URZĄD SKARBOWY W BOLESŁAWCU' })).toBe(
      '0202 URZĄD SKARBOWY W BOLESŁAWCU',
    );
  });

  test('keeps an already spaced name unchanged', () => {
    expect(
      taxOfficeDisplayName({ code: '1435', name: 'PIERWSZY URZĄD SKARBOWY WARSZAWA-ŚRÓDMIEŚCIE' }),
    ).toBe('1435 PIERWSZY URZĄD SKARBOWY WARSZAWA-ŚRÓDMIEŚCIE');
  });
});
