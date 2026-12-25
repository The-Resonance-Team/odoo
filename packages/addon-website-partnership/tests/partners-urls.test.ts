import { describe, expect, test } from 'bun:test';

import {
  backToPartnersUrl,
  companiesOnlyPartners,
  groupPartnersByGrade,
  keepPartnersUrl,
  partnerDetailUrl,
  partnersEmptyState,
  requestedGradeId,
} from '../index';

// Expected values are transcribed from odoo-old/addons/website_partnership/
// controllers/main.py and views/website_partnership_templates.xml.

describe('keepPartnersUrl', () => {
  test('no grade and no search is the bare list (main.py:90-93)', () => {
    expect(keepPartnersUrl()).toBe('/partners');
    expect(keepPartnersUrl({ grade: null, search: '' })).toBe('/partners');
  });

  test('the all-categories id 0 adds no path segment (templates:52)', () => {
    expect(keepPartnersUrl({ grade: 0 })).toBe('/partners');
  });

  test('an int grade renders as itself, a record as its slug (main.py:90, templates:52)', () => {
    expect(keepPartnersUrl({ grade: 3 })).toBe('/partners/grade/3');
    expect(keepPartnersUrl({ grade: { id: 3, slug: 'gold' } })).toBe('/partners/grade/gold');
  });

  test('the search is urlencoded with quote_plus (main.py:92)', () => {
    expect(keepPartnersUrl({ search: 'sao paulo' })).toBe('/partners?search=sao+paulo');
    expect(keepPartnersUrl({ grade: 3, search: 'a&b=c/d?e+f' })).toBe(
      '/partners/grade/3?search=a%26b%3Dc%2Fd%3Fe%2Bf',
    );
    expect(keepPartnersUrl({ search: "~*'()" })).toBe('/partners?search=~%2A%27%28%29');
  });
});

describe('partnerDetailUrl', () => {
  test('QWeb keeps the bare question mark without a grade (templates:84)', () => {
    expect(partnerDetailUrl('agrolait')).toBe('/partners/agrolait?');
    expect(partnerDetailUrl('agrolait', null)).toBe('/partners/agrolait?');
  });

  test('a grade adds grade_id with a trailing ampersand (templates:84,126)', () => {
    expect(partnerDetailUrl('agrolait', 3)).toBe('/partners/agrolait?grade_id=3&');
  });

  test('grade id 0 is falsy, like Python', () => {
    expect(partnerDetailUrl('agrolait', 0)).toBe('/partners/agrolait?');
  });
});

describe('backToPartnersUrl', () => {
  test('the back link keeps the current grade (templates:145)', () => {
    expect(backToPartnersUrl()).toBe('/partners');
    expect(backToPartnersUrl(null)).toBe('/partners');
    expect(backToPartnersUrl('gold')).toBe('/partners/grade/gold');
  });
});

describe('groupPartnersByGrade', () => {
  const partner = (gradeId: number, gradeName: string, id: number) => ({ gradeId, gradeName, id });

  test('partners are sorted by grade id and grouped under one header (templates:77-80)', () => {
    const groups = groupPartnersByGrade([
      partner(5, 'Silver', 1),
      partner(2, 'Gold', 2),
      partner(5, 'Silver', 3),
      partner(2, 'Gold', 4),
    ]);
    expect(groups.map((group) => [group.gradeId, group.gradeName])).toEqual([
      [2, 'Gold'],
      [5, 'Silver'],
    ]);
    expect(groups[0]!.partners.map((entry) => entry.id)).toEqual([2, 4]);
    expect(groups[1]!.partners.map((entry) => entry.id)).toEqual([1, 3]);
  });

  test('the sort is stable inside a grade', () => {
    const groups = groupPartnersByGrade([
      partner(2, 'Gold', 1),
      partner(2, 'Gold', 2),
      partner(2, 'Gold', 3),
    ]);
    expect(groups[0]!.partners.map((entry) => entry.id)).toEqual([1, 2, 3]);
  });

  test('no partners is no groups', () => {
    expect(groupPartnersByGrade([])).toEqual([]);
  });
});

describe('companiesOnlyPartners', () => {
  test('keeps the is_company records (templates:165-166)', () => {
    expect(
      companiesOnlyPartners([
        { id: 1, isCompany: true },
        { id: 2, isCompany: false },
        { id: 3, isCompany: true },
      ]).map((entry) => entry.id),
    ).toEqual([1, 3]);
    expect(companiesOnlyPartners([])).toEqual([]);
  });
});

describe('partnersEmptyState', () => {
  test('partners render the list (templates:68-76)', () => {
    expect(partnersEmptyState(1, '')).toBe('list');
    expect(partnersEmptyState(1, 'gold')).toBe('list');
  });

  test('no partners with no search is the expanding message (templates:69-72)', () => {
    expect(partnersEmptyState(0, '')).toBe('expanding');
  });

  test('no partners with a search is the no-results message (templates:73-76)', () => {
    expect(partnersEmptyState(0, 'gold')).toBe('no-results');
  });
});

describe('requestedGradeId', () => {
  test('a falsy post value requests nothing (main.py:62)', () => {
    expect(requestedGradeId(undefined)).toBeNull();
    expect(requestedGradeId(null)).toBeNull();
    expect(requestedGradeId('')).toBeNull();
    expect(requestedGradeId(0)).toBeNull();
  });

  test('int-compatible values are parsed like Python int()', () => {
    expect(requestedGradeId('3')).toBe(3);
    expect(requestedGradeId(' 3 ')).toBe(3);
    expect(requestedGradeId('+3')).toBe(3);
    expect(requestedGradeId('-3')).toBe(-3);
    expect(requestedGradeId('03')).toBe(3);
    expect(requestedGradeId(2.9)).toBe(2);
  });

  test('non-integers return null instead of raising (main.py:63)', () => {
    expect(requestedGradeId('abc')).toBeNull();
    expect(requestedGradeId('1.5')).toBeNull();
    expect(requestedGradeId(Number.NaN)).toBeNull();
  });
});
