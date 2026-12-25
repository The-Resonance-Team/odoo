import { describe, expect, test } from 'bun:test';

import {
  computePartnersCount,
  computePartnersLabel,
  DEFAULT_PARTNERSHIP_LABEL,
  PARTNER_GRADE_DEFAULT_ACTIVE,
  PARTNER_GRADE_DEFAULT_SEQUENCE,
  PARTNER_GRADE_ORDER,
} from '../index';

// Odoo sources: odoo-old/addons/partnership/models/res_partner_grade.py:8,11-32,
// product_pricelist.py:12-26 and res_company.py:9-12.

describe('partner grade defaults', () => {
  test('sequence 10, active, ordered by sequence (res_partner_grade.py:8,11-12)', () => {
    expect(PARTNER_GRADE_ORDER).toBe('sequence');
    expect(PARTNER_GRADE_DEFAULT_SEQUENCE).toBe(10);
    expect(PARTNER_GRADE_DEFAULT_ACTIVE).toBe(true);
  });

  test('the company label defaults to Members (res_company.py:10)', () => {
    expect(DEFAULT_PARTNERSHIP_LABEL).toBe('Members');
  });
});

describe('computePartnersCount', () => {
  test('grouped counts map by id and ungrouped records are 0 (res_partner_grade.py:19-27)', () => {
    expect(computePartnersCount([3, 4], [{ id: 3, count: 2 }])).toEqual({ 3: 2, 4: 0 });
  });

  test('the same mapping serves the pricelist compute (product_pricelist.py:12-20)', () => {
    expect(computePartnersCount([7], [{ id: 7, count: 5 }])).toEqual({ 7: 5 });
  });

  test('no groups leaves every record at 0', () => {
    expect(computePartnersCount([1, 2], [])).toEqual({ 1: 0, 2: 0 });
  });
});

describe('computePartnersLabel', () => {
  test("the record company's label wins (res_partner_grade.py:29-32)", () => {
    expect(computePartnersLabel('Members', 'Affiliates')).toBe('Members');
  });

  test('an empty label falls back to the current company, like Python or', () => {
    expect(computePartnersLabel('', 'Affiliates')).toBe('Affiliates');
    expect(computePartnersLabel(null, 'Affiliates')).toBe('Affiliates');
  });

  test('both empty is the empty string', () => {
    expect(computePartnersLabel('', null)).toBe('');
  });
});
