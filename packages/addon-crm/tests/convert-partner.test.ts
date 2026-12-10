import { describe, expect, test } from 'bun:test';

import {
  computeCreateCustomer,
  computeCustomerPartnerValues,
  computePartnerAssignment,
  computeSalesmenAssignment,
} from '../index';

// Odoo 20 source: odoo-old/addons/crm/models/crm_lead.py.
//   _create_customer            :1965-1986
//   _prepare_customer_values    :2006-2038
//   _handle_partner_assignment  :1844-1858
//   _handle_salesmen_assignment :1860-1882

describe('computeCreateCustomer (_create_customer, crm_lead.py:1965-1986)', () => {
  const base = {
    partnerId: null as bigint | null,
    contactName: null as string | null,
    emailFrom: null as string | null,
    emailContactName: null as string | null,
    leadName: 'Delivery cost inquiry',
  };

  test('a contact name creates a contact under the lead partner', () => {
    // Odoo case: test_crm_lead_convert.py:345-386 (test_lead_convert_wizard_new_partner:
    // the created contact gets the lead partner as parent company).
    expect(computeCreateCustomer({ ...base, partnerId: 42n, contactName: 'Amy Wong' })).toEqual({
      action: 'create',
      partnerName: 'Amy Wong',
      parentId: 42n,
    });
  });

  test('without a contact name the email name is used', () => {
    // :1972-1974; the email parser is not ported, its result is an input.
    expect(
      computeCreateCustomer({
        ...base,
        emailFrom: 'Amy Wong <amy.wong@test.example.com>',
        emailContactName: 'Amy Wong',
      }),
    ).toEqual({ action: 'create', partnerName: 'Amy Wong', parentId: null });
  });

  test('an empty email name is falsy like the Odoo empty string', () => {
    // parse_contact_from_email returns ('', email) for a bare address.
    expect(
      computeCreateCustomer({ ...base, emailFrom: 'amy@test.example.com', emailContactName: '' }),
    ).toEqual({ action: 'create', partnerName: 'Delivery cost inquiry', parentId: null });
  });

  test('an existing partner is kept without a contact name', () => {
    expect(computeCreateCustomer({ ...base, partnerId: 42n })).toEqual({
      action: 'keep',
      partnerId: 42n,
    });
  });

  test('without partner or contact name a partner named after the lead is created', () => {
    // Odoo case: test_crm_lead.py:859-877 (mail gateway lead, _create_customer).
    expect(computeCreateCustomer(base)).toEqual({
      action: 'create',
      partnerName: 'Delivery cost inquiry',
      parentId: null,
    });
  });
});

describe('computeCustomerPartnerValues (_prepare_customer_values, crm_lead.py:2006-2038)', () => {
  const lead = {
    partnerName: 'Amy Wong',
    parentId: null as bigint | null,
    contextDefaultUserId: null as bigint | null,
    userId: 5n as bigint | null,
    description: 'Interested in the offer',
    phone: '+1 202 555 9999',
    emailFirst: 'amy.wong@test.example.com' as string | null,
    function: 'CEO',
    street: '1 Main St',
    street2: 'Suite 2',
    zip: '12345',
    city: 'Springfield',
    countryId: 1n as bigint | null,
    stateId: 2n as bigint | null,
    website: 'https://test.example.com',
    companyName: null as string | null,
    lang: { active: true, code: 'fr_FR' } as { active: boolean; code: string } | null,
  };

  test('the lead values fill the partner values', () => {
    // Odoo case: test_crm_lead_convert.py:216-247 (test_lead_convert_internals:
    // the new partner takes the lead email, language, phone and name).
    expect(computeCustomerPartnerValues(lead)).toEqual({
      name: 'Amy Wong',
      userId: 5n,
      comment: 'Interested in the offer',
      phone: '+1 202 555 9999',
      email: 'amy.wong@test.example.com',
      function: 'CEO',
      street: '1 Main St',
      street2: 'Suite 2',
      zip: '12345',
      city: 'Springfield',
      countryId: 1n,
      stateId: 2n,
      website: 'https://test.example.com',
      parentId: null,
      type: 'contact',
      lang: 'fr_FR',
    });
  });

  test('the context default user wins over the lead user', () => {
    // :2017 env.context.get('default_user_id') or self.user_id.id.
    expect(computeCustomerPartnerValues({ ...lead, contextDefaultUserId: 9n }).userId).toBe(9n);
  });

  test('a company name without parent becomes parent_name', () => {
    // res_partner.py:1059-1064 creates the parent company from parent_name.
    // Odoo case: test_crm_lead_convert.py:345-386.
    expect(computeCustomerPartnerValues({ ...lead, companyName: 'Acme' }).parentName).toBe('Acme');
  });

  test('with a parent the company name is not written', () => {
    // :2034 if not parent_id and self.partner_name.
    const values = computeCustomerPartnerValues({ ...lead, parentId: 42n, companyName: 'Acme' });
    expect(values.parentId).toBe(42n);
    expect('parentName' in values).toBe(false);
  });

  test('an archived or missing language is not copied', () => {
    // Odoo case: test_crm_lead_convert.py:195-214 (test_lead_convert_no_lang:
    // an archived language falls back to the partner default).
    expect(
      'lang' in computeCustomerPartnerValues({ ...lead, lang: { active: false, code: 'en_ZZ' } }),
    ).toBe(false);
    expect('lang' in computeCustomerPartnerValues({ ...lead, lang: null })).toBe(false);
  });

  test('no first email part is an empty email', () => {
    // :2014, :2020 email_parts[0] if email_parts else False.
    expect(computeCustomerPartnerValues({ ...lead, emailFirst: null }).email).toBeNull();
  });
});

