import { describe, expect, test } from 'bun:test';

import {
  US_JURISDICTION_TYPES,
  US_STATE_DOMAIN,
  usChildTaxContext,
  usChildTaxDomain,
  usCityContext,
  usCityDomain,
  usCountyContext,
  usCountyDomain,
  usJurisdictionOnchange,
  usParentTaxFieldVisible,
  usTaxJurisdictionVisibility,
} from '@odoo/addon-l10n-us-account';

describe('US jurisdiction selection and domains (account_tax.py:9-36)', () => {
  test('pins the selection', () => {
    expect(US_JURISDICTION_TYPES).toEqual([
      { value: 'state', label: 'State' },
      { value: 'county', label: 'County' },
      { value: 'city', label: 'City' },
      { value: 'special', label: 'Special' },
    ]);
  });

  test('builds the state, county and city domains', () => {
    expect(US_STATE_DOMAIN).toEqual([['country_id.code', '=', 'US']]);
    expect(usCountyDomain(7n)).toEqual([['state_id', '=', 7n]]);
    expect(usCityDomain(null)).toEqual([['state_id', '=', null]]);
  });
});

describe('usJurisdictionOnchange (account_tax.py:62-69)', () => {
  test('an empty type clears the state and both child jurisdictions', () => {
    expect(
      usJurisdictionOnchange({
        jurisdictionType: null,
        stateId: 5n,
        county: { id: 1n, stateId: 5n },
        city: { id: 2n, stateId: 5n },
      }),
    ).toEqual({ stateId: null, countyId: null, cityId: null });
  });

  test('county survives only for type county and its own state', () => {
    expect(
      usJurisdictionOnchange({
        jurisdictionType: 'county',
        stateId: 5n,
        county: { id: 1n, stateId: 5n },
        city: { id: 2n, stateId: 5n },
      }),
    ).toEqual({ stateId: 5n, countyId: 1n, cityId: null });
    expect(
      usJurisdictionOnchange({
        jurisdictionType: 'county',
        stateId: 5n,
        county: { id: 1n, stateId: 6n },
        city: null,
      }),
    ).toEqual({ stateId: 5n, countyId: null, cityId: null });
  });

  test('city survives only for type city and its own state', () => {
    expect(
      usJurisdictionOnchange({
        jurisdictionType: 'city',
        stateId: 5n,
        county: { id: 1n, stateId: 5n },
        city: { id: 2n, stateId: 5n },
      }),
    ).toEqual({ stateId: 5n, countyId: null, cityId: 2n });
  });

  test('state and special clear both child jurisdictions', () => {
    for (const jurisdictionType of ['state', 'special'] as const) {
      expect(
        usJurisdictionOnchange({
          jurisdictionType,
          stateId: 5n,
          county: { id: 1n, stateId: 5n },
          city: { id: 2n, stateId: 5n },
        }),
      ).toEqual({ stateId: 5n, countyId: null, cityId: null });
    }
  });

  test('an unset state keeps a county whose state is also unset (False == False)', () => {
    expect(
      usJurisdictionOnchange({
        jurisdictionType: 'county',
        stateId: null,
        county: { id: 1n, stateId: null },
        city: null,
      }),
    ).toEqual({ stateId: null, countyId: 1n, cityId: null });
  });
});

describe('tax form visibility (account_tax_views.xml:9-23)', () => {
  test('the US group needs a US sale/purchase tax that is not a group', () => {
    expect(
      usTaxJurisdictionVisibility({
        countryCode: 'US',
        typeTaxUse: 'sale',
        amountType: 'percent',
        jurisdictionType: null,
      }).showUsGroup,
    ).toBe(true);
    expect(
      usTaxJurisdictionVisibility({
        countryCode: 'US',
        typeTaxUse: 'purchase',
        amountType: 'fixed',
        jurisdictionType: null,
      }).showUsGroup,
    ).toBe(true);
    expect(
      usTaxJurisdictionVisibility({
        countryCode: 'US',
        typeTaxUse: 'sale',
        amountType: 'group',
        jurisdictionType: null,
      }).showUsGroup,
    ).toBe(false);
    expect(
      usTaxJurisdictionVisibility({
        countryCode: 'VN',
        typeTaxUse: 'sale',
        amountType: 'percent',
        jurisdictionType: null,
      }).showUsGroup,
    ).toBe(false);
    expect(
      usTaxJurisdictionVisibility({
        countryCode: 'US',
        typeTaxUse: 'none',
        amountType: 'percent',
        jurisdictionType: null,
      }).showUsGroup,
    ).toBe(false);
  });

  test('state, county and city show and become required with their type', () => {
    const county = usTaxJurisdictionVisibility({
      countryCode: 'US',
      typeTaxUse: 'sale',
      amountType: 'percent',
      jurisdictionType: 'county',
    });
    expect(county.showState).toBe(true);
    expect(county.requireState).toBe(true);
    expect(county.showCounty).toBe(true);
    expect(county.requireCounty).toBe(true);
    expect(county.showCity).toBe(false);
    const city = usTaxJurisdictionVisibility({
      countryCode: 'US',
      typeTaxUse: 'sale',
      amountType: 'percent',
      jurisdictionType: 'city',
    });
    expect(city.showCity).toBe(true);
    expect(city.requireCity).toBe(true);
    expect(city.showCounty).toBe(false);
    const none = usTaxJurisdictionVisibility({
      countryCode: 'US',
      typeTaxUse: 'sale',
      amountType: 'percent',
      jurisdictionType: null,
    });
    expect(none.showState).toBe(false);
    expect(none.requireState).toBe(false);
  });
});

describe('child tax fields (account_tax_views.xml:24-47)', () => {
  test('the child field hides when a parent is set', () => {
    expect(usParentTaxFieldVisible(null, null)).toBe(true);
    expect(usParentTaxFieldVisible(1n, null)).toBe(false);
    expect(usParentTaxFieldVisible(null, 2n)).toBe(false);
  });

  test('the child domain excludes self and taxes that are already children', () => {
    expect(usChildTaxDomain(9n)).toEqual([
      ['id', '!=', 9n],
      ['l10n_us_exempt_parent_tax_id', '=', false],
      ['l10n_us_nontaxable_parent_tax_id', '=', false],
    ]);
  });

  test('contexts carry the Odoo default keys', () => {
    expect(usCountyContext(5n)).toEqual({ default_state_id: 5n });
    expect(usCityContext(5n, 3n)).toEqual({ default_state_id: 5n, default_country_id: 3n });
    expect(
      usChildTaxContext({
        typeTaxUse: 'sale',
        countryId: 3n,
        jurisdictionType: 'county',
        stateId: 5n,
        countyId: 1n,
        cityId: null,
      }),
    ).toEqual({
      default_type_tax_use: 'sale',
      default_country_id: 3n,
      default_amount: 0,
      default_l10n_us_jurisdiction_type: 'county',
      default_l10n_us_state_id: 5n,
      default_l10n_us_county_id: 1n,
      default_l10n_us_city_id: null,
    });
  });
});
