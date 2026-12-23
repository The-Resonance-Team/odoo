import { describe, expect, test } from 'bun:test';

import { afipResponsibilityFields, defaultAfipResponsibility } from '@odoo/addon-l10n-ar-pos';

// Ported from odoo-old/addons/l10n_ar_pos/models/l10n_ar_afip_responsibility_type.py:10-12
// and static/src/app/services/pos_store.js:6-13 (Odoo 20 @ 67611077d3ee).

describe('AFIP responsibility type fields (l10n_ar_afip_responsibility_type.py:10-12)', () => {
  test('only the name is loaded', () => {
    expect(afipResponsibilityFields()).toEqual(['name']);
  });

  test('each call returns a fresh list', () => {
    const fields = afipResponsibilityFields();
    fields.push('extra');
    expect(afipResponsibilityFields()).toEqual(['name']);
  });
});

describe('default AFIP responsibility (pos_store.js:6-13)', () => {
  const first = { id: 1, name: 'IVA Responsable Inscripto' };

  test('an Argentine POS keeps the first loaded record', () => {
    expect(defaultAfipResponsibility(true, first)).toBe(first);
  });

  test('an empty model gives undefined', () => {
    expect(defaultAfipResponsibility(true, undefined)).toBeUndefined();
  });

  test('any other POS leaves the key unset', () => {
    expect(defaultAfipResponsibility(false, first)).toBeUndefined();
  });
});
