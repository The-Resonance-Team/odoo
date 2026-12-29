import { describe, expect, test } from 'bun:test';

import {
  buildSuggestionDescription,
  getEnrichMethod,
  getSearchConfig,
  isGSTNumber,
  prepareSuggestions,
  removeUselessFields,
  sanitizeVAT,
  shouldSkipNoResultsSearch,
  shouldTriggerCompanyEnrich,
  validateSearchTerm,
} from '../index';

describe('sanitizeVAT', () => {
  test('strips non-alnum', () => {
    expect(sanitizeVAT('BE 0477.472-701')).toBe('BE0477472701');
  });
  test('empty', () => {
    expect(sanitizeVAT(null)).toBe('');
  });
});

describe('isGSTNumber', () => {
  test('valid gst', () => {
    expect(isGSTNumber('27AAPFU0939F1ZV')).toBe(true);
  });
  test('invalid length', () => {
    expect(isGSTNumber('abc')).toBe(false);
  });
});

describe('validateSearchTerm', () => {
  test('length > 2', () => {
    expect(validateSearchTerm('ab')).toBe(false);
    expect(validateSearchTerm('abc')).toBe(true);
    expect(validateSearchTerm(null)).toBe(false);
  });
});

describe('removeUselessFields', () => {
  test('deletes non-kept', () => {
    const c: any = { name: 'A', vat: 'V', foo: 'bar' };
    removeUselessFields(c, ['name', 'vat']);
    expect(c).toEqual({ name: 'A', vat: 'V' });
  });
});

describe('buildSuggestionDescription', () => {
  test('city + country when worldwide', () => {
    const s = { city: 'Ramillies', country_id: { display_name: 'Belgium' } };
    expect(buildSuggestionDescription(s as any, 0)).toBe('Ramillies, Belgium');
  });
  test('city only when country filter', () => {
    const s = { city: 'Ramillies', country_id: { display_name: 'Belgium' } };
    expect(buildSuggestionDescription(s as any, 1)).toBe('Ramillies');
  });
  test('city_id display name', () => {
    const s = { city_id: { display_name: 'X' } };
    expect(buildSuggestionDescription(s as any, 1)).toBe('X');
  });
});

describe('prepareSuggestions', () => {
  test('sets query and description', () => {
    const sug = [{ city: 'C', country_id: { display_name: 'B' } }];
    const out = prepareSuggestions(sug as any, 'q', 0);
    expect(out[0].query).toBe('q');
    expect(out[0].description).toBe('C, B');
  });
});

describe('shouldSkipNoResultsSearch', () => {
  test('prefix', () => {
    expect(shouldSkipNoResultsSearch('name', 'abc1234', 'abc123')).toBe(true);
    expect(shouldSkipNoResultsSearch('vat', 'abc1234', 'abc123')).toBe(false);
    expect(shouldSkipNoResultsSearch('name', 'abc', null)).toBe(false);
  });
});

describe('getEnrichMethod', () => {
  test('gst', () => {
    expect(getEnrichMethod({ query: '27AAPFU0939F1ZV', duns: '1' })).toEqual({
      method: 'gst',
      args: ['27AAPFU0939F1ZV'],
    });
  });
  test('duns', () => {
    expect(getEnrichMethod({ query: 'abc', duns: '9' })).toEqual({ method: 'duns', args: ['9'] });
  });
});

describe('getSearchConfig', () => {
  test('DUNS', () => {
    expect(getSearchConfig('DUNS', '123456789', 5, false)).toEqual({ isValid: true, countryId: 0 });
    expect(getSearchConfig('DUNS', '123', 5, false)).toEqual({ isValid: false, countryId: 0 });
  });
  test('BE_EN', () => {
    expect(getSearchConfig('BE_EN', '1234567890', 5, true)).toEqual({
      isValid: true,
      countryId: 0,
    });
  });
  test('fallback', () => {
    expect(getSearchConfig('OTHER', 'abcd', 5, false)).toEqual({ isValid: true, countryId: 5 });
  });
});

describe('shouldTriggerCompanyEnrich', () => {
  test('truthy', () => {
    expect(shouldTriggerCompanyEnrich(true)).toBe(true);
    expect(shouldTriggerCompanyEnrich(false)).toBe(false);
  });
});
