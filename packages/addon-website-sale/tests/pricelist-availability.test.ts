// Odoo 20 sources:
// odoo-old/addons/website_sale/models/product_pricelist.py:28-129
// odoo-old/addons/website_sale/models/website.py:566-692
import { describe, expect, test } from 'bun:test';

import {
  getDefaultWebsiteId,
  getWebsitePricelistsDomain,
  isPricelistAvailableInCountry,
  isPricelistAvailableOnWebsite,
  selectWebsitePricelistIds,
} from '../index';

import type { PricelistFacts, WebsiteRef } from '../index';

const website: WebsiteRef = { id: 1, companyId: 10 };

function pricelist(overrides: Partial<PricelistFacts> = {}): PricelistFacts {
  return {
    id: 1,
    name: 'Public',
    sequence: 10,
    active: true,
    selectable: true,
    ...overrides,
  };
}

describe('_is_available_on_website (product_pricelist.py:82-103)', () => {
  test('a website-specific active pricelist is available', () => {
    expect(isPricelistAvailableOnWebsite(pricelist({ websiteId: 1 }), website)).toBe(true);
  });

  test('a generic selectable or coded pricelist is available', () => {
    expect(isPricelistAvailableOnWebsite(pricelist({ selectable: true }), website)).toBe(true);
    expect(
      isPricelistAvailableOnWebsite(pricelist({ selectable: false, code: 'PROMO' }), website),
    ).toBe(true);
  });

  test('a generic non-selectable pricelist without code is a backend pricelist', () => {
    expect(
      isPricelistAvailableOnWebsite(pricelist({ selectable: false, code: false }), website),
    ).toBe(false);
  });

  test('an inactive website pricelist is not available', () => {
    expect(isPricelistAvailableOnWebsite(pricelist({ websiteId: 1, active: false }), website)).toBe(
      false,
    );
  });

  test('another website is not available', () => {
    expect(isPricelistAvailableOnWebsite(pricelist({ websiteId: 2 }), website)).toBe(false);
  });

  test('a pricelist of another company is not available', () => {
    expect(isPricelistAvailableOnWebsite(pricelist({ companyId: 11 }), website)).toBe(false);
    expect(isPricelistAvailableOnWebsite(pricelist({ companyId: 10 }), website)).toBe(true);
    expect(isPricelistAvailableOnWebsite(pricelist({ companyId: false }), website)).toBe(true);
  });
});

describe('_is_available_in_country (product_pricelist.py:105-109)', () => {
  test('no country or no country group means available', () => {
    expect(isPricelistAvailableInCountry(pricelist(), false)).toBe(true);
    expect(isPricelistAvailableInCountry(pricelist({ countryGroupIds: [1] }), false)).toBe(true);
    expect(isPricelistAvailableInCountry(pricelist(), 'BE')).toBe(true);
  });

  test('the country must belong to one of the groups', () => {
    const europe = pricelist({ countryGroupIds: [1], countryCodes: ['BE', 'NL'] });
    expect(isPricelistAvailableInCountry(europe, 'BE')).toBe(true);
    expect(isPricelistAvailableInCountry(europe, 'US')).toBe(false);
  });
});

describe('_get_website_pricelists_domain (product_pricelist.py:111-129)', () => {
  test('the domain mirrors the availability predicate', () => {
    expect(getWebsitePricelistsDomain(website)).toEqual([
      ['active', '=', true],
      ['company_id', 'in', [false, 10]],
      '|',
      ['website_id', '=', 1],
      '&',
      ['website_id', '=', false],
      '|',
      ['selectable', '=', true],
      ['code', '!=', false],
    ]);
  });
});

describe('_default_website (product_pricelist.py:28-35)', () => {
  test('the first website of the company is selected', () => {
    expect(
      getDefaultWebsiteId(10, false, [
        { id: 2, companyId: 10 },
        { id: 3, companyId: 10 },
      ]),
    ).toBe(2);
  });

  test('the context default company wins when set', () => {
    expect(
      getDefaultWebsiteId(10, 11, [
        { id: 2, companyId: 10 },
        { id: 3, companyId: 11 },
      ]),
    ).toBe(3);
  });
});

describe('_get_pl_partner_order (website.py:566-635)', () => {
  const pl = (id: number, overrides: Partial<PricelistFacts> = {}) =>
    pricelist({ id, name: `PL ${id}`, sequence: id, ...overrides });

  test('a country-group pricelist is selected first for a GeoIP country', () => {
    expect(
      selectWebsitePricelistIds({
        website,
        pricelists: [pl(1), pl(2, { countryGroupIds: [7], countryCodes: ['BE'] })],
        countryGroups: [{ countryCodes: ['BE'], pricelistIds: [2] }],
        countryCode: 'BE',
        showVisible: false,
        websitePricelistIds: [1, 2],
        isPublicUser: true,
      }),
    ).toEqual([2]);
  });

  test('without a country pricelist the website list excludes country-restricted ones', () => {
    expect(
      selectWebsitePricelistIds({
        website,
        pricelists: [pl(1), pl(2, { countryGroupIds: [7], countryCodes: ['BE'] }), pl(3)],
        countryGroups: [],
        countryCode: 'US',
        showVisible: false,
        websitePricelistIds: [1, 2, 3],
        isPublicUser: true,
      }),
    ).toEqual([1, 3]);
  });

  test('a partner pricelist is appended for a logged-in user', () => {
    expect(
      selectWebsitePricelistIds({
        website,
        pricelists: [pl(1), pl(4)],
        countryGroups: [],
        countryCode: false,
        showVisible: false,
        websitePricelistIds: [1],
        partnerPricelistId: 4,
        isPublicUser: false,
      }),
    ).toEqual([1, 4]);
  });

  test('a public user gets no partner pricelist', () => {
    expect(
      selectWebsitePricelistIds({
        website,
        pricelists: [pl(1), pl(4)],
        countryGroups: [],
        countryCode: false,
        showVisible: false,
        websitePricelistIds: [1],
        partnerPricelistId: 4,
        isPublicUser: true,
      }),
    ).toEqual([1]);
  });

  test('show_visible keeps selectable pricelists and the current one only', () => {
    expect(
      selectWebsitePricelistIds({
        website,
        pricelists: [
          pl(1, { selectable: false }),
          pl(2, { selectable: true }),
          pl(3, { selectable: false }),
        ],
        countryGroups: [],
        countryCode: false,
        showVisible: true,
        currentPricelistId: 3,
        websitePricelistIds: [1, 2, 3],
        isPublicUser: true,
      }),
    ).toEqual([2, 3]);
  });

  test('the result follows sequence, id and name', () => {
    expect(
      selectWebsitePricelistIds({
        website,
        pricelists: [
          pl(3, { sequence: 1, name: 'B' }),
          pl(2, { sequence: 1, name: 'A' }),
          pl(1, { sequence: 0 }),
        ],
        countryGroups: [],
        countryCode: false,
        showVisible: false,
        websitePricelistIds: [1, 2, 3],
        isPublicUser: true,
      }),
    ).toEqual([1, 2, 3]);
  });
});
