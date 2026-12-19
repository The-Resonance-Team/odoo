import { describe, expect, test } from 'bun:test';

import {
  ENRICH_FLAVOR_TEXT,
  buildEnrichTemplateValues,
  computeEnrichLeadPlan,
  planEnrichResponses,
  type EnrichCompanyData,
  type EnrichLeadRecord,
} from '../index';

// Odoo 20 source: odoo-old/addons/crm_iap_enrich/models/crm_lead.py:158-207.
// The payload is the simulator from odoo-old/addons/iap/tests/common.py.

const simulator: EnrichCompanyData = {
  name: 'Simulator INC',
  location: 'Simulator Street',
  city: 'SimCity',
  postal_code: '9876',
  country_code: 'BE',
  clearbit_id: 'idontknow',
  phone_numbers: ['+3269001122', '+32456001122'],
  twitter: 'testtwitter',
  facebook: 'testfacebook',
};

const emptyLead: EnrichLeadRecord = {
  partnerName: null,
  revealId: null,
  street: null,
  city: null,
  zip: null,
  phone: null,
  countryId: null,
  stateId: null,
};

describe('computeEnrichLeadPlan', () => {
  test('fills every empty lead field from the simulator payload', () => {
    expect(computeEnrichLeadPlan(emptyLead, simulator)).toEqual({
      values: {
        iapEnrichDone: true,
        partnerName: 'Simulator INC',
        revealId: 'idontknow',
        street: 'Simulator Street',
        city: 'SimCity',
        zip: '9876',
        phone: '+3269001122',
      },
      lookups: { countryCode: 'BE', stateCode: null, stateCountry: null },
    });
  });

  test('never overwrites a set lead field', () => {
    const plan = computeEnrichLeadPlan(
      {
        ...emptyLead,
        partnerName: 'Already set',
        revealId: 'existing',
        street: 'Old street',
        city: 'Old city',
        zip: '0000',
        phone: '+100',
      },
      simulator,
    );
    expect(plan.values).toEqual({ iapEnrichDone: true });
  });

  test('the country code is upper-cased and resolved when the lead has no country', () => {
    const plan = computeEnrichLeadPlan(emptyLead, { ...simulator, country_code: 'be' });
    expect(plan.lookups.countryCode).toBe('BE');
  });

  test('test_enrich_internals: an existing country scopes the state search to it', () => {
    // leads[0] already has a partner_name and gets country AU, state NSW.
    const plan = computeEnrichLeadPlan(
      { ...emptyLead, partnerName: 'Already set', countryId: 12n },
      { country_code: 'AU', state_code: 'NSW' },
    );
    expect(plan.values.partnerName).toBeUndefined();
    expect(plan.lookups).toEqual({ countryCode: null, stateCode: 'NSW', stateCountry: 'lead' });
  });

  test('a resolved country scopes the state search', () => {
    const plan = computeEnrichLeadPlan(emptyLead, { country_code: 'AU', state_code: 'NSW' });
    expect(plan.lookups).toEqual({ countryCode: 'AU', stateCode: 'NSW', stateCountry: 'resolved' });
  });

  test('the state code is not upper-cased', () => {
    const plan = computeEnrichLeadPlan(emptyLead, { country_code: 'DE', state_code: 'st' });
    expect(plan.lookups.stateCode).toBe('st');
  });

  test('no state search without a country', () => {
    const plan = computeEnrichLeadPlan(emptyLead, { state_code: 'NSW' });
    expect(plan.lookups).toEqual({ countryCode: null, stateCode: null, stateCountry: null });
  });

  test('no state search when the state is already set', () => {
    const plan = computeEnrichLeadPlan(
      { ...emptyLead, countryId: 12n, stateId: 34n },
      { country_code: 'AU', state_code: 'NSW' },
    );
    expect(plan.lookups).toEqual({ countryCode: null, stateCode: null, stateCountry: null });
  });

  test('the first phone number is taken, even an empty one, only for a non-empty list', () => {
    expect(computeEnrichLeadPlan(emptyLead, { phone_numbers: [''] }).values.phone).toBe('');
    expect(computeEnrichLeadPlan(emptyLead, { phone_numbers: [] }).values.phone).toBeUndefined();
    expect(
      computeEnrichLeadPlan({ ...emptyLead, phone: '+1' }, simulator).values.phone,
    ).toBeUndefined();
  });
});

describe('planEnrichResponses', () => {
  const response = {
    '7': simulator,
    '8': false as const,
    '9': {} as EnrichCompanyData,
  };

  test('an empty, false or missing payload is not-found; data is enriched', () => {
    expect(planEnrichResponses([7n, 8n, 9n, 10n], response)).toEqual([
      { leadId: 7n, status: 'enriched', data: simulator },
      { leadId: 8n, status: 'not-found' },
      { leadId: 9n, status: 'not-found' },
      { leadId: 10n, status: 'not-found' },
    ]);
  });

  test('keeps the given lead order', () => {
    expect(planEnrichResponses([10n, 7n], response).map((entry) => entry.leadId)).toEqual([
      10n,
      7n,
    ]);
  });
});

describe('buildEnrichTemplateValues', () => {
  test('adds the flavor text to a copy of the payload', () => {
    const payload: EnrichCompanyData = { name: 'Simulator INC' };
    const values = buildEnrichTemplateValues(payload);
    expect(values).toEqual({ name: 'Simulator INC', flavor_text: ENRICH_FLAVOR_TEXT });
    expect(payload).toEqual({ name: 'Simulator INC' });
  });

  test('overwrites an existing flavor_text like the source assignment', () => {
    expect(buildEnrichTemplateValues({ flavor_text: 'old' }, 'custom')).toEqual({
      flavor_text: 'custom',
    });
  });
});
