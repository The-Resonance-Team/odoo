import { describe, expect, test } from 'bun:test';

import { CUSTOMERS_GMAP_TEMPLATE, getGmapDomains, hasGoogleMapsApiKey } from '../index';

// Odoo source: odoo-old/addons/website_customer/controllers/main.py:18-33 and
// static/src/website_builder/customer_filter_option.js:14.

describe('getGmapDomains', () => {
  test('another template keeps the parent controller domains (null) (:19-20)', () => {
    expect(getGmapDomains({})).toBeNull();
    expect(getGmapDomains({ dom: 'website.other' })).toBeNull();
  });

  test('the customers template without filters only requires an assigned partner (:25)', () => {
    expect(getGmapDomains({ dom: CUSTOMERS_GMAP_TEMPLATE })).toEqual([
      ['assigned_partner_id', '!=', false],
    ]);
  });

  test("'0' means no country or industry filter (:27-31)", () => {
    expect(
      getGmapDomains({ dom: CUSTOMERS_GMAP_TEMPLATE, currentCountry: '0', currentIndustry: '0' }),
    ).toEqual([['assigned_partner_id', '!=', false]]);
  });

  test('the country is added before the industry (:27-31)', () => {
    expect(
      getGmapDomains({ dom: CUSTOMERS_GMAP_TEMPLATE, currentCountry: '12', currentIndustry: '34' }),
    ).toEqual([
      ['assigned_partner_id', '!=', false],
      ['country_id', '=', 12],
      ['industry_id', '=', 34],
    ]);
  });

  test('only the given filter is added', () => {
    expect(getGmapDomains({ dom: CUSTOMERS_GMAP_TEMPLATE, currentCountry: '12' })).toEqual([
      ['assigned_partner_id', '!=', false],
      ['country_id', '=', 12],
    ]);
    expect(getGmapDomains({ dom: CUSTOMERS_GMAP_TEMPLATE, currentIndustry: '34' })).toEqual([
      ['assigned_partner_id', '!=', false],
      ['industry_id', '=', 34],
    ]);
  });

  test("parses with Python int() semantics: '00' is 0, whitespace and signs allowed", () => {
    expect(getGmapDomains({ dom: CUSTOMERS_GMAP_TEMPLATE, currentCountry: '00' })).toEqual([
      ['assigned_partner_id', '!=', false],
      ['country_id', '=', 0],
    ]);
    expect(getGmapDomains({ dom: CUSTOMERS_GMAP_TEMPLATE, currentCountry: ' 7 ' })).toEqual([
      ['assigned_partner_id', '!=', false],
      ['country_id', '=', 7],
    ]);
    expect(getGmapDomains({ dom: CUSTOMERS_GMAP_TEMPLATE, currentIndustry: '+5' })).toEqual([
      ['assigned_partner_id', '!=', false],
      ['industry_id', '=', 5],
    ]);
  });

  test('a non-decimal id raises like int()', () => {
    expect(() => getGmapDomains({ dom: CUSTOMERS_GMAP_TEMPLATE, currentCountry: 'abc' })).toThrow(
      RangeError,
    );
    expect(() => getGmapDomains({ dom: CUSTOMERS_GMAP_TEMPLATE, currentIndustry: '1.5' })).toThrow(
      RangeError,
    );
  });
});

describe('hasGoogleMapsApiKey', () => {
  test('coerces the service key like !!', () => {
    expect(hasGoogleMapsApiKey('key')).toBe(true);
    expect(hasGoogleMapsApiKey('')).toBe(false);
    expect(hasGoogleMapsApiKey(null)).toBe(false);
    expect(hasGoogleMapsApiKey(undefined)).toBe(false);
  });
});
