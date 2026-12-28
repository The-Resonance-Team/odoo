import { describe, expect, test } from 'bun:test';

import {
  NEUTRALIZED_GOOGLE_PLACES_API_KEY,
  autocompleteEnabledAttrValue,
  hasGooglePlacesApiKey,
  selectPlacesApiKey,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_address_autocomplete/controllers/main.py
// _get_api_key :8-11; models/website.py has_google_places_api_key :15-16;
// data/neutralize.sql :2-3; views/templates.xml :8-10.

describe('hasGooglePlacesApiKey', () => {
  test('is true for a configured key', () => {
    expect(hasGooglePlacesApiKey('AIzaSy-real-key')).toBe(true);
  });

  test('is true for the neutralized dummy key (truthy, like Odoo bool())', () => {
    expect(hasGooglePlacesApiKey(NEUTRALIZED_GOOGLE_PLACES_API_KEY)).toBe(true);
    expect(NEUTRALIZED_GOOGLE_PLACES_API_KEY).toBe('dummy');
  });

  test('is false for missing or empty values', () => {
    expect(hasGooglePlacesApiKey('')).toBe(false);
    expect(hasGooglePlacesApiKey(false)).toBe(false);
    expect(hasGooglePlacesApiKey(null)).toBe(false);
    expect(hasGooglePlacesApiKey(undefined)).toBe(false);
  });
});

describe('autocompleteEnabledAttrValue', () => {
  test('emits the template attribute value', () => {
    expect(autocompleteEnabledAttrValue('key')).toBe('1');
    expect(autocompleteEnabledAttrValue('')).toBe('0');
    expect(autocompleteEnabledAttrValue(undefined)).toBe('0');
  });
});

describe('selectPlacesApiKey', () => {
  test('uses the website key for public/frontend requests', () => {
    expect(selectPlacesApiKey({ useEmployeesKey: false, websiteKey: 'web-key' })).toEqual({
      source: 'website',
      key: 'web-key',
    });
  });

  test('returns the website key as-is without fallback when not using employees key', () => {
    expect(selectPlacesApiKey({ useEmployeesKey: false, websiteKey: '' })).toEqual({
      source: 'website',
      key: '',
    });
    expect(selectPlacesApiKey({ useEmployeesKey: false, websiteKey: false })).toEqual({
      source: 'website',
      key: false,
    });
    expect(selectPlacesApiKey({ useEmployeesKey: false, websiteKey: null })).toEqual({
      source: 'website',
      key: null,
    });
    expect(selectPlacesApiKey({ useEmployeesKey: false, websiteKey: undefined })).toEqual({
      source: 'website',
      key: undefined,
    });
  });

  test('delegates to the employees/global key path when useEmployeesKey is true', () => {
    expect(selectPlacesApiKey({ useEmployeesKey: true, websiteKey: 'web-key' })).toEqual({
      source: 'employees',
    });
  });
});
