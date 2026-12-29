import { describe, expect, test } from 'bun:test';

import type { CompanyData, StateRef } from '../index';
import { findStateId, leadValsFromResponse } from '../index';

const DE_ID = 1n;
const ST_STATE: StateRef = { id: 10n, code: 'st', countryId: DE_ID };

// The DnB company payload from addons/iap/tests/common.py
// (_get_iap_dnb_company_data), the one Odoo's test_mine_wcompany mines.
const DNB_COMPANY: CompanyData = {
  city: 'Mönchengladbach',
  country_code: 'DE',
  domain: 'Heinrich.de',
  duns: '123456789',
  name: 'Heinrich GmbH',
  phone: '4930499193937',
  state_code: 'st',
  street: 'Mennrather Str. 123456',
  zip: '41179',
};

describe('leadValsFromResponse (crm_iap_lead_helpers.py:32-53)', () => {
  // Odoo tests/test_lead_mine.py:59-93 (test_mine_wcompany) asserts these
  // values on the created lead.
  test('maps one mined company like test_mine_wcompany', () => {
    const vals = leadValsFromResponse({
      leadType: 'lead',
      teamId: 20n,
      tagIds: [4n, 5n],
      userId: 30n,
      companyData: DNB_COMPANY,
      countries: [{ id: DE_ID, code: 'DE' }],
      states: [ST_STATE],
    });
    expect(vals.name).toBe("Heinrich GmbH's opportunity");
    expect(vals.type).toBe('lead');
    expect(vals.team_id).toBe(20n);
    expect(vals.user_id).toBe(30n);
    expect(vals.tag_ids).toEqual([6, 0, [4n, 5n]]);
    expect(vals.reveal_id).toBe('123456789');
    expect(vals.partner_name).toBe('Heinrich GmbH');
    expect(vals.phone).toBe('4930499193937');
    expect(vals.street).toBe('Mennrather Str. 123456');
    expect(vals.website).toBe('https://Heinrich.de');
    expect(vals.zip).toBe('41179');
    expect(vals.city).toBe('Mönchengladbach');
    expect(vals.country_id).toBe(DE_ID);
    expect(vals.state_id).toBe(10n);
  });

  test('falls back to country_code, postal_code, location, email and phone numbers', () => {
    const vals = leadValsFromResponse({
      leadType: 'opportunity',
      teamId: null,
      tagIds: [],
      userId: null,
      companyData: {
        country_code: 'BE',
        location: 'Simulator Street',
        postal_code: '9876',
        email: ['info@example.com', 'info2@example.com'],
        phone_numbers: ['+3269001122', '+32456001122'],
      },
      countries: [
        { id: 2n, code: 'BE' },
        { id: 1n, code: 'DE' },
      ],
    });
    expect(vals.email_from).toBe('info@example.com');
    expect(vals.phone).toBe('+3269001122');
    expect(vals.street).toBe('Simulator Street');
    expect(vals.zip).toBe('9876');
    expect(vals.website).toBeNull();
    expect(vals.country_id).toBe(2n);
    expect(vals.state_id).toBeNull();
  });

  test('an explicit country_id wins and clearbit_id backs reveal_id', () => {
    const vals = leadValsFromResponse({
      leadType: 'lead',
      teamId: null,
      tagIds: [],
      userId: null,
      companyData: { country_id: 5n, country_code: 'DE', clearbit_id: '123_ClearbitID' },
    });
    expect(vals.country_id).toBe(5n);
    expect(vals.reveal_id).toBe('123_ClearbitID');
    expect(vals.name).toBe("'s opportunity");
    expect(vals.partner_name).toBe('');
    expect(vals.email_from).toBe('');
    expect(vals.phone).toBe('');
    expect(vals.city).toBe('');
    expect(vals.zip).toBe('');
    expect(vals.street).toBe('');
    expect(vals.street2).toBeNull();
  });
});

describe('findStateId (crm_iap_lead_helpers.py:60-65)', () => {
  const states: StateRef[] = [
    { id: 10n, code: 'st', countryId: 1n },
    { id: 11n, code: 'bw', countryId: 2n },
  ];

  test('matches code and country', () => {
    expect(findStateId('st', 1n, states)).toBe(10n);
    expect(findStateId('bw', 2n, states)).toBe(11n);
  });

  test('a wrong country or a missing code has no match', () => {
    expect(findStateId('st', 2n, states)).toBeNull();
    expect(findStateId(null, 1n, states)).toBeNull();
    expect(findStateId('zz', 1n, states)).toBeNull();
  });
});
