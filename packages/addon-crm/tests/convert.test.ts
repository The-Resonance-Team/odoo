import { describe, expect, test } from 'bun:test';

import {
  canConvertOpportunity,
  computeConvertOpportunityValues,
  computeConvertTeamId,
} from '../index';

// Odoo 20 source: odoo-old/addons/crm/models/crm_lead.py.
//   convert_opportunity         :1831-1842
//   _convert_opportunity_data   :1814-1829

const now = new Date('2026-12-10T12:00:00Z');

describe('canConvertOpportunity (convert_opportunity, crm_lead.py:1831-1842)', () => {
  // Odoo case: test_crm_lead_convert.py:126-151 (test_lead_convert_base_corner_cases).
  test('an active pending lead is converted', () => {
    expect(canConvertOpportunity({ active: true, wonStatus: 'pending' })).toBe(true);
  });

  test('an archived lead is skipped', () => {
    // :127-135 archive then convert: the lead stays a lead.
    expect(canConvertOpportunity({ active: false, wonStatus: 'pending' })).toBe(false);
  });

  test('a won lead is skipped', () => {
    // :142-150 action_set_won then convert: the lead stays a lead.
    expect(canConvertOpportunity({ active: true, wonStatus: 'won' })).toBe(false);
  });
});

describe('computeConvertTeamId (_convert_opportunity_data, crm_lead.py:1819)', () => {
  test('the given team wins over the lead team', () => {
    // Odoo case: test_crm_lead_convert.py:165-173 (test_lead_convert_base_w_team).
    expect(computeConvertTeamId({ teamId: 9n, currentTeamId: 3n })).toBe(9n);
  });

  test('without a given team the lead team is used', () => {
    expect(computeConvertTeamId({ teamId: null, currentTeamId: 3n })).toBe(3n);
  });

  test('no team on either side stays empty', () => {
    expect(computeConvertTeamId({ teamId: null, currentTeamId: null })).toBeNull();
  });
});

describe('computeConvertOpportunityValues (_convert_opportunity_data, crm_lead.py:1814-1829)', () => {
  const base = {
    partnerId: null as bigint | null,
    customerId: null as bigint | null,
    stageId: 10n as bigint | null,
    foundStageId: 1n as bigint | null,
    now,
  };

  test('a new customer is written and the stage kept', () => {
    // Odoo case: test_crm_lead_convert.py:103-124 (test_lead_convert_base:
    // contact_2 is set on the lead, its stage does not change).
    expect(computeConvertOpportunityValues({ ...base, customerId: 42n })).toEqual({
      type: 'opportunity',
      dateConversion: now,
      partnerId: 42n,
    });
  });

  test('an existing partner is kept without a partner write', () => {
    // Odoo case: test_crm_lead_convert.py:289-311 (test_lead_convert_same_partner).
    const values = computeConvertOpportunityValues({ ...base, partnerId: 42n, customerId: 42n });
    expect(values).toEqual({ type: 'opportunity', dateConversion: now });
    expect('partnerId' in values).toBe(false);
  });

  test('an empty customer clears the partner', () => {
    // :1824-1825 customer.id if customer else False.
    expect(computeConvertOpportunityValues({ ...base, partnerId: 42n })).toEqual({
      type: 'opportunity',
      dateConversion: now,
      partnerId: null,
    });
  });

  test('a lead without stage gets the found stage', () => {
    // Odoo case: test_crm_lead_convert.py:519-... (test_lead_convert_batch_internals:
    // lead_w_partner has no stage and gets the sales team default).
    expect(computeConvertOpportunityValues({ ...base, stageId: null, foundStageId: 7n })).toEqual({
      type: 'opportunity',
      dateConversion: now,
      stageId: 7n,
    });
  });

  test('an existing stage is not replaced', () => {
    // :1826 only a missing stage searches.
    const values = computeConvertOpportunityValues({ ...base, foundStageId: 7n });
    expect('stageId' in values).toBe(false);
  });

  test('the found stage may be empty', () => {
    expect(computeConvertOpportunityValues({ ...base, stageId: null, foundStageId: null })).toEqual(
      {
        type: 'opportunity',
        dateConversion: now,
        stageId: null,
      },
    );
  });
});
