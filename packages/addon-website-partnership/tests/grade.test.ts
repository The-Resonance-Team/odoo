import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_GRADE_IS_PUBLISHED,
  gradeWebsiteUrl,
  PARTNERS_PAGE_TITLE,
  suggestedControllers,
} from '../index';

// Expected values are transcribed from
// odoo-old/addons/website_partnership/models/res_partner_grade.py and
// models/website.py.

describe('res.partner.grade', () => {
  test('the website URL is the grade page with the slug (res_partner_grade.py:10-13)', () => {
    expect(gradeWebsiteUrl('gold')).toBe('/partners/grade/gold');
    expect(gradeWebsiteUrl('')).toBe('/partners/grade/');
  });

  test('grades are published by default (res_partner_grade.py:15-16)', () => {
    expect(DEFAULT_GRADE_IS_PUBLISHED).toBe(true);
  });
});

describe('website.get_suggested_controllers', () => {
  test('the Partners entry is appended after the parent entries (website.py:9-12)', () => {
    expect(PARTNERS_PAGE_TITLE).toBe('Partners');
    expect(suggestedControllers([], '/partners')).toEqual([
      { label: 'Partners', url: '/partners', module: 'website_partnership' },
    ]);
    expect(
      suggestedControllers(
        [
          { label: 'Home', url: '/', module: 'website' },
          { label: 'Contact', url: '/contactus', module: 'website' },
        ],
        '/vi/partners',
      ),
    ).toEqual([
      { label: 'Home', url: '/', module: 'website' },
      { label: 'Contact', url: '/contactus', module: 'website' },
      { label: 'Partners', url: '/vi/partners', module: 'website_partnership' },
    ]);
  });

  test('the parent list is not mutated', () => {
    const base = [{ label: 'Home', url: '/', module: 'website' }];
    suggestedControllers(base, '/partners');
    expect(base).toHaveLength(1);
  });
});
