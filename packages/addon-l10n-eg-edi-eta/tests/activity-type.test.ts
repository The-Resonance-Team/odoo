import { describe, expect, test } from 'bun:test';

import { etaActivityTypeDisplayName } from '@odoo/addon-l10n-eg-edi-eta';

// Ported from odoo-old/addons/l10n_eg_edi_eta/models/eta_activity_type.py:14-16
// (Odoo 20 @ 67611077d3ee).
describe('etaActivityTypeDisplayName (eta_activity_type.py:14-16)', () => {
  test('is "code name"', () => {
    expect(etaActivityTypeDisplayName('8121', 'Legal activities')).toBe('8121 Legal activities');
  });
});
