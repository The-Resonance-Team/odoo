import { describe, expect, test } from 'bun:test';
import { computeRegistrationPartnerValues, synchronizePartnerValues } from '@odoo/addon-event';

// Odoo 20 source: odoo-old/addons/event/models/event_registration.py
// (pinned 67611077d3ee), _synchronize_partner_values :223-232 and the
// partner computes :127-163. Odoo cases:
// odoo-old/addons/event/tests/test_event_internals.py
// (test_registration_partner_sync, test_registration_partner_sync_company).

describe('synchronizePartnerValues', () => {
  test('defaults to name, email and phone and drops empty values', () => {
    // test_registration_partner_sync: the customer values fill the
    // registration.
    expect(
      synchronizePartnerValues({
        name: 'Nibbler',
        email: 'nibbler@futurama.example.com',
        phone: '',
        parent_name: 'Planet Express',
      }),
    ).toEqual({ name: 'Nibbler', email: 'nibbler@futurama.example.com' });
  });

  test('reads only the requested fields', () => {
    expect(
      synchronizePartnerValues({ name: 'Nibbler', email: 'n@example.com' }, ['email']),
    ).toEqual({ email: 'n@example.com' });
    expect(synchronizePartnerValues({ name: 'Nibbler' }, ['parent_name'])).toEqual({});
  });

  test('no partner or contact gives nothing', () => {
    expect(synchronizePartnerValues(null)).toEqual({});
  });
});

describe('computeRegistrationPartnerValues', () => {
  const contact = {
    name: 'ContactName',
    email: 'contact@example.com',
    phone: '+32456998877',
    parent_name: 'Customer Company',
  };

  test('every empty field takes the contact value', () => {
    // test_registration_partner_sync_company: the contact address, not the
    // invoice partner, supplies the values.
    expect(computeRegistrationPartnerValues({}, contact)).toEqual({
      name: 'ContactName',
      email: 'contact@example.com',
      phone: '+32456998877',
      company_name: 'Customer Company',
    });
  });

  test('user input wins over the contact value', () => {
    // test_registration_partner_sync: "Registration should take user input
    // over computed partner value".
    expect(
      computeRegistrationPartnerValues(
        {
          name: 'Nibbler In Space',
          email: '"Nibbler In Space" <nibbler@futurama.example.com>',
          phone: null,
          company_name: '',
        },
        contact,
      ),
    ).toEqual({ phone: '+32456998877', company_name: 'Customer Company' });
  });

  test('an already filled field is not updated', () => {
    expect(
      computeRegistrationPartnerValues(
        { name: 'Nibbler In Space', email: null, phone: '0456001122', company_name: null },
        contact,
      ),
    ).toEqual({ email: 'contact@example.com', company_name: 'Customer Company' });
  });

  test('without a contact nothing is written', () => {
    expect(computeRegistrationPartnerValues({ name: '' }, null)).toEqual({});
  });
});
