import { describe, expect, test } from 'bun:test';

import {
  planLeadUpdates,
  type ContactRegistration,
  type LeadContactOptions,
  type UpdateLead,
  type UpdateRegistration,
} from '../index';

import { makePartner, PUBLIC_PARTNER_ID } from './fixtures';

// Odoo 20 source: odoo-old/addons/event_crm/models/event_registration.py
// (_update_leads, :119-183) and the update cases of
// odoo-old/addons/event_crm/tests/test_event_crm_flow.py
// (test_event_crm_flow_batch_update).

const contactOptions: LeadContactOptions = { publicPartnerId: PUBLIC_PARTNER_ID };

function registration(overrides: Partial<UpdateRegistration> = {}): UpdateRegistration {
  return {
    id: 1n,
    name: 'Reg Name',
    email: 'reg@test.example.com',
    phone: '0456',
    companyName: null,
    partner: null,
    eventName: 'TestEvent',
    leadIds: [10n],
    ...overrides,
  };
}

function lead(overrides: Partial<UpdateLead> = {}): UpdateLead {
  return {
    id: 10n,
    eventLeadRuleId: 5n,
    leadCreationBasis: 'attendee',
    description: 'Old description',
    partnerId: null,
    registrationIds: [1n],
    ...overrides,
  };
}

describe('planLeadUpdates (event_registration.py:119-183)', () => {
  test('a changed description field appends the updated registration line', () => {
    const plan = planLeadUpdates({
      registrations: [registration({ email: 'new@test.example.com' })],
      leads: [lead()],
      registrationsById: new Map(),
      newVals: { email: 'new@test.example.com' },
      trackedVals: new Map([
        [1n, { name: 'Reg Name', email: 'reg@test.example.com', phone: '0456', partner_id: null }],
      ]),
      contactOptions,
    });
    expect(plan.writes).toHaveLength(1);
    expect(plan.writes[0].leadIds).toEqual([10n]);
    expect(plan.writes[0].values.description).toBe(
      'Old description<br/>Updated registrations<br/><ol><li>Reg Name (new@test.example.com - 0456)</li></ol>',
    );
  });

  test('a changed shared field updates each attendee lead', () => {
    const plan = planLeadUpdates({
      registrations: [registration({ phone: '9999', leadIds: [10n, 11n] })],
      leads: [lead(), lead({ id: 11n })],
      registrationsById: new Map(),
      newVals: { phone: '9999' },
      trackedVals: new Map([
        [1n, { name: 'Reg Name', email: 'reg@test.example.com', phone: '0456', partner_id: null }],
      ]),
      contactOptions,
    });
    // phone is both a contact and a description field: one write per lead.
    expect(plan.writes).toHaveLength(2);
    expect(plan.writes.map((write) => write.leadIds)).toEqual([[10n], [11n]]);
    expect(plan.writes[0].values.phone).toBe('9999');
    expect(plan.writes[0].values.description).toContain('Updated registrations');
  });

  test('a partner change adds the registration contact fields to the values', () => {
    const plan = planLeadUpdates({
      registrations: [
        registration({
          email: 'constantin@test.example.com',
          phone: '0485112233',
          partner: makePartner(),
        }),
      ],
      leads: [lead()],
      registrationsById: new Map(),
      newVals: { partner_id: 20n },
      trackedVals: new Map([
        [
          1n,
          {
            name: 'Reg Name',
            email: 'constantin@test.example.com',
            phone: '0485112233',
            partner_id: null,
          },
        ],
      ]),
      contactOptions,
    });
    expect(plan.newVals).toEqual({
      partner_id: 20n,
      name: 'Reg Name',
      email: 'constantin@test.example.com',
      phone: '0485112233',
    });
    expect(plan.writes[0].values.partnerId).toBe(20n);
  });

  test('an order lead gets a contact and participant description without partner', () => {
    const linked: ContactRegistration = registration();
    const plan = planLeadUpdates({
      registrations: [registration()],
      leads: [lead({ leadCreationBasis: 'order', description: null })],
      registrationsById: new Map([[1n, linked]]),
      newVals: { partner_id: 21n },
      trackedVals: new Map(),
      contactOptions,
    });
    expect(plan.writes).toHaveLength(1);
    expect(plan.writes[0].values.description).toBe(
      'Participants<br/><ol><li>Reg Name (reg@test.example.com - 0456)</li></ol>',
    );
  });

  test('an order lead with another partner appends an updated description', () => {
    const plan = planLeadUpdates({
      registrations: [registration()],
      leads: [lead({ leadCreationBasis: 'order', description: 'Existing', partnerId: 30n })],
      registrationsById: new Map([[1n, registration()]]),
      newVals: { partner_id: 21n },
      trackedVals: new Map(),
      contactOptions,
    });
    expect(plan.writes[0].values.description).toBe(
      'Existing<br/>Updated registrations<br/><ol><li>Reg Name (reg@test.example.com - 0456) (updated)</li></ol>',
    );
  });

  test('without a written partner an order lead is untouched', () => {
    const plan = planLeadUpdates({
      registrations: [registration()],
      leads: [lead({ leadCreationBasis: 'order' })],
      registrationsById: new Map([[1n, registration()]]),
      newVals: { partner_id: null },
      trackedVals: new Map(),
      contactOptions,
    });
    expect(plan.writes).toEqual([]);
  });

  test('a registration without leads is skipped', () => {
    const plan = planLeadUpdates({
      registrations: [registration({ leadIds: [] })],
      leads: [lead()],
      registrationsById: new Map(),
      newVals: { email: 'new@test.example.com' },
      trackedVals: new Map(),
      contactOptions,
    });
    expect(plan.writes).toEqual([]);
  });
});
