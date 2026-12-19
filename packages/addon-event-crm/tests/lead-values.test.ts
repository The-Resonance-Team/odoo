import { describe, expect, test } from 'bun:test';

import { getLeadValues, type LeadContactOptions } from '../index';

import { makePartner, makeRegistration, makeRule, PUBLIC_PARTNER_ID } from './fixtures';

// Odoo 20 source: odoo-old/addons/event_crm/models/event_registration.py
// (_get_lead_values, :185-211) and the batch-create expectations of
// odoo-old/addons/event_crm/tests/test_event_crm_flow.py.

const contactOptions: LeadContactOptions = { publicPartnerId: PUBLIC_PARTNER_ID };

describe('getLeadValues (event_registration.py:185-211)', () => {
  const rule = makeRule({
    id: 5n,
    leadType: 'lead',
    leadUserId: 7n,
    leadSalesTeamId: 8n,
    leadTagIds: [9n],
  });

  test('rule, event, registration and contact values are combined', () => {
    const values = getLeadValues(
      [
        makeRegistration({
          id: 3n,
          partner: makePartner(),
          email: 'constantin@test.example.com',
          phone: '0485112233',
        }),
      ],
      rule,
      contactOptions,
    );
    expect(values.type).toBe('lead');
    expect(values.userId).toBe(7n);
    expect(values.teamId).toBe(8n);
    expect(values.tagIds).toEqual([9n]);
    expect(values.eventLeadRuleId).toBe(5n);
    expect(values.eventId).toBe(1n);
    expect(values.registrationIds).toEqual([3n]);
    expect(values.utmReference).toBe('event.event,1');
    expect(values.partnerId).toBe(20n);
    expect(values.name).toBe('TestEvent - Constantin');
    expect(values.description).toContain('Participants<br/><ol>');
  });

  test('registrations are sorted by id for the values', () => {
    const values = getLeadValues(
      [makeRegistration({ id: 3n }), makeRegistration({ id: 1n })],
      rule,
      contactOptions,
    );
    expect(values.registrationIds).toEqual([1n, 3n]);
  });

  test('the first non-empty UTM value wins', () => {
    const values = getLeadValues(
      [
        makeRegistration({ id: 1n, utmCampaignId: null, utmSourceId: 11n, utmMediumId: null }),
        makeRegistration({ id: 2n, utmCampaignId: 10n, utmSourceId: 12n, utmMediumId: 13n }),
      ],
      rule,
      contactOptions,
    );
    expect(values.campaignId).toBe(10n);
    expect(values.sourceId).toBe(11n);
    expect(values.mediumId).toBe(13n);
  });

  test('empty UTM fields stay empty', () => {
    const values = getLeadValues([makeRegistration({ id: 1n })], rule, contactOptions);
    expect(values.campaignId).toBeNull();
    expect(values.sourceId).toBeNull();
    expect(values.mediumId).toBeNull();
  });
});
