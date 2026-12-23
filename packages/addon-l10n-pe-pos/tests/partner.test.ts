import { describe, expect, test } from 'bun:test';

import {
  CONSUMIDOR_FINAL_PARTNER_XMLID,
  consumidorFinalUnlinkError,
} from '@odoo/addon-l10n-pe-pos';

// Odoo 20 source: l10n_pe_pos/models/res_partner.py:9-18 and
// data/res_partner_data.xml (partner_pe_cf).
describe('res.partner unlink guard (res_partner.py)', () => {
  test('deleting the anonymous final consumer returns the UserError message', () => {
    expect(consumidorFinalUnlinkError([1, 5], 5, 'Consumidor Final')).toBe(
      'Deleting the partner Consumidor Final is not allowed because it is required by the Peruvian point of sale.',
    );
  });

  test('other partners are deleted normally', () => {
    expect(consumidorFinalUnlinkError([1, 2], 5, 'Consumidor Final')).toBeNull();
    expect(consumidorFinalUnlinkError([], 5, 'Consumidor Final')).toBeNull();
  });

  test('the xmlid names the master-data partner', () => {
    expect(CONSUMIDOR_FINAL_PARTNER_XMLID).toBe('l10n_pe_pos.partner_pe_cf');
  });
});
