import { describe, expect, test } from 'bun:test';

import {
  computeMergedRegistrationIds,
  computeRegistrationCount,
  getLeadMergeFields,
} from '../index';

// Odoo 20 source: odoo-old/addons/event_crm/models/crm_lead.py
// (_compute_registration_count :21-24, _merge_dependences :26-32,
// _merge_get_fields :34-35).

describe('computeRegistrationCount (crm_lead.py:21-24)', () => {
  test('the count is the length of the registration recordset', () => {
    expect(computeRegistrationCount([1n, 2n])).toBe(2);
    expect(computeRegistrationCount([])).toBe(0);
  });
});

describe('getLeadMergeFields (crm_lead.py:34-35)', () => {
  test('the registration rule and source event are added to the parent fields', () => {
    expect(getLeadMergeFields(['name', 'partner_id'])).toEqual([
      'name',
      'partner_id',
      'event_lead_rule_id',
      'event_id',
    ]);
  });
});

describe('computeMergedRegistrationIds (crm_lead.py:26-32)', () => {
  test('all opportunity registrations are linked once, first occurrence first', () => {
    expect(
      computeMergedRegistrationIds([
        { registrationIds: [1n, 2n] },
        { registrationIds: [2n, 3n] },
        { registrationIds: [] },
      ]),
    ).toEqual([1n, 2n, 3n]);
  });
});
