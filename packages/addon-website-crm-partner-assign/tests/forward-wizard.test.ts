// Odoo 20 source: odoo-old/addons/website_crm_partner_assign/wizard/
// crm_forward_to_partner.py
import { describe, expect, test } from 'bun:test';

import {
  computeForwardAssignationDefaults,
  convertToAssignationLine,
  defaultForwardType,
  FORWARD_TYPE_SELECTION,
  getLeadPortalUrl,
  type ForwardLead,
  type ForwardPartner,
} from '../index';

function lead(overrides: Partial<ForwardLead> & { id: bigint }): ForwardLead {
  return {
    countryName: null,
    city: null,
    type: 'lead',
    partnerAssignedId: null,
    portalUrl: `https://example.com/my/lead/${overrides.id}`,
    ...overrides,
  };
}

function partner(overrides: Partial<ForwardPartner> & { id: bigint }): ForwardPartner {
  return {
    name: `Partner ${overrides.id}`,
    email: null,
    countryName: null,
    city: null,
    userId: null,
    ...overrides,
  };
}

describe('selection and URL (:115-125)', () => {
  test("the two forward types keep Odoo's labels", () => {
    expect(FORWARD_TYPE_SELECTION.map((entry) => entry.value)).toEqual(['single', 'assigned']);
    expect(FORWARD_TYPE_SELECTION[1]?.label).toBe(
      "several partners: automatic assignment, using GPS coordinates and partner's grades",
    );
  });

  test('the context value wins, single is the default', () => {
    expect(defaultForwardType('assigned')).toBe('assigned');
    expect(defaultForwardType('single')).toBe('single');
    expect(defaultForwardType(null)).toBe('single');
    expect(defaultForwardType('')).toBe('single');
  });

  test('the portal URL joins base, type and id', () => {
    expect(getLeadPortalUrl('https://example.com', 'opportunity', 7n)).toBe(
      'https://example.com/my/opportunity/7',
    );
  });
});

describe('convertToAssignationLine (:16-34)', () => {
  test('country then city are joined for both records', () => {
    expect(
      convertToAssignationLine(
        lead({ id: 1n, countryName: 'United Kingdom', city: 'Birmingham' }),
        partner({ id: 2n, countryName: 'Belgium', city: 'Wavre' }),
      ),
    ).toEqual({
      leadId: 1n,
      leadLocation: 'United Kingdom, Birmingham',
      partnerAssignedId: 2n,
      partnerLocation: 'Belgium, Wavre',
      leadLink: 'https://example.com/my/lead/1',
    });
  });

  test('no partner empties the partner values', () => {
    expect(convertToAssignationLine(lead({ id: 1n, city: 'Birmingham' }), null)).toEqual({
      leadId: 1n,
      leadLocation: 'Birmingham',
      partnerAssignedId: null,
      partnerLocation: '',
      leadLink: 'https://example.com/my/lead/1',
    });
  });
});

describe('computeForwardAssignationDefaults (default_get :36-57)', () => {
  const leads = [lead({ id: 1n, partnerAssignedId: 5n }), lead({ id: 2n, partnerAssignedId: 6n })];
  const partnerById = new Map([
    [5n, partner({ id: 5n, city: 'Wavre' })],
    [6n, partner({ id: 6n, city: 'London' })],
  ]);

  test('no active ids leaves the values untouched', () => {
    expect(
      computeForwardAssignationDefaults({
        activeIds: [],
        compositionMode: null,
        leads: [],
        partnerById,
        geoPartnerByLeadId: new Map(),
      }),
    ).toEqual({});
  });

  test('the manual mode uses the leads assigned partners and the first partner id', () => {
    const values = computeForwardAssignationDefaults({
      activeIds: [1n, 2n],
      compositionMode: null,
      leads,
      partnerById,
      geoPartnerByLeadId: new Map(),
    });
    expect(values.partnerId).toBe(5n);
    expect(values.assignationLines?.map((command) => command[2].partnerAssignedId)).toEqual([
      5n,
      6n,
    ]);
    expect(values.assignationLines?.[0]?.[2].partnerLocation).toBe('Wavre');
  });

  test('the mass mail mode uses the geo partner map and no partner id', () => {
    const values = computeForwardAssignationDefaults({
      activeIds: [1n, 2n],
      compositionMode: 'mass_mail',
      leads,
      partnerById,
      geoPartnerByLeadId: new Map([[1n, 6n]]),
    });
    expect(values.partnerId).toBeUndefined();
    expect(values.assignationLines?.map((command) => command[2].partnerAssignedId)).toEqual([
      6n,
      null,
    ]);
  });
});
