// Odoo 20 source: odoo-old/addons/website_crm_partner_assign/models/crm_lead.py
// Odoo case: addons/website_crm_partner_assign/tests/test_partner_assign.py
// test_partner_assign asserts an assigned lead gets date_partner_assign.
import { describe, expect, test } from 'bun:test';

import {
  addPartnerCoordinates,
  appendMergePartnerFields,
  buildNoCountryNotification,
  buildPartnerCoordinates,
  computeActionAssignPartner,
  computeDatePartnerAssign,
  CRM_LEAD_MERGE_PARTNER_FIELDS,
  groupLeadsByAssignedSalesman,
  planPartnerAssignment,
  selectLeadsForGeoLocalize,
  splitLeadsByCountry,
  type AssignedSalesmanLead,
  type AssignmentLead,
  type CountryLead,
} from '../index';

describe('computeDatePartnerAssign (_compute_date_partner_assign :29-35)', () => {
  test('an assigned lead gets today', () => {
    expect(computeDatePartnerAssign({ partnerAssignedId: 4n, today: '2026-12-24' })).toBe(
      '2026-12-24',
    );
  });

  test('an unassigned lead clears the date', () => {
    expect(computeDatePartnerAssign({ partnerAssignedId: null, today: '2026-12-24' })).toBeNull();
  });
});

describe('merge fields (_merge_get_fields :64-67)', () => {
  test('the four partner fields are appended after the parent ones', () => {
    expect(appendMergePartnerFields(['name', 'email_from'])).toEqual([
      'name',
      'email_from',
      ...CRM_LEAD_MERGE_PARTNER_FIELDS,
    ]);
  });

  test('the constant is the exact Odoo list', () => {
    expect([...CRM_LEAD_MERGE_PARTNER_FIELDS]).toEqual([
      'partner_latitude',
      'partner_longitude',
      'partner_assigned_id',
      'date_partner_assign',
    ]);
  });
});

describe('groupLeadsByAssignedSalesman (assign_salesman_of_assigned_partner :69-78)', () => {
  function lead(overrides: Partial<AssignedSalesmanLead>): AssignedSalesmanLead {
    return {
      id: 1n,
      active: true,
      probability: 10,
      partnerAssignedId: 10n,
      partnerSalesmanId: 7n,
      salesmanId: null,
      ...overrides,
    };
  }

  test('active leads below 100% are grouped by the partner salesman', () => {
    const groups = groupLeadsByAssignedSalesman([
      lead({ id: 1n }),
      lead({ id: 2n }),
      lead({ id: 3n, partnerSalesmanId: 8n }),
    ]);
    expect(groups).toEqual([
      { salesmanId: 7n, leadIds: [1n, 2n] },
      { salesmanId: 8n, leadIds: [3n] },
    ]);
  });

  test('inactive leads, won leads, leads without partner and same-salesman leads are skipped', () => {
    expect(
      groupLeadsByAssignedSalesman([
        lead({ id: 1n, active: false }),
        lead({ id: 2n, probability: 100 }),
        lead({ id: 3n, partnerAssignedId: null }),
        lead({ id: 4n, salesmanId: 7n }),
      ]),
    ).toEqual([]);
  });

  test('a partner without user groups under null when the lead has a salesman', () => {
    expect(
      groupLeadsByAssignedSalesman([lead({ id: 5n, partnerSalesmanId: null, salesmanId: 3n })]),
    ).toEqual([{ salesmanId: null, leadIds: [5n] }]);
  });

  test('a partner without user and a lead without salesman are equal and skipped', () => {
    expect(
      groupLeadsByAssignedSalesman([lead({ id: 6n, partnerSalesmanId: null, salesmanId: null })]),
    ).toEqual([]);
  });
});

describe('action_assign_partner (:80-93)', () => {
  const leads: CountryLead[] = [
    { id: 1n, name: 'Alpha', countryId: 20n },
    { id: 2n, name: 'Beta', countryId: null },
    { id: 3n, name: 'Gamma', countryId: 21n },
    { id: 4n, name: 'Delta', countryId: null },
  ];

  test('leads are split keeping order', () => {
    const split = splitLeadsByCountry(leads);
    expect(split.withCountry.map((lead) => lead.id)).toEqual([1n, 3n]);
    expect(split.withoutCountry.map((lead) => lead.id)).toEqual([2n, 4n]);
  });

  test('the notification names every lead without country', () => {
    expect(buildNoCountryNotification(['Beta', 'Delta'])).toEqual({
      type: 'danger',
      title: 'Warning',
      message: 'There is no country set in addresses for Beta, Delta.',
    });
  });

  test('no leads without country means no notification', () => {
    expect(buildNoCountryNotification([])).toBeNull();
  });

  test('the plan keeps the leads with country and builds the notification', () => {
    const plan = computeActionAssignPartner(leads);
    expect(plan.leadsWithCountry).toEqual([1n, 3n]);
    expect(plan.notification?.message).toBe(
      'There is no country set in addresses for Beta, Delta.',
    );
  });
});

