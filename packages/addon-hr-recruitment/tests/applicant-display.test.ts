import { describe, expect, test } from 'bun:test';

import { computeDisplayName } from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment/models/hr_applicant.py.
// _compute_display_name: :948-956; base compute:
// odoo-old/odoo/orm/models.py:1504-1516.

describe('computeDisplayName (_compute_display_name, :948-956)', () => {
  test('the partner name is the display name', () => {
    // Odoo test: test_recruitment_interviewer.py:142 uses applicant.display_name
    // in a message subject.
    expect(computeDisplayName({ showPartnerName: true, partnerName: 'Laurie Poiret' })).toBe(
      'Laurie Poiret',
    );
  });

  test('both branches agree because _rec_name is partner_name', () => {
    // With show_partner_name the method assigns partner_name; without it the
    // base compute converts _rec_name = partner_name.
    expect(computeDisplayName({ showPartnerName: false, partnerName: 'Laurie Poiret' })).toBe(
      'Laurie Poiret',
    );
  });

  test('no partner name is null (Odoo False)', () => {
    // Char.convert_to_display_name: str(value) if value else False.
    expect(computeDisplayName({ showPartnerName: true, partnerName: null })).toBeNull();
    expect(computeDisplayName({ showPartnerName: false, partnerName: '' })).toBeNull();
  });
});
