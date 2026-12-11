import { describe, expect, test } from 'bun:test';

import { computeDisplayName } from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment/models/hr_applicant.py
// _compute_display_name: :950-955, with _rec_name = "partner_name" and the
// ORM default in odoo-old/odoo/orm/models.py:1504-1519.

describe('computeDisplayName (_compute_display_name, :950-955)', () => {
  test('the default is the partner name through _rec_name', () => {
    // :952-953: no show_partner_name → super(), over partner_name.
    expect(computeDisplayName({ partnerName: 'Jane Doe', showPartnerName: false })).toBe(
      'Jane Doe',
    );
  });

  test('show_partner_name also uses the partner name', () => {
    // :954-955: display_name = partner_name. Both branches coincide here.
    expect(computeDisplayName({ partnerName: 'Jane Doe', showPartnerName: true })).toBe('Jane Doe');
  });

  test('an unset partner name stays unset', () => {
    // ORM default: str(value) if value else False.
    expect(computeDisplayName({ partnerName: null, showPartnerName: false })).toBeNull();
    expect(computeDisplayName({ partnerName: null, showPartnerName: true })).toBeNull();
  });
});
