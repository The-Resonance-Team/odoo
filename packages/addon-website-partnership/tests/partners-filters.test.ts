import { describe, expect, test } from 'bun:test';

import {
  ALL_CATEGORIES_GRADE_ID,
  basePartnerFilterPlan,
  DEFAULT_REFERENCES_PER_PAGE,
  gradeFilterLabel,
  gradeFilters,
  PAGER_SCOPE,
  PARTNER_SEARCH_FIELDS,
  PARTNER_SEARCH_ORDER,
  partnerSearchWindow,
  PARTNERS_PATH,
  partnersPagerPlan,
  REFERENCES_PER_PAGE,
} from '../index';

// Expected values are transcribed from odoo-old/addons/website_partnership/
// controllers/main.py and views/website_partnership_templates.xml. The addon
// has no Python tests of its own, so none are cited.

describe('controller constants', () => {
  test('the per-page defaults and the pager scope (main.py:14,36,85)', () => {
    expect(PARTNERS_PATH).toBe('/partners');
    expect(REFERENCES_PER_PAGE).toBe(40);
    expect(DEFAULT_REFERENCES_PER_PAGE).toBe(20);
    expect(PAGER_SCOPE).toBe(7);
    expect(PARTNER_SEARCH_ORDER).toBe('complete_name ASC, id ASC');
    expect(PARTNER_SEARCH_FIELDS).toEqual(['name', 'website_description']);
    expect(ALL_CATEGORIES_GRADE_ID).toBe(0);
  });
});

describe('gradeFilters', () => {
  const groups = [
    { id: 2, displayName: 'Gold', count: 3 },
    { id: 5, displayName: 'Silver', count: 4 },
  ];

  test('the all-categories entry sums the groups and is active without a grade (main.py:23-27)', () => {
    expect(gradeFilters(groups, null)).toEqual([
      { gradeId: 0, displayName: '', count: 7, active: true },
      { gradeId: 2, displayName: 'Gold', count: 3, active: false },
      { gradeId: 5, displayName: 'Silver', count: 4, active: false },
    ]);
  });

  test('the matching group is active and the all entry is not (main.py:28-33)', () => {
    expect(gradeFilters(groups, 5)).toEqual([
      { gradeId: 0, displayName: '', count: 7, active: false },
      { gradeId: 2, displayName: 'Gold', count: 3, active: false },
      { gradeId: 5, displayName: 'Silver', count: 4, active: true },
    ]);
  });

  test('no groups leaves only the zero-count all entry (main.py:23-27)', () => {
    expect(gradeFilters([], null)).toEqual([
      { gradeId: 0, displayName: '', count: 0, active: true },
    ]);
    expect(gradeFilters([], 2)).toEqual([{ gradeId: 0, displayName: '', count: 0, active: false }]);
  });
});

describe('gradeFilterLabel', () => {
  test('the all entry uses the caller label (templates:55-56)', () => {
    expect(
      gradeFilterLabel({ gradeId: 0, displayName: '', count: 0, active: true }, 'All Categories'),
    ).toBe('All Categories');
    expect(
      gradeFilterLabel(
        { gradeId: 2, displayName: 'Gold', count: 3, active: false },
        'All Categories',
      ),
    ).toBe('Gold');
  });
});

describe('basePartnerFilterPlan', () => {
  const base = {
    search: '',
    searchedFields: ['name', 'website_description'],
    isWebsiteRestrictedEditor: false,
    searchSettingActive: false,
    companiesOnlySettingActive: false,
  };

  test('a visitor always filters grade, publication and active grade (main.py:44-48)', () => {
    expect(basePartnerFilterPlan(base)).toEqual({
      requireGrade: true,
      requirePublished: true,
      requireActiveGrade: true,
      requirePublishedGrade: true,
      search: null,
      companiesOnly: false,
    });
  });

  test('a restricted editor also sees unpublished grades (main.py:49-50)', () => {
    expect(
      basePartnerFilterPlan({ ...base, isWebsiteRestrictedEditor: true }).requirePublishedGrade,
    ).toBe(false);
  });

  test('the search setting adds the ilike OR group (main.py:51-55)', () => {
    expect(
      basePartnerFilterPlan({ ...base, search: 'gold', searchSettingActive: true }).search,
    ).toEqual({ term: 'gold', fields: ['name', 'website_description'] });
  });

  test('an inactive setting or empty search adds no group (main.py:51)', () => {
    expect(
      basePartnerFilterPlan({ ...base, search: 'gold', searchSettingActive: false }).search,
    ).toBeNull();
    expect(
      basePartnerFilterPlan({ ...base, search: '', searchSettingActive: true }).search,
    ).toBeNull();
  });

  test('an empty field list is kept: Domain.OR([]) is FALSE (main.py:52-55)', () => {
    expect(
      basePartnerFilterPlan({
        ...base,
        search: 'gold',
        searchedFields: [],
        searchSettingActive: true,
      }).search,
    ).toEqual({ term: 'gold', fields: [] });
  });

  test('the companies-only setting is a boolean condition (main.py:56-57)', () => {
    expect(basePartnerFilterPlan({ ...base, companiesOnlySettingActive: true }).companiesOnly).toBe(
      true,
    );
  });
});

describe('partnerSearchWindow', () => {
  test('the method defaults are 20 per page and no order (main.py:36)', () => {
    expect(partnerSearchWindow(0)).toEqual({ offset: 0, limit: 20, order: '' });
  });

  test('the controller passes 40 and the complete_name order (main.py:88)', () => {
    expect(partnerSearchWindow(80, REFERENCES_PER_PAGE, PARTNER_SEARCH_ORDER)).toEqual({
      offset: 80,
      limit: 40,
      order: 'complete_name ASC, id ASC',
    });
  });
});

describe('partnersPagerPlan', () => {
  test('the plain list URL and empty url args (main.py:78-86)', () => {
    expect(
      partnersPagerPlan({ total: 12, page: 0, referencesPerPage: REFERENCES_PER_PAGE }),
    ).toEqual({
      url: '/partners',
      total: 12,
      page: 0,
      step: 40,
      scope: 7,
      urlArgs: {},
    });
  });

  test('a grade slug goes in the URL and the search in the args (main.py:79-82)', () => {
    expect(partnersPagerPlan({ gradeSlug: 'gold', search: 'acme', total: 41, page: 2 })).toEqual({
      url: '/partners/grade/gold',
      total: 41,
      page: 2,
      step: 20,
      scope: 7,
      urlArgs: { search: 'acme' },
    });
  });
});
