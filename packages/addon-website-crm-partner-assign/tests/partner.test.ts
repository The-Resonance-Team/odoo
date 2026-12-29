// Odoo 20 source: odoo-old/addons/website_crm_partner_assign/models/res_partner.py
// Odoo case: addons/website_crm_partner_assign/tests/test_res_partner.py
// TestResPartnerWAssign.test_fields_opportunity_count expects 5/4/2/2.
import { describe, expect, test } from 'bun:test';

import {
  computeImplementedPartnerCount,
  computeOpportunityCounts,
  computePartnerDefaultValues,
  computePartnerWeight,
  isContactOpportunity,
  PARTNER_ADDRESS_FIELDS,
  PARTNER_GRADE_WEIGHT_DEFAULT,
  selectPartnersToGeoLocalize,
} from '../index';

describe('computePartnerDefaultValues (default_get :9-19)', () => {
  const base = {
    requestedFields: ['grade_id', 'activation'],
    defaults: {},
    setDefaultGradeActivation: true,
    lowestGradeId: 3n,
    lowestActivationId: 4n,
  };

  test('without the context flag nothing changes', () => {
    expect(computePartnerDefaultValues({ ...base, setDefaultGradeActivation: false })).toEqual({});
  });

  test('the lowest grade and activation fill missing requested defaults', () => {
    expect(computePartnerDefaultValues(base)).toEqual({ grade_id: 3n, activation: 4n });
  });

  test('existing defaults win, and zero is treated as missing', () => {
    expect(
      computePartnerDefaultValues({ ...base, defaults: { grade_id: 9n, activation: 0n } }),
    ).toEqual({ grade_id: 9n, activation: 4n });
  });

  test('unrequested fields are not touched', () => {
    expect(computePartnerDefaultValues({ ...base, requestedFields: ['grade_id'] })).toEqual({
      grade_id: 3n,
    });
  });

  test('the input defaults are not mutated', () => {
    const defaults = { grade_id: 9n };
    computePartnerDefaultValues({ ...base, defaults });
    expect(defaults).toEqual({ grade_id: 9n });
  });
});

describe('computeImplementedPartnerCount (_compute_implemented_partner_count :42-52)', () => {
  test('grouped counts are mapped, missing partners get zero', () => {
    const counts = computeImplementedPartnerCount(
      [1n, 2n, 3n],
      [
        { assignedPartnerId: 1n, count: 4 },
        { assignedPartnerId: 3n, count: 2 },
      ],
    );
    expect([...counts]).toEqual([
      [1n, 4],
      [2n, 0],
      [3n, 2],
    ]);
  });
});

describe('computePartnerWeight (_compute_partner_weight :54-57)', () => {
  test('the grade weight wins, no grade means zero', () => {
    expect(computePartnerWeight(42)).toBe(42);
    expect(computePartnerWeight(null)).toBe(0);
    expect(PARTNER_GRADE_WEIGHT_DEFAULT).toBe(1);
  });
});

describe('isContactOpportunity (_get_contact_opportunities_domain :59-61)', () => {
  test('either the assigned or the lead partner in the hierarchy matches', () => {
    expect(
      isContactOpportunity({ assignedPartnerId: 2n, partnerId: null, allPartnerIds: [1n, 2n] }),
    ).toBe(true);
    expect(
      isContactOpportunity({ assignedPartnerId: null, partnerId: 2n, allPartnerIds: [1n, 2n] }),
    ).toBe(true);
    expect(
      isContactOpportunity({ assignedPartnerId: 3n, partnerId: 4n, allPartnerIds: [1n, 2n] }),
    ).toBe(false);
    expect(
      isContactOpportunity({ assignedPartnerId: null, partnerId: null, allPartnerIds: [1n, 2n] }),
    ).toBe(false);
  });
});

describe('computeOpportunityCounts (_compute_opportunity_count :63-84)', () => {
  // The crm test fixture: company 1, contact 2 under it, contacts 3 and 4 under 2.
  // Leads: one on the company, one on 2, two on 3, one without partner; the
  // website addon assigns the two last leads to contact 4.
  const parentByPartnerId = new Map<bigint, bigint | null>([
    [1n, null],
    [2n, 1n],
    [3n, 2n],
    [4n, 2n],
  ]);

  test('counts walk both parent chains and match test_fields_opportunity_count', () => {
    const counts = computeOpportunityCounts({
      partnerIds: [1n, 2n, 3n, 4n],
      rows: [
        { assignedPartnerId: 4n, partnerId: 3n, count: 1 },
        { assignedPartnerId: 4n, partnerId: null, count: 1 },
        { assignedPartnerId: null, partnerId: 1n, count: 1 },
        { assignedPartnerId: null, partnerId: 2n, count: 1 },
        { assignedPartnerId: null, partnerId: 3n, count: 1 },
      ],
      parentByPartnerId,
    });
    expect([...counts]).toEqual([
      [1n, 5],
      [2n, 4],
      [3n, 2],
      [4n, 2],
    ]);
  });

  test('a partner met through both chains is counted once per row', () => {
    const counts = computeOpportunityCounts({
      partnerIds: [1n],
      rows: [{ assignedPartnerId: 1n, partnerId: 1n, count: 3 }],
      parentByPartnerId: new Map([[1n, null]]),
    });
    expect(counts.get(1n)).toBe(3);
  });

  test('a parent cycle stops instead of looping forever', () => {
    const counts = computeOpportunityCounts({
      partnerIds: [9n],
      rows: [{ assignedPartnerId: 1n, partnerId: null, count: 1 }],
      parentByPartnerId: new Map([
        [1n, 2n],
        [2n, 1n],
      ]),
    });
    expect(counts.get(9n)).toBe(0);
  });

  test('partners outside the requested set do not stop the walk', () => {
    const counts = computeOpportunityCounts({
      partnerIds: [1n],
      rows: [{ assignedPartnerId: 3n, partnerId: null, count: 2 }],
      parentByPartnerId,
    });
    expect(counts.get(1n)).toBe(2);
  });
});

describe('selectPartnersToGeoLocalize (write :86-100)', () => {
  const partners = [
    { id: 1n, hasGrade: true, hasDateLocalization: true },
    { id: 2n, hasGrade: true, hasDateLocalization: false },
    { id: 3n, hasGrade: false, hasDateLocalization: true },
  ];

  test("the address field set is Odoo's", () => {
    expect([...PARTNER_ADDRESS_FIELDS]).toEqual([
      'street',
      'zip',
      'city',
      'state_id',
      'country_id',
    ]);
  });

  test('a portal address change re-geolocates graded, localized partners', () => {
    expect(
      selectPartnersToGeoLocalize({
        isPortalUser: true,
        changedFields: ['email_from', 'city'],
        partners,
      }),
    ).toEqual([1n]);
  });

  test('non-portal users and non-address changes do nothing', () => {
    expect(
      selectPartnersToGeoLocalize({ isPortalUser: false, changedFields: ['city'], partners }),
    ).toEqual([]);
    expect(
      selectPartnersToGeoLocalize({ isPortalUser: true, changedFields: ['phone'], partners }),
    ).toEqual([]);
  });
});
