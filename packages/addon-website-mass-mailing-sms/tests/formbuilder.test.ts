import { describe, expect, test } from 'bun:test';

import { MAILING_CONTACT_FORMBUILDER_WHITELIST } from '../index';

// Odoo 20 source: odoo-old/addons/website_mass_mailing_sms/data/ir_model_data.xml:4-9.
// Merges with website_mass_mailing's whitelist (name, first_name, last_name,
// email, list_ids, country_id, tag_ids, properties) by clearing
// website_form_blacklisted for 'mobile' on 'mailing.contact'.

describe('MAILING_CONTACT_FORMBUILDER_WHITELIST (data/ir_model_data.xml:4-9)', () => {
  test('targets mailing.contact and whitelists mobile', () => {
    expect(MAILING_CONTACT_FORMBUILDER_WHITELIST).toEqual({
      model: 'mailing.contact',
      fields: ['mobile'],
    });
  });

  test('is readonly to callers', () => {
    expect(Object.isFrozen(MAILING_CONTACT_FORMBUILDER_WHITELIST)).toBe(true);
    expect(Object.isFrozen(MAILING_CONTACT_FORMBUILDER_WHITELIST.fields)).toBe(true);
  });
});