describe('computePartnerAssignment (_handle_partner_assignment, crm_lead.py:1844-1858)', () => {
  const base = {
    leadPartnerId: null as bigint | null,
    forcePartnerId: null as bigint | null,
    createMissing: false,
    createdPartnerId: 77n as bigint | null,
  };

  test('a forced partner is set', () => {
    // Odoo case: test_crm_lead_convert_mass.py:61-111 (test_mass_convert_internals:
    // the existing partner of lead_w_partner is kept).
    expect(computePartnerAssignment({ ...base, leadPartnerId: 3n, forcePartnerId: 4n })).toBe(4n);
  });

  test('a lead without partner gets the created one when create_missing', () => {
    // Odoo case: test_crm_lead.py:876-877.
    expect(computePartnerAssignment({ ...base, createMissing: true })).toBe(77n);
  });

  test('an existing partner is kept over the created one', () => {
    expect(computePartnerAssignment({ ...base, leadPartnerId: 3n, createMissing: true })).toBe(3n);
  });

  test('without create_missing an empty partner stays empty', () => {
    // Odoo case: test_crm_lead_convert_mass.py:133-158
    // (test_mass_convert_do_not_link_partner: no partner linked by default).
    expect(computePartnerAssignment(base)).toBeNull();
  });

  test('a forced partner skips creation', () => {
    expect(computePartnerAssignment({ ...base, forcePartnerId: 4n, createMissing: true })).toBe(4n);
  });
});

describe('computeSalesmenAssignment (_handle_salesmen_assignment, crm_lead.py:1860-1882)', () => {
  // Odoo case: test_crm_lead_convert_mass.py:26-58 (test_assignment_salesmen and
  // test_assignment_salesmen_wteam: leads[0::3], [1::3], [2::3] get one user each).
  test('four salesmen over six leads assign round-robin', () => {
    // The docstring example :1861-1864: L1-S1, L2-S2, L3-S3, L4-S4, L5-S1, L6-S2.
    expect(
      computeSalesmenAssignment({
        leadIds: [1n, 2n, 3n, 4n, 5n, 6n],
        userIds: [10n, 11n, 12n, 13n],
        teamId: null,
      }),
    ).toEqual([
      { userId: 10n, teamId: null, leadIds: [1n, 5n] },
      { userId: 11n, teamId: null, leadIds: [2n, 6n] },
      { userId: 12n, teamId: null, leadIds: [3n] },
      { userId: 13n, teamId: null, leadIds: [4n] },
    ]);
  });

  test('the team is written with each group', () => {
    expect(
      computeSalesmenAssignment({ leadIds: [1n, 2n, 3n], userIds: [10n, 11n], teamId: 5n }),
    ).toEqual([
      { userId: 10n, teamId: 5n, leadIds: [1n, 3n] },
      { userId: 11n, teamId: 5n, leadIds: [2n] },
    ]);
  });

  test('no salesman but a team writes the team on every lead', () => {
    // :1869-1871 update_vals then self.write.
    expect(computeSalesmenAssignment({ leadIds: [1n, 2n], userIds: [], teamId: 5n })).toEqual([
      { userId: null, teamId: 5n, leadIds: [1n, 2n] },
    ]);
  });

  test('no salesman and no team writes nothing', () => {
    // steps = 0: the loop never runs.
    expect(computeSalesmenAssignment({ leadIds: [1n, 2n], userIds: [], teamId: null })).toEqual([]);
  });
});
