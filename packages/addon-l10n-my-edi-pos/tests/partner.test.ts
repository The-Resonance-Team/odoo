import { describe, expect, test } from 'bun:test';

import { posFrontendWritableFields } from '@odoo/addon-l10n-my-edi-pos';

describe('posFrontendWritableFields (res_partner.py:7-12)', () => {
  test('adds the Malaysian TIN to the base fields', () => {
    const fields = posFrontendWritableFields(new Set(['a', 'b']));
    expect([...fields].sort()).toEqual(['a', 'b', 'l10n_my_edi_malaysian_tin']);
  });

  test('does not mutate the base set', () => {
    const base = new Set(['a']);
    posFrontendWritableFields(base);
    expect([...base]).toEqual(['a']);
  });

  test('the default base is the parent addon set plus the TIN', () => {
    const fields = posFrontendWritableFields();
    expect(fields.has('l10n_my_identification_type')).toBe(true);
    expect(fields.has('l10n_my_identification_number')).toBe(true);
    expect(fields.has('l10n_my_edi_industrial_classification')).toBe(true);
    expect(fields.has('l10n_my_edi_malaysian_tin')).toBe(true);
    expect(fields.size).toBe(4);
  });
});
