import { describe, expect, test } from 'bun:test';

import { getLeadContactValues, prepareValuesFromPartner, type ContactRegistration } from '../index';

import { makePartner, PUBLIC_PARTNER_ID } from './fixtures';

// Odoo 20 source: odoo-old/addons/event_crm/models/event_registration.py
// (_get_lead_contact_values, :213-278), odoo-old/addons/crm/models/crm_lead.py
// (_prepare_values_from_partner, :639-678) and the partner cases of
// odoo-old/addons/event_crm/tests/test_event_crm_flow.py
// (test_event_crm_flow_per_attendee_single_wpartner).

const eventCustomer = makePartner();
const eventCustomer2 = makePartner({
  id: 21n,
  name: 'Event Customer 2',
  email: null,
  emailNormalized: null,
  phone: null,
});

function registration(overrides: Partial<ContactRegistration> = {}): ContactRegistration {
  return {
    id: 1n,
    name: null,
    email: null,
    phone: null,
    companyName: null,
    partner: eventCustomer,
    eventName: 'TestEvent',
    ...overrides,
  };
}

const normalizeEmail = (email: string): string => {
  const match = /<([^>]+)>/.exec(email);
  return match ? match[1] : email;
};

const formatPhone = (phone: string): string => {
  if (phone === '0485112233' || phone === '+32485112233') return '+32485112233';
  if (phone === '0485112244') return '+32485112244';
  return phone;
};

const options = {
  publicPartnerId: PUBLIC_PARTNER_ID,
  normalizeEmail,
  formatRegistrationPhone: (_registration: ContactRegistration, _countryId: bigint | null) => {
    return null;
  },
  formatPartnerPhone: (partner: { phone: string | null }) =>
    partner.phone ? formatPhone(partner.phone) : null,
};

describe('getLeadContactValues (event_registration.py:213-278)', () => {
  test('a partner with matching contact information is kept', () => {
    const values = getLeadContactValues([registration()], options);
    expect(values.partnerId).toBe(20n);
    expect(values.name).toBe('TestEvent - Constantin');
    expect(values.contactName).toBe('Constantin');
    expect(values.phone).toBe('0485112233');
    expect(values.emailFrom).toBeUndefined();
  });

  test('the same email normalized keeps the partner', () => {
    const values = getLeadContactValues(
      [
        registration({
          email: '"Other Name" <constantin@test.example.com>',
          phone: null,
        }),
      ],
      options,
    );
    expect(values.partnerId).toBe(20n);
  });

  test('another email drops the partner and keeps the registration email', () => {
    const values = getLeadContactValues(
      [registration({ email: 'other.email@test.example.com', companyName: 'Other Company' })],
      options,
    );
    expect(values.partnerId).toBeNull();
    expect(values.name).toBe('TestEvent - other.email@test.example.com');
    expect(values.emailFrom).toBe('other.email@test.example.com');
    expect(values.partnerName).toBe('Other Company');
    expect(values.langId).toBeNull();
  });

  test('the same phone formatted differently keeps the partner', () => {
    const values = getLeadContactValues([registration({ phone: '+32485112233' })], {
      ...options,
      formatRegistrationPhone: (reg: ContactRegistration) =>
        reg.phone ? formatPhone(reg.phone) : null,
    });
    expect(values.partnerId).toBe(20n);
  });

  test('another phone drops the partner', () => {
    const values = getLeadContactValues([registration({ phone: '0485112244' })], {
      ...options,
      formatRegistrationPhone: (reg: ContactRegistration) =>
        reg.phone ? formatPhone(reg.phone) : null,
    });
    expect(values.partnerId).toBeNull();
  });

  test('a partner without email or phone is kept and filled from the registration', () => {
    const values = getLeadContactValues(
      [
        registration({
          partner: eventCustomer2,
          email: 'other.email@test.example.com',
          phone: '0485112244',
          companyName: 'Other Company',
        }),
      ],
      options,
    );
    expect(values.partnerId).toBe(21n);
    expect(values.emailFrom).toBe('other.email@test.example.com');
    expect(values.phone).toBe('0485112244');
    expect(values.partnerName).toBe('Other Company');
  });

  test('the public partner is never kept', () => {
    const values = getLeadContactValues(
      [registration({ partner: makePartner({ id: PUBLIC_PARTNER_ID, name: 'Public' }) })],
      options,
    );
    expect(values.partnerId).toBeNull();
  });
});

describe('prepareValuesFromPartner (crm_lead.py:639-678)', () => {
  test('the partner values fill the lead', () => {
    const values = prepareValuesFromPartner({
      partner: makePartner({
        street: 'Rue 1',
        city: 'Bruxelles',
        zip: '1000',
        countryId: 21n,
        function: 'Sales',
        website: 'https://example.com',
        lang: 'en_US',
        langId: 4n,
      }),
    });
    expect(values).toEqual({
      street: 'Rue 1',
      street2: null,
      city: 'Bruxelles',
      zip: '1000',
      stateId: null,
      countryId: 21n,
      phone: '0485112233',
      function: 'Sales',
      website: 'https://example.com',
      contactName: 'Constantin',
      partnerName: null,
      langId: 4n,
    });
  });

  test('a company partner has no contact name and its own company name', () => {
    const values = prepareValuesFromPartner({
      partner: makePartner({ isCompany: true, name: 'Acme', parentName: null }),
    });
    expect(values.contactName).toBeNull();
    expect(values.partnerName).toBe('Acme');
  });

  test('the parent company name wins over the partner name', () => {
    const values = prepareValuesFromPartner({
      partner: makePartner({ parentName: 'Parent Co' }),
    });
    expect(values.partnerName).toBe('Parent Co');
  });

  test('without a partner language there is no lang id', () => {
    const values = prepareValuesFromPartner({ partner: makePartner() });
    expect('langId' in values).toBe(false);
  });

  test('without a partner address the current lead address is kept', () => {
    const values = prepareValuesFromPartner({
      partner: makePartner({ countryId: null }),
      current: { street: 'Current street', city: 'Current city' },
    });
    expect(values.street).toBe('Current street');
    expect(values.city).toBe('Current city');
  });
});
