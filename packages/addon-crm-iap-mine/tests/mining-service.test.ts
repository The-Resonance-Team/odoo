import { describe, expect, test } from 'bun:test';

import { classifyMiningResponse, iapContactMiningEndpoint, prepareIapPayload } from '../index';

describe('_prepare_iap_payload (:167-189)', () => {
  const countries = [
    {
      code: 'DE',
      states: [
        { id: 10n, code: 'st' },
        { id: 11n, code: 'bw' },
      ],
    },
    { code: 'US', states: [{ id: 20n, code: 'CA' }] },
  ];

  test('groups selected states per country', () => {
    expect(
      prepareIapPayload({
        leadNumber: 3,
        countries,
        stateIds: [11n, 20n, 99n],
        filterOnSize: false,
        companySizeMin: 1,
        companySizeMax: 100,
        industries: [],
      }),
    ).toEqual({
      lead_number: 3,
      search_type: 'companies',
      countries: [
        { code: 'DE', states: ['bw'] },
        { code: 'US', states: ['CA'] },
      ],
    });
  });

  test('adds size and SIC groups only when set', () => {
    expect(
      prepareIapPayload({
        leadNumber: 5,
        countries: [],
        stateIds: [],
        filterOnSize: true,
        companySizeMin: 10,
        companySizeMax: 50,
        industries: [{ sicGroup: 42 }, { sicGroup: 1 }, { sicGroup: 42 }],
      }),
    ).toEqual({
      lead_number: 5,
      search_type: 'companies',
      countries: [],
      company_size_min: 10,
      company_size_max: 50,
      sic_groups: [42, 1, 42],
    });
  });
});

describe('_perform_request response branches (:191-224)', () => {
  const company = { name: 'Heinrich GmbH' };

  test('a credit error wins over data', () => {
    expect(classifyMiningResponse({ credit_error: true, data: [company] })).toEqual({
      errorType: 'credits',
      state: 'error',
      data: null,
    });
  });

  test('empty or missing data is no result with no state change', () => {
    expect(classifyMiningResponse({ credit_error: false, data: [] })).toEqual({
      errorType: 'no_result',
      state: null,
      data: null,
    });
    expect(classifyMiningResponse({})).toEqual({
      errorType: 'no_result',
      state: null,
      data: null,
    });
  });

  test('data is returned unchanged', () => {
    expect(classifyMiningResponse({ credit_error: false, data: [company] })).toEqual({
      errorType: null,
      state: null,
      data: [company],
    });
  });
});

describe('_iap_contact_mining endpoint (:226-228)', () => {
  test('uses the default or the configured endpoint', () => {
    expect(iapContactMiningEndpoint()).toBe(
      'https://iap-services.odoo.com/api/dnb/1/search_by_criteria',
    );
    expect(iapContactMiningEndpoint('https://iap.example.com')).toBe(
      'https://iap.example.com/api/dnb/1/search_by_criteria',
    );
  });
});
