import { describe, expect, test } from 'bun:test';

import {
  PORTAL_AUTOCOMPLETE_DEBOUNCE_MS,
  PORTAL_AUTOCOMPLETE_MIN_LENGTH,
  PORTAL_AUTOCOMPLETE_SELECTOR,
  PORTAL_AUTOCOMPLETE_TRIGGER_INPUTS,
  planPortalAddressFormUpdate,
  shouldTriggerPortalAutocomplete,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_address_autocomplete/static/src/interactions/address_form.js
// AddressForm :8-129; views/templates.xml :5-13.

describe('portal autocomplete constants', () => {
  test('match the Odoo interaction wiring', () => {
    expect(PORTAL_AUTOCOMPLETE_DEBOUNCE_MS).toBe(200);
    expect(PORTAL_AUTOCOMPLETE_MIN_LENGTH).toBe(5);
    expect(PORTAL_AUTOCOMPLETE_SELECTOR).toBe(
      "input[name='street'][data-autocomplete-enabled='1']",
    );
    expect(PORTAL_AUTOCOMPLETE_TRIGGER_INPUTS).toEqual(['street', 'street_name']);
  });
});

describe('shouldTriggerPortalAutocomplete', () => {
  test('triggers at length >= 5 (portal uses >=, unlike backend widget > 5)', () => {
    expect(shouldTriggerPortalAutocomplete('1234')).toBe(false);
    expect(shouldTriggerPortalAutocomplete('12345')).toBe(true);
    expect(shouldTriggerPortalAutocomplete('Rue d')).toBe(true);
  });
});

describe('planPortalAddressFormUpdate', () => {
  test('maps a full details response to the portal form fields', () => {
    expect(
      planPortalAddressFormUpdate({
        formatted_street_number: '42 A fictional Street',
        street: 'A fictional Street',
        number: 42,
        zip: '12345',
        city: 'A Fictional City',
        street2: 'Apt 2',
        country: [233, 'United States'],
        state: [1, 'Alabama'],
        city_id: [99, 'A Fictional City'],
      }),
    ).toEqual({
      street: '42 A fictional Street',
      streetName: 'A fictional Street',
      streetNumber: 42,
      zip: '12345',
      city: 'A Fictional City',
      street2: 'Apt 2',
      countryId: 233,
      stateId: 1,
      cityId: 99,
    });
  });

  test('clears zip/city/street2 when missing and omits optional fields', () => {
    expect(planPortalAddressFormUpdate({})).toEqual({
      zip: '',
      city: '',
      street2: '',
    });
    expect(
      planPortalAddressFormUpdate({
        formatted_street_number: null,
        street: null,
        number: null,
        zip: null,
        city: null,
        street2: null,
        country: null,
        state: null,
        city_id: null,
      }),
    ).toEqual({
      zip: '',
      city: '',
      street2: '',
    });
  });

  test('keeps street/street_name/street_number unset when values are falsy (JS truthiness)', () => {
    const plan = planPortalAddressFormUpdate({
      formatted_street_number: '',
      street: '',
      number: 0,
      zip: '1000',
      city: 'Brussels',
    });
    expect(plan.street).toBeUndefined();
    expect(plan.streetName).toBeUndefined();
    expect(plan.streetNumber).toBeUndefined();
    expect(plan.zip).toBe('1000');
    expect(plan.city).toBe('Brussels');
  });

  test('sets country/state/city ids from the first tuple element', () => {
    const plan = planPortalAddressFormUpdate({
      country: [21, 'Belgium'],
      state: [0, 'Some State'],
      city_id: [7, 'Ramillies'],
    });
    expect(plan.countryId).toBe(21);
    expect(plan.stateId).toBe(0);
    expect(plan.cityId).toBe(7);
  });

  test('does not require country/state/city when absent (DOM guards are caller concerns)', () => {
    const plan = planPortalAddressFormUpdate({
      formatted_street_number: '1 Main St',
      zip: '12345',
      city: 'City',
    });
    expect('countryId' in plan).toBe(false);
    expect('stateId' in plan).toBe(false);
    expect('cityId' in plan).toBe(false);
  });
});
