import { describe, expect, test } from 'bun:test';

import {
  buildContactLeadDomain,
  computeContactLeadValues,
  type ContactLeadDomainInput,
  type LeadFormatValues,
} from '../index';

// Odoo 20 source: odoo-old/addons/crm_mail_plugin/controllers/mail_plugin.py
//   _get_contact_data :43-74
// Odoo test: odoo-old/addons/crm_mail_plugin/tests/test_crm_mail_plugin.py
//   test_get_contact_data

const noPartner = {
  partnerId: null,
  partnerEmailNormalized: null,
  partnerEmail: null,
  email: null,
  emailNormalized: null,
} satisfies ContactLeadDomainInput;

const leads: readonly LeadFormatValues[] = [
  { id: 11n, name: 'Lead Partner 1', revenues_description: '$ 0.00 at 0.0%' },
];

describe('buildContactLeadDomain (:54-66)', () => {
  test('a partner searches its id OR its normalized email', () => {
    expect(
      buildContactLeadDomain({
        ...noPartner,
        partnerId: 4n,
        partnerEmailNormalized: 'partner@example.com',
      }),
    ).toEqual({
      op: 'or',
      operands: [
        { op: 'condition', field: 'partner_id', operator: '=', value: 4n },
        { op: 'condition', field: 'email_normalized', operator: '=', value: 'partner@example.com' },
      ],
    });
  });

  test('a partner without a normalized email uses its raw email', () => {
    expect(
      buildContactLeadDomain({
        ...noPartner,
        partnerId: 4n,
        partnerEmail: 'Partner@Example.com',
      }),
    ).toEqual({
      op: 'or',
      operands: [
        { op: 'condition', field: 'partner_id', operator: '=', value: 4n },
        { op: 'condition', field: 'email', operator: '=', value: 'Partner@Example.com' },
      ],
    });
  });

  test('a partner without email searches its id only', () => {
    // test_get_contact_data: the first lead belongs to the partner, the second does not.
    expect(buildContactLeadDomain({ ...noPartner, partnerId: 4n })).toEqual({
      op: 'condition',
      field: 'partner_id',
      operator: '=',
      value: 4n,
    });
  });

  test('without a partner the normalized email is searched', () => {
    expect(
      buildContactLeadDomain({
        ...noPartner,
        email: 'John.Doe@Example.com',
        emailNormalized: 'john.doe@example.com',
      }),
    ).toEqual({
      op: 'condition',
      field: 'email_normalized',
      operator: '=',
      value: 'john.doe@example.com',
    });
  });

  test('without a normalized email the raw email is searched', () => {
    expect(buildContactLeadDomain({ ...noPartner, email: 'not-an-email' })).toEqual({
      op: 'condition',
      field: 'email',
      operator: '=',
      value: 'not-an-email',
    });
  });

  test("nothing to search on is Odoo's empty list domain", () => {
    expect(buildContactLeadDomain(noPartner)).toEqual({ op: 'and', operands: [] });
  });
});

describe('computeContactLeadValues (:51-72)', () => {
  const domain = buildContactLeadDomain({ ...noPartner, partnerId: 4n });

  test('no create access adds no leads key', () => {
    expect(computeContactLeadValues({ canCreateLead: false, domain, leads, leadCount: 1 })).toEqual(
      {},
    );
  });

  test('an empty domain adds an empty leads list without a count', () => {
    const values = computeContactLeadValues({
      canCreateLead: true,
      domain: buildContactLeadDomain(noPartner),
      leads,
      leadCount: 0,
    });
    expect(values).toEqual({ leads: [] });
    expect(values).not.toHaveProperty('lead_count');
  });

  test('otherwise the page and the total count are added', () => {
    expect(computeContactLeadValues({ canCreateLead: true, domain, leads, leadCount: 1 })).toEqual({
      leads,
      lead_count: 1,
    });
  });
});