describe('assign_geo_localize (:115-136)', () => {
  test('both coordinates are written back', () => {
    expect(buildPartnerCoordinates(50.5, 4.5)).toEqual({
      partnerLatitude: 50.5,
      partnerLongitude: 4.5,
    });
  });

  test('a zero coordinate is falsy, like Python', () => {
    expect(buildPartnerCoordinates(0, 4.5)).toBeNull();
    expect(buildPartnerCoordinates(50.5, 0)).toBeNull();
  });

  test('NaN is truthy, like Python', () => {
    expect(buildPartnerCoordinates(Number.NaN, 4.5)).not.toBeNull();
  });

  test('located leads are skipped, country-less leads are skipped, addresses are copied', () => {
    const candidates = selectLeadsForGeoLocalize([
      {
        id: 1n,
        latitude: 1,
        longitude: 2,
        countryId: 3n,
        street: 'A',
        zip: '1',
        city: 'X',
        stateName: 'S',
        countryName: 'C',
      },
      {
        id: 2n,
        latitude: 1,
        longitude: 0,
        countryId: 3n,
        street: 'B',
        zip: '2',
        city: 'Y',
        stateName: 'T',
        countryName: 'D',
      },
      {
        id: 3n,
        latitude: 0,
        longitude: 0,
        countryId: null,
        street: 'C',
        zip: '3',
        city: 'Z',
        stateName: null,
        countryName: null,
      },
    ]);
    expect(candidates).toEqual([
      {
        leadId: 2n,
        address: { street: 'B', zip: '2', city: 'Y', stateName: 'T', countryName: 'D' },
      },
    ]);
  });

  test('the customer values gain the coordinates without mutating the base', () => {
    const base = { name: 'Fry' };
    expect(addPartnerCoordinates(base, { latitude: 1.5, longitude: -2.5 })).toEqual({
      name: 'Fry',
      partnerLatitude: 1.5,
      partnerLongitude: -2.5,
    });
    expect(base).toEqual({ name: 'Fry' });
  });
});

describe('planPartnerAssignment (assign_partner :95-113)', () => {
  function assignmentLead(id: bigint, overrides: Partial<AssignmentLead> = {}): AssignmentLead {
    return {
      id,
      latitude: 0,
      longitude: 0,
      countryId: 10n,
      street: 'Street',
      zip: '1000',
      city: 'City',
      stateName: 'State',
      countryName: 'Country',
      ...overrides,
    };
  }

  const partners = new Map([
    [7n, { id: 7n, salesmanUserIds: [3n] }],
    [8n, { id: 8n, salesmanUserIds: [] }],
  ]);

  test('an explicit partner is carried to every lead', () => {
    const steps = planPartnerAssignment({
      leads: [assignmentLead(1n, { latitude: 1, longitude: 2 }), assignmentLead(2n)],
      explicitPartnerId: 7n,
      partnerByLeadId: new Map(),
      partnerById: partners,
      unavailableTagId: 9n,
    });
    expect(steps.map((step) => step.partnerId)).toEqual([7n, 7n]);
    expect(steps[0]?.geoLocalize).toBeNull();
    expect(steps[0]?.salesmanUserIds).toEqual([3n]);
    expect(steps[1]?.geoLocalize?.leadId).toBe(2n);
  });

  test('the found partner is carried to the next lead when the geo search misses it', () => {
    const steps = planPartnerAssignment({
      leads: [assignmentLead(1n), assignmentLead(2n), assignmentLead(3n)],
      explicitPartnerId: null,
      partnerByLeadId: new Map([[2n, 8n]]),
      partnerById: partners,
      unavailableTagId: 9n,
    });
    expect(steps.map((step) => step.partnerId)).toEqual([null, 8n, 8n]);
    expect(steps.map((step) => step.tagId)).toEqual([9n, null, null]);
    expect(steps[0]?.geoLocalize).toBeNull();
    expect(steps[1]?.geoLocalize?.leadId).toBe(2n);
    expect(steps[2]?.geoLocalize?.leadId).toBe(3n);
  });
});
