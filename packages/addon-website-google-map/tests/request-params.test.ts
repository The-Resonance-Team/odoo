import { describe, expect, test } from 'bun:test';

import {
  buildPartnerMapDomain,
  getGmapDomains,
  parsePartnerIds,
  resolvePartnerLimit,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_google_map/controllers/main.py
//   _get_gmap_domains :27-28, partner_ids parsing :36-38, domain branches
//   :35-41, published filter :45-46, limit :43.
// The addon has no tests at the pin; expected values are transcribed from the
// controller.

describe('getGmapDomains', () => {
  test('the default hook is the always-true leaf', () => {
    // main.py:27-28.
    expect(getGmapDomains()).toEqual([[0, '=', 1]]);
  });
});

describe('parsePartnerIds', () => {
  test('keeps the ids in order', () => {
    // main.py:36-38: split(',') then int().
    expect(parsePartnerIds('1,2,3')).toEqual([1, 2, 3]);
  });

  test('suppresses the parts int() rejects', () => {
    // contextlib.suppress(ValueError) at main.py:37.
    expect(parsePartnerIds('1,abc,2')).toEqual([1, 2]);
    expect(parsePartnerIds('1.5,2,,3')).toEqual([2, 3]);
  });

  test('accepts whitespace, signs and digit separators like Python int()', () => {
    expect(parsePartnerIds(' 3 , +4 , 5_0 ')).toEqual([3, 4, 50]);
  });

  test('keeps duplicates', () => {
    expect(parsePartnerIds('1,,2,1')).toEqual([1, 2, 1]);
  });

  test('an empty or absent value has no ids', () => {
    expect(parsePartnerIds('')).toEqual([]);
    expect(parsePartnerIds(undefined)).toEqual([]);
    expect(parsePartnerIds(null)).toEqual([]);
  });
});

describe('buildPartnerMapData domain', () => {
  test('partner_ids filters companies by id then published', () => {
    // main.py:35-39 and :45-46.
    expect(buildPartnerMapDomain({ partnerIds: '2,1' })).toEqual([
      ['id', 'in', [2, 1]],
      ['is_company', '=', true],
      ['website_published', '=', true],
    ]);
  });

  test('partner_ids with no valid id still builds the domain', () => {
    // The list is non-empty even when clean_ids is [], so :45 is true.
    expect(buildPartnerMapDomain({ partnerIds: 'abc' })).toEqual([
      ['id', 'in', []],
      ['is_company', '=', true],
      ['website_published', '=', true],
    ]);
  });

  test('dom selects the hook domain then published', () => {
    // main.py:40-41 and :45-46.
    expect(buildPartnerMapDomain({ dom: '1' })).toEqual([
      [0, '=', 1],
      ['website_published', '=', true],
    ]);
  });

  test('partner_ids wins over dom', () => {
    // main.py:35: the if branch precedes the elif.
    expect(buildPartnerMapDomain({ partnerIds: '1', dom: '1' })).toEqual([
      ['id', 'in', [1]],
      ['is_company', '=', true],
      ['website_published', '=', true],
    ]);
  });

  test('neither parameter leaves the domain empty', () => {
    // main.py:45: [] is not allowed, so no published filter is appended.
    expect(buildPartnerMapDomain({})).toEqual([]);
    expect(buildPartnerMapDomain({ partnerIds: '', dom: '' })).toEqual([]);
  });
});

describe('resolvePartnerLimit', () => {
  test('defaults to 80 when absent or empty', () => {
    // main.py:43.
    expect(resolvePartnerLimit(undefined)).toBe(80);
    expect(resolvePartnerLimit('')).toBe(80);
  });

  test('a zero limit falls back to 80', () => {
    // int('0') is falsy in Python, so the or 80 branch wins.
    expect(resolvePartnerLimit('0')).toBe(80);
  });

  test('a positive limit is used as-is', () => {
    expect(resolvePartnerLimit('10')).toBe(10);
    expect(resolvePartnerLimit(' 10 ')).toBe(10);
    expect(resolvePartnerLimit('1_0')).toBe(10);
  });

  test('a negative limit is kept', () => {
    // int('-5') is truthy.
    expect(resolvePartnerLimit('-5')).toBe(-5);
  });

  test('an invalid limit raises like Odoo ValueError', () => {
    expect(() => resolvePartnerLimit('ten')).toThrow(/invalid literal for int/);
  });
});
