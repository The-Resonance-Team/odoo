import { describe, expect, test } from 'bun:test';

import {
  ALL_COUNTRIES_LABEL,
  ALL_INDUSTRIES_LABEL,
  buildCountryOptions,
  buildIndustryOptions,
  mergeIndustryGroup,
  resolveCountryFilter,
  withIndustryFilter,
  type IndustryGroup,
} from '../index';

// Odoo source: odoo-old/addons/website_customer/controllers/main.py:87-124.

function industry(
  id: number | null,
  name: string,
  displayName: string,
  count: number,
): IndustryGroup {
  return { id, name, displayName, count };
}

describe('mergeIndustryGroup', () => {
  const groups = [industry(1, 'alpha', 'Alpha', 2), industry(2, 'Beta', 'Beta', 1)];

  test('without a selected industry the groups are returned in order (:87)', () => {
    expect(mergeIndustryGroup(groups, null)).toEqual(groups);
  });

  test('an already grouped industry changes nothing (:89)', () => {
    expect(mergeIndustryGroup(groups, { id: 2, name: 'Beta', exists: true })).toEqual(groups);
  });

  test('a missing existing industry is added with count 0 and the list re-sorted (:89-91)', () => {
    // Python sorts by code point: 'Beta' < 'Gamma' < 'alpha'.
    expect(mergeIndustryGroup(groups, { id: 3, name: 'Gamma', exists: true })).toEqual([
      industry(2, 'Beta', 'Beta', 1),
      industry(3, 'Gamma', 'Gamma', 0),
      industry(1, 'alpha', 'Alpha', 2),
    ]);
  });

  test('a missing non-existing industry is not added', () => {
    expect(mergeIndustryGroup(groups, { id: 3, name: 'Gamma', exists: false })).toEqual(groups);
  });

  test('does not mutate the input', () => {
    mergeIndustryGroup(groups, { id: 3, name: 'Gamma', exists: true });
    expect(groups).toHaveLength(2);
  });
});

describe('withIndustryFilter', () => {
  test('appends the industry leaf (:88)', () => {
    expect(withIndustryFilter([['website_published', '=', true]], 7)).toEqual([
      ['website_published', '=', true],
      ['industry_id', '=', 7],
    ]);
  });
});

describe('buildIndustryOptions', () => {
  test('the all option carries the total, then one option per group (:93-101)', () => {
    expect(
      buildIndustryOptions([industry(1, 'alpha', 'Alpha', 2), industry(2, 'Beta', 'Beta', 1)]),
    ).toEqual([
      { id: 0, label: 'All Industries', count: 3 },
      { id: 1, label: 'Alpha', count: 2 },
      { id: 2, label: 'Beta', count: 1 },
    ]);
  });

  test('an empty group value is Odoo False: null id, empty label', () => {
    expect(buildIndustryOptions([industry(null, '', '', 4)])).toEqual([
      { id: 0, label: 'All Industries', count: 4 },
      { id: null, label: '', count: 4 },
    ]);
  });

  test('the all label can be translated by the caller', () => {
    expect(buildIndustryOptions([], 'Toutes les industries')).toEqual([
      { id: 0, label: 'Toutes les industries', count: 0 },
    ]);
  });

  test('the English source labels are the Odoo ones (:95, :118)', () => {
    expect(ALL_INDUSTRIES_LABEL).toBe('All Industries');
    expect(ALL_COUNTRIES_LABEL).toBe('All Countries');
  });
});

describe('buildCountryOptions', () => {
  test('the all option carries the total, then one option per group (:116-124)', () => {
    expect(
      buildCountryOptions([
        { id: 1, displayName: 'Belgium', count: 2 },
        { id: 2, displayName: 'France', count: 3 },
      ]),
    ).toEqual([
      { id: 0, label: 'All Countries', count: 5 },
      { id: 1, label: 'Belgium', count: 2 },
      { id: 2, label: 'France', count: 3 },
    ]);
  });
});

describe('resolveCountryFilter', () => {
  test('no country selected keeps no filter (:107)', () => {
    expect(resolveCountryFilter(null, [1, 2])).toEqual({
      fallbackAllCountries: false,
      countryId: null,
      appliesToDomain: false,
    });
  });

  test('a grouped country narrows the domain (:113-114)', () => {
    expect(resolveCountryFilter(2, [1, 2])).toEqual({
      fallbackAllCountries: false,
      countryId: 2,
      appliesToDomain: true,
    });
  });

  test('a country without customers falls back to all countries (:108-112)', () => {
    expect(resolveCountryFilter(9, [1, 2])).toEqual({
      fallbackAllCountries: true,
      countryId: null,
      appliesToDomain: false,
    });
  });

  test('with no country groups the country still narrows the domain (:108)', () => {
    expect(resolveCountryFilter(9, [])).toEqual({
      fallbackAllCountries: false,
      countryId: 9,
      appliesToDomain: true,
    });
  });
});
