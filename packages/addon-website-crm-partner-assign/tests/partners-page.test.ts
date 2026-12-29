// Odoo 20 source: odoo-old/addons/website_crm_partner_assign/controllers/main.py
// WebsiteCrmPartnerAssign :179-355. Odoo case:
// tests/test_partner_assign.py test_03_crm_partner_assign_geolocalization
// checks the country fallback.
import { describe, expect, test } from 'bun:test';

import {
  buildCountryGroupsDomain,
  buildGradesDomain,
  buildKeepPartnersUrl,
  buildPartnerCountryOptions,
  buildPartnerSitemapLocations,
  buildPartnersPager,
  buildPartnersUrl,
  buildPartnersUrlArgs,
  computeCountryFallback,
  computeGmapDomains,
  computePartnersDetailValues,
  computePartnersDomain,
  KEEP_PARTNERS_POST_KEYS,
  PARTNER_SEARCH_FIELDS,
  PARTNER_SITEMAP_BASE_DOMAIN,
  PARTNERS_REFERENCES_PER_PAGE,
  PARTNERS_SEARCH_ORDER,
  resolveCurrentIndustry,
} from '../index';

describe('page constants (:180, :205-210, :240, :306)', () => {
  test("the reference count and search inputs are Odoo's", () => {
    expect(PARTNERS_REFERENCES_PER_PAGE).toBe(40);
    expect([...PARTNER_SEARCH_FIELDS]).toEqual([
      'name',
      'website_description',
      'street',
      'street2',
      'city',
      'zip',
      'state_id',
      'country_id',
    ]);
    expect(PARTNERS_SEARCH_ORDER).toBe(
      'grade_sequence ASC, implemented_partner_count DESC, complete_name ASC, id ASC',
    );
  });

  test('the sitemap base domain keeps Odoo order', () => {
    expect(PARTNER_SITEMAP_BASE_DOMAIN).toEqual([
      ['grade_id', '!=', false],
      ['website_published', '=', true],
      ['grade_id.website_published', '=', true],
      ['grade_id.active', '=', true],
    ]);
  });
});

describe('computeGmapDomains (_get_gmap_domains :182-198)', () => {
  const base = {
    dom: 'website_crm_partner_assign.partners',
    currentGradeId: null,
    currentCountryId: null,
    isRestrictedEditor: false,
    parentDomain: [['parent', '=', true]] as const,
  };

  test('another dom keeps the parent domain', () => {
    expect(computeGmapDomains({ ...base, dom: 'other' })).toEqual([['parent', '=', true]]);
  });

  test('published grades are hidden from non-editors only', () => {
    expect(computeGmapDomains(base)).toEqual([
      ['grade_id', '!=', false],
      ['is_company', '=', true],
      ['grade_id.website_published', '=', true],
    ]);
    expect(computeGmapDomains({ ...base, isRestrictedEditor: true })).toEqual([
      ['grade_id', '!=', false],
      ['is_company', '=', true],
    ]);
  });

  test('country then grade are appended', () => {
    expect(computeGmapDomains({ ...base, currentCountryId: 2n, currentGradeId: 3n })).toEqual([
      ['grade_id', '!=', false],
      ['is_company', '=', true],
      ['grade_id.website_published', '=', true],
      ['country_id', '=', 2n],
      ['grade_id', '=', 3n],
    ]);
  });
});

describe('buildPartnerSitemapLocations (sitemap_partners :200-221)', () => {
  const input = { gradeSlugs: ['gold'], countrySlugs: ['belgium'] };

  test('without a query every location is listed', () => {
    expect(buildPartnerSitemapLocations({ ...input, qs: '' })).toEqual([
      { loc: '/partners' },
      { loc: '/partners/grade/gold' },
      { loc: '/partners/country/belgium' },
    ]);
  });

  test('the query is matched as a substring, lowercased', () => {
    expect(buildPartnerSitemapLocations({ ...input, qs: 'GRADE' })).toEqual([
      { loc: '/partners/grade/gold' },
    ]);
    expect(buildPartnerSitemapLocations({ ...input, qs: '/partners' })).toEqual([
      { loc: '/partners' },
      { loc: '/partners/grade/gold' },
      { loc: '/partners/country/belgium' },
    ]);
  });
});

describe('detail values and industry (:223-236)', () => {
  test('a posted country id overrides current_country', () => {
    expect(computePartnersDetailValues({ country_id: '5' }, { current: 1 })).toEqual({
      current: 1,
      currentCountryId: 5n,
    });
    expect(computePartnersDetailValues({}, { current: 1 })).toEqual({ current: 1 });
  });

  test('the industry id is kept only when known', () => {
    expect(resolveCurrentIndustry(3n, [2n, 3n])).toBe(3n);
    expect(resolveCurrentIndustry(4n, [2n, 3n])).toBeNull();
    expect(resolveCurrentIndustry(null, [2n, 3n])).toBeNull();
  });
});

