import { describe, expect, test } from 'bun:test';

import { PARTNERSHIP_MENU_XML_ID, partnershipMenuName } from '../index';

// Odoo source: odoo-old/addons/partnership/models/res_config_settings.py:11-15.

describe('partnershipMenuName', () => {
  test('the existing menu is renamed to the label (:13-15)', () => {
    expect(partnershipMenuName('Affiliates', true)).toBe('Affiliates');
  });

  test('a missing menu is a no-op (raise_if_not_found=False)', () => {
    expect(partnershipMenuName('Affiliates', false)).toBeNull();
  });

  test('the renamed menu is the partnership CRM menu', () => {
    expect(PARTNERSHIP_MENU_XML_ID).toBe('partnership.crm_menu_partners');
  });
});
