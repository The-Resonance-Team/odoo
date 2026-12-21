import { describe, expect, test } from 'bun:test';

import {
  appendJobSearchDetail,
  appendJobsSuggestedController,
  buildJobSearchDetail,
  computeAddressLabel,
  getSearchScopes,
  renderJobSearchResults,
  shouldAppendJobSearchDetail,
  toOdooInt,
  websiteDomain,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_hr_recruitment/models/hr_job.py
// _search_get_detail :100-150 and _search_render_results :152-164;
// models/website.py get_suggested_controllers :10-13, _get_search_scopes
// :15-19 and _search_get_details :21-25; addons/website/models/website.py
// website_domain :118-119.

describe('websiteDomain (website.py:118-119)', () => {
  test('the website domain is the current websites or no website', () => {
    // Domain('website_id', 'in', [False, *self.ids])
    expect(websiteDomain([])).toEqual(['website_id', 'in', [false]]);
    expect(websiteDomain([3n, 5n])).toEqual(['website_id', 'in', [false, 3n, 5n]]);
  });
});

describe('toOdooInt (Python int(), hr_job.py:113-126)', () => {
  test('parses integer strings and truncates numbers', () => {
    expect(toOdooInt('5')).toBe(5);
    expect(toOdooInt(' 7 ')).toBe(7);
    expect(toOdooInt('+3')).toBe(3);
    expect(toOdooInt(5.9)).toBe(5);
  });

  test('rejects what Python int() rejects', () => {
    expect(() => toOdooInt('x')).toThrow('invalid literal for int(): x');
    expect(() => toOdooInt(Number.NaN)).toThrow('invalid literal for int(): NaN');
  });
});

describe('buildJobSearchDetail (_search_get_detail, hr_job.py:100-150)', () => {
  test('the base detail without filters', () => {
    expect(
      buildJobSearchDetail({ websiteIds: [3n], options: {}, hasRecruitmentGroup: false }),
    ).toEqual({
      model: 'hr.job',
      requiresSudo: false,
      baseDomain: [['website_id', 'in', [false, 3n]]],
      searchFields: ['name', 'description'],
      fetchFields: ['name', 'website_url', 'description'],
      mapping: {
        name: { name: 'name', type: 'text', match: true },
        website_url: { name: 'website_url', type: 'text', truncate: false },
        search_item_metadata: { name: 'address', type: 'text' },
        description: { name: 'description', type: 'text', html: true, match: true },
      },
      icon: 'work',
      groupName: 'Jobs',
      sequence: 90,
    });
  });

  test('a country filter requires sudo and, for a non-recruiter, published jobs', () => {
    const detail = buildJobSearchDetail({
      websiteIds: [],
      options: { countryId: '5' },
      hasRecruitmentGroup: false,
    });
    expect(detail.requiresSudo).toBe(true);
    expect(detail.baseDomain).toEqual([
      ['website_id', 'in', [false]],
      ['address_id.country_id', '=', 5],
      ['website_published', '=', true],
    ]);
  });

  test('a recruiter does not get the extra published leaf', () => {
    const detail = buildJobSearchDetail({
      websiteIds: [],
      options: { countryId: 5 },
      hasRecruitmentGroup: true,
    });
    expect(detail.baseDomain).toEqual([
      ['website_id', 'in', [false]],
      ['address_id.country_id', '=', 5],
    ]);
  });

  test('an explicit department wins over the other-department flag', () => {
    const detail = buildJobSearchDetail({
      websiteIds: [],
      options: { departmentId: 7, isOtherDepartment: true },
      hasRecruitmentGroup: false,
    });
    expect(detail.baseDomain).toEqual([
      ['website_id', 'in', [false]],
      ['department_id', '=', 7],
    ]);
  });

  test('an explicit office wins over the remote flag', () => {
    const detail = buildJobSearchDetail({
      websiteIds: [],
      options: { officeId: 9, isRemote: true },
      hasRecruitmentGroup: false,
    });
    expect(detail.baseDomain).toEqual([
      ['website_id', 'in', [false]],
      ['address_id', '=', 9],
    ]);
  });

  test('an explicit employee type wins over the untyped flag', () => {
    const detail = buildJobSearchDetail({
      websiteIds: [],
      options: { employeeTypeId: '11', isUntyped: true },
      hasRecruitmentGroup: false,
    });
    expect(detail.baseDomain).toEqual([
      ['website_id', 'in', [false]],
      ['employee_type_id', '=', 11],
    ]);
  });

  test('the unset flags filter on empty relations', () => {
    const detail = buildJobSearchDetail({
      websiteIds: [],
      options: { isOtherDepartment: true, isRemote: true, isUntyped: true },
      hasRecruitmentGroup: false,
    });
    expect(detail.baseDomain).toEqual([
      ['website_id', 'in', [false]],
      ['department_id', '=', null],
      ['address_id', '=', null],
      ['employee_type_id', '=', null],
    ]);
  });

  test('a translated group name is an input', () => {
    expect(
      buildJobSearchDetail({
        websiteIds: [],
        options: {},
        hasRecruitmentGroup: false,
        groupName: 'Emplois',
      }).groupName,
    ).toBe('Emplois');
  });
});

describe('renderJobSearchResults (_search_render_results, hr_job.py:152-164)', () => {
  test('the address label joins city, state and country', () => {
    expect(
      computeAddressLabel({ city: 'Paris', stateName: 'Île-de-France', countryName: 'France' }),
    ).toBe('Paris, Île-de-France, France');
    expect(computeAddressLabel({ city: null, stateName: null, countryName: 'France' })).toBe(
      'France',
    );
    expect(computeAddressLabel({ city: null, stateName: null, countryName: null })).toBe('');
  });

  test('only rows with an address are rewritten, in order', () => {
    expect(
      renderJobSearchResults([
        {
          id: 1n,
          name: 'A',
          address: { city: 'Paris', stateName: null, countryName: 'France' },
        },
        { id: 2n, name: 'B', address: null },
        { id: 3n, name: 'C', address: { city: null, stateName: null, countryName: null } },
      ]),
    ).toEqual([
      { id: 1n, name: 'A', address: 'Paris, France' },
      { id: 2n, name: 'B', address: null },
      { id: 3n, name: 'C', address: '' },
    ]);
  });
});

describe('website search integration (models/website.py:10-25)', () => {
  test('the jobs scope is added after the existing scopes', () => {
    expect(getSearchScopes({ pages: { label: 'Pages', url: '/pages' } })).toEqual({
      pages: { label: 'Pages', url: '/pages' },
      jobs: { label: 'Jobs', url: '/jobs' },
    });
  });

  test('a job detail is appended only for jobs, hr_job and all', () => {
    expect(shouldAppendJobSearchDetail('jobs')).toBe(true);
    expect(shouldAppendJobSearchDetail('hr_job')).toBe(true);
    expect(shouldAppendJobSearchDetail('all')).toBe(true);
    expect(shouldAppendJobSearchDetail('event')).toBe(false);

    const detail = { model: 'hr.job' };
    const details: Array<string | typeof detail> = ['page'];
    expect(appendJobSearchDetail(details, 'jobs', detail)).toEqual(['page', detail]);
    expect(appendJobSearchDetail(details, 'event', detail)).toEqual(['page']);
    appendJobSearchDetail(details, 'jobs', detail);
    expect(details).toEqual(['page']);
  });

  test('the jobs suggested controller is appended', () => {
    // suggested_controllers.append((_('Jobs'), _url_for('/jobs'), 'website_hr_recruitment'))
    expect(
      appendJobsSuggestedController(
        [{ label: 'Pages', url: '/pages', module: 'website' }],
        '/jobs',
      ),
    ).toEqual([
      { label: 'Pages', url: '/pages', module: 'website' },
      { label: 'Jobs', url: '/jobs', module: 'website_hr_recruitment' },
    ]);
  });
});
