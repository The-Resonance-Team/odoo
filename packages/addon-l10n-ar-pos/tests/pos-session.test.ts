import { describe, expect, test } from 'bun:test';

import { AFIP_RESPONSIBILITY_MODEL, posDataModels } from '@odoo/addon-l10n-ar-pos';

// Ported from odoo-old/addons/l10n_ar_pos/models/pos_session.py:8-13
// (Odoo 20 @ 67611077d3ee).

describe('POS data models (pos_session.py:8-13)', () => {
  test('an Argentine company also loads the AFIP responsibility types', () => {
    expect(posDataModels(['res.partner', 'pos.order'], 'AR')).toEqual([
      'res.partner',
      'pos.order',
      AFIP_RESPONSIBILITY_MODEL,
    ]);
    expect(AFIP_RESPONSIBILITY_MODEL).toBe('l10n_ar.afip.responsibility.type');
  });

  test('any other or unset country keeps the base list', () => {
    expect(posDataModels(['res.partner'], 'UY')).toEqual(['res.partner']);
    expect(posDataModels(['res.partner'], null)).toEqual(['res.partner']);
  });

  test('Odoo appends unconditionally, so an existing entry is duplicated', () => {
    expect(posDataModels([AFIP_RESPONSIBILITY_MODEL], 'AR')).toEqual([
      AFIP_RESPONSIBILITY_MODEL,
      AFIP_RESPONSIBILITY_MODEL,
    ]);
  });

  test('the input list is not mutated', () => {
    const models = ['res.partner'];
    posDataModels(models, 'AR');
    expect(models).toEqual(['res.partner']);
  });
});