describe('country grouping and fallback (:242-274)', () => {
  const groups = [
    { countryId: 1n, count: 2, displayName: 'Belgium' },
    { countryId: 2n, count: 3, displayName: 'France' },
  ];

  test('a country without partners falls back to all countries', () => {
    expect(computeCountryFallback({ countryId: 9n, countryGroups: groups })).toEqual({
      countryId: null,
      fallbackAllCountries: true,
    });
    expect(computeCountryFallback({ countryId: 2n, countryGroups: groups })).toEqual({
      countryId: 2n,
      fallbackAllCountries: false,
    });
    expect(computeCountryFallback({ countryId: null, countryGroups: groups })).toEqual({
      countryId: null,
      fallbackAllCountries: false,
    });
  });

  test('the country options total the groups and mark the current one', () => {
    expect(buildPartnerCountryOptions({ countryGroups: groups, currentCountryId: 2n })).toEqual([
      { count: 5, countryId: [0n, 'All Countries'], active: false },
      { count: 2, countryId: [1n, 'Belgium'], active: false },
      { count: 3, countryId: [2n, 'France'], active: true },
    ]);
  });

  test("without a country the group actives are null, like Odoo's country and ...", () => {
    const options = buildPartnerCountryOptions({ countryGroups: groups, currentCountryId: null });
    expect(options[0]?.active).toBe(true);
    expect(options[1]?.active).toBeNull();
  });

  test('the grouping domains append grade and a set country', () => {
    expect(
      buildCountryGroupsDomain({ baseDomain: [['is_company', '=', true]], gradeId: 4n }),
    ).toEqual([
      ['is_company', '=', true],
      ['grade_id', '=', 4n],
      ['country_id', '!=', false],
    ]);
    expect(buildGradesDomain([['is_company', '=', true]], 2n)).toEqual([
      ['is_company', '=', true],
      ['country_id', '=', 2n],
    ]);
    expect(buildGradesDomain([['is_company', '=', true]], null)).toEqual([
      ['is_company', '=', true],
    ]);
  });
});

describe('the partners page values (:276-312)', () => {
  test('domain refinements need an active setting and a value', () => {
    const baseDomain = [['is_company', '=', true]] as const;
    expect(
      computePartnersDomain({
        baseDomain,
        categoriesSettingActive: true,
        gradeId: 1n,
        countriesSettingActive: true,
        countryId: 2n,
        industriesSettingActive: true,
        industryId: 3n,
      }),
    ).toEqual([
      ['is_company', '=', true],
      ['grade_id', '=', 1n],
      ['country_id', '=', 2n],
      ['implemented_partner_ids.industry_id', 'in', 3n],
    ]);
    expect(
      computePartnersDomain({
        baseDomain,
        categoriesSettingActive: true,
        gradeId: null,
        countriesSettingActive: false,
        countryId: 2n,
        industriesSettingActive: false,
        industryId: 3n,
      }),
    ).toEqual([['is_company', '=', true]]);
  });

  test('the pager URL follows grade then country slugs', () => {
    expect(buildPartnersUrl({ gradeSlug: null, countrySlug: null })).toBe('/partners');
    expect(buildPartnersUrl({ gradeSlug: 'gold', countrySlug: null })).toBe('/partners/grade/gold');
    expect(buildPartnersUrl({ gradeSlug: null, countrySlug: 'be' })).toBe('/partners/country/be');
    expect(buildPartnersUrl({ gradeSlug: 'gold', countrySlug: 'be' })).toBe(
      '/partners/grade/gold/country/be',
    );
  });

  test('url args keep Odoo insertion order and skip empty values', () => {
    expect(buildPartnersUrlArgs({ search: 'x', countryAll: true, industrySlug: 'i' })).toEqual({
      search: 'x',
      country_all: true,
      industry: 'i',
    });
    expect(buildPartnersUrlArgs({ search: '', countryAll: false, industrySlug: null })).toEqual({});
    expect(
      Object.keys(buildPartnersUrlArgs({ search: 'x', countryAll: true, industrySlug: 'i' })),
    ).toEqual(['search', 'country_all', 'industry']);
  });

  test('the keep URL only takes grade, country and the kept post keys', () => {
    expect([...KEEP_PARTNERS_POST_KEYS]).toEqual(['search', 'country_all', 'industry']);
    expect(
      buildKeepPartnersUrl({
        post: { search: 'x', page: '2', industry: 'i' },
        gradeSlug: 'gold',
        countrySlug: null,
      }),
    ).toEqual({
      url: '/partners',
      keep: ['grade', 'country'],
      values: { grade: 'gold', country: null, search: 'x', industry: 'i' },
    });
  });

  test('the pager keeps scope 7 and the reference step', () => {
    expect(
      buildPartnersPager({
        url: '/partners',
        total: 80,
        page: 1,
        referencesPerPage: 40,
        urlArgs: { search: 'x' },
      }),
    ).toEqual({
      url: '/partners',
      total: 80,
      page: 1,
      step: 40,
      scope: 7,
      urlArgs: { search: 'x' },
    });
  });
});
