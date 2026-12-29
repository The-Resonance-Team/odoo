import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_ENDPOINT,
  DEFAULT_REVEAL_BATCH_LIMIT,
  DEFAULT_REVEAL_MONTH_VALID,
  REVEAL_ENDPOINT_PATH,
  buildActiveRevealRules,
  isRevealRegexValid,
  matchRevealRules,
  normalizeRevealRegex,
} from '../index';

describe('constants / regex (crm_reveal_rule.py)', () => {
  test('defaults match Odoo source', () => {
    expect(DEFAULT_REVEAL_BATCH_LIMIT).toBe(25);
    expect(DEFAULT_REVEAL_MONTH_VALID).toBe(6);
    expect(DEFAULT_ENDPOINT).toBe('https://iap-services.odoo.com');
    expect(REVEAL_ENDPOINT_PATH).toBe('/iap/clearbit/1/reveal');
  });

  test('normalizeRevealRegex: empty -> .*, / -> .*/$, else unchanged (L147-153)', () => {
    expect(normalizeRevealRegex('')).toBe('.*');
    expect(normalizeRevealRegex(null)).toBe('.*');
    expect(normalizeRevealRegex(undefined)).toBe('.*');
    expect(normalizeRevealRegex('/')).toBe('.*/$');
    expect(normalizeRevealRegex('/page*')).toBe('/page*');
  });

  test('isRevealRegexValid accepts empty and valid regex, rejects invalid (L83-90)', () => {
    expect(isRevealRegexValid('')).toBe(true);
    expect(isRevealRegexValid(null)).toBe(true);
    expect(isRevealRegexValid('/page.*')).toBe(true);
    expect(isRevealRegexValid('[')).toBe(false);
  });
});

describe('buildActiveRevealRules (L104-170)', () => {
  test('builds country index and normalizes regex/website/state codes', () => {
    const active = buildActiveRevealRules([
      {
        id: 1n,
        regexUrl: '',
        websiteId: 10n,
        countries: [{ code: 'BE' }, { code: 'US' }],
        states: [],
      },
      {
        id: 2n,
        regexUrl: '/',
        websiteId: null,
        countries: [{ code: 'BE' }],
        states: [],
      },
    ]);

    expect(active.rules).toEqual([
      {
        id: 1n,
        regex: '.*',
        websiteId: 10n,
        countryCodes: ['BE', 'US'],
        stateCodes: [
          ['BE', null],
          ['US', null],
        ],
      },
      {
        id: 2n,
        regex: '.*/$',
        websiteId: false,
        countryCodes: ['BE'],
        stateCodes: [['BE', null]],
      },
    ]);
    expect(active.countryRules).toEqual({ BE: [0, 1], US: [0] });
  });

  test('state-specific rule removes country wildcard for that country only (L155-164)', () => {
    const active = buildActiveRevealRules([
      {
        id: 1n,
        regexUrl: '.*',
        websiteId: null,
        countries: [{ code: 'US' }, { code: 'BE' }],
        states: [{ countryCode: 'US', code: 'NY' }],
      },
    ]);
    expect(active.rules[0].stateCodes).toEqual([
      ['BE', null],
      ['US', 'NY'],
    ]);
  });
});

describe('matchRevealRules (L180-196)', () => {
  const active = buildActiveRevealRules([
    {
      id: 1n,
      regexUrl: '/pricing',
      websiteId: 2n,
      countries: [{ code: 'US' }],
      states: [{ countryCode: 'US', code: 'NY' }],
    },
    {
      id: 2n,
      regexUrl: '.*',
      websiteId: null,
      countries: [{ code: 'US' }],
      states: [],
    },
  ]);

  test('matches by country/state, website, exclusion and regex', () => {
    const matches = matchRevealRules({
      activeRules: active,
      websiteId: 2n,
      url: 'https://example.com/pricing',
      countryCode: 'US',
      stateCode: 'NY',
      rulesExcluded: [],
    });
    expect(matches.map((r) => r.id)).toEqual([1n, 2n]);
  });

  test('excludes rule ids present as strings (cookie format)', () => {
    const matches = matchRevealRules({
      activeRules: active,
      websiteId: 2n,
      url: 'https://example.com/pricing',
      countryCode: 'US',
      stateCode: 'NY',
      rulesExcluded: ['1'],
    });
    expect(matches.map((r) => r.id)).toEqual([2n]);
  });

  test('rejects wrong website, wrong state, or non-matching url', () => {
    expect(
      matchRevealRules({
        activeRules: active,
        websiteId: 9n,
        url: 'https://example.com/pricing',
        countryCode: 'US',
        stateCode: 'NY',
        rulesExcluded: [],
      }).map((r) => r.id),
    ).toEqual([2n]);

    expect(
      matchRevealRules({
        activeRules: active,
        websiteId: 2n,
        url: 'https://example.com/pricing',
        countryCode: 'US',
        stateCode: 'CA',
        rulesExcluded: [],
      }).map((r) => r.id),
    ).toEqual([2n]);

    expect(
      matchRevealRules({
        activeRules: active,
        websiteId: 2n,
        url: 'https://example.com/about',
        countryCode: 'US',
        stateCode: 'NY',
        rulesExcluded: [],
      }).map((r) => r.id),
    ).toEqual([2n]);
  });
});
