import { describe, expect, test } from 'bun:test';

import { RO_NRC, RO_NRC_FIELD, roCommercialFields } from '@odoo/addon-l10n-ro';

describe('RO partner additions (res_partner.py:13-20)', () => {
  test('the NRC field declaration', () => {
    expect(RO_NRC_FIELD).toBe('nrc');
    expect(RO_NRC).toEqual({
      string: 'NRC',
      help: 'Registration number at the Registry of Commerce',
    });
  });

  test('_commercial_fields appends nrc to the base list', () => {
    expect(roCommercialFields([])).toEqual(['nrc']);
    expect(roCommercialFields(['name', 'vat'])).toEqual(['name', 'vat', 'nrc']);
  });

  test('the input is not mutated and nothing is deduplicated', () => {
    const base = ['name', 'nrc'];
    expect(roCommercialFields(base)).toEqual(['name', 'nrc', 'nrc']);
    expect(base).toEqual(['name', 'nrc']);
  });
});
