import { describe, expect, test } from 'bun:test';

import {
  STANDARD_ADDRESS_FIELDS,
  extractAddressFieldMap,
  planAddressFieldUpdate,
  type AddressUpdateInput,
  type StandardAddress,
} from '../index';

// Odoo 20 source: odoo-old/addons/google_address_autocomplete/static/src/address_autocomplete/google_address_autocomplete.js
// selectAddressProposition :89-130 and extractProps :154-166.
// Expected values: static/tests/google_address_autocomplete.test.js.

const DETAILS: StandardAddress = {
  country: [13n, 'Belgium'],
  number: '9',
  city: 'Ramillies',
  street: 'rue des Bourlottes',
  zip: '1367',
  state: [2n, 'Brabant Wallon'],
  formatted_street_number: 'rue des Bourlottes 9',
  street2: 'Ferme 2',
};

const PARTNER_ACTIVE_FIELDS = {
  street: {},
  street2: {},
  city: {},
  state_id: {},
  zip: {},
  country_id: {},
};

const PARTNER_FIELDS = {
  street: { type: 'char' },
  street2: { type: 'char' },
  city: { type: 'char' },
  state_id: { type: 'many2one' },
  zip: { type: 'char' },
  country_id: { type: 'many2one' },
};

function partnerInput(overrides: Partial<AddressUpdateInput> = {}): AddressUpdateInput {
  return {
    address: DETAILS,
    activeFields: PARTNER_ACTIVE_FIELDS,
    fields: PARTNER_FIELDS,
    fieldName: 'street',
    ...overrides,
  };
}

describe('planAddressFieldUpdate', () => {
  test('fills all standard fields (correctly fill all standard fields)', () => {
    expect(planAddressFieldUpdate(partnerInput())).toEqual({
      street: 'rue des Bourlottes 9',
      street2: 'Ferme 2',
      city: 'Ramillies',
      state_id: { id: 2n, display_name: 'Brabant Wallon' },
      zip: '1367',
      country_id: { id: 13n, display_name: 'Belgium' },
    });
  });

  test('fills the current field with the values of unknown ones', () => {
    // other.model has only some_char and city.
    const values = planAddressFieldUpdate(
      partnerInput({
        activeFields: { some_char: {}, city: {} },
        fields: { some_char: { type: 'char' }, city: { type: 'char' } },
        fieldName: 'some_char',
      }),
    );
    expect(values).toEqual({
      city: 'Ramillies',
      some_char: 'rue des Bourlottes 9 Ferme 2 Brabant Wallon 1367 Belgium',
    });
  });

  test('supports field mapping in options', () => {
    const addressFieldMap = { state_id: 'm2o', zip: 'some_char2', city: 'some_char3' };
    const values = planAddressFieldUpdate(
      partnerInput({
        addressFieldMap,
        activeFields: { some_char: {}, some_char2: {}, some_char3: {}, m2o: {}, city: {} },
        fields: {
          some_char: { type: 'char' },
          some_char2: { type: 'char' },
          some_char3: { type: 'char' },
          m2o: { type: 'many2one' },
          city: { type: 'char' },
        },
        fieldName: 'some_char',
      }),
    );
    expect(values).toEqual({
      some_char: 'rue des Bourlottes 9 Ferme 2 Belgium',
      some_char2: '1367',
      some_char3: 'Ramillies',
      m2o: { id: 2n, display_name: 'Brabant Wallon' },
    });
  });

  test('a missing value in an active field becomes false', () => {
    const values = planAddressFieldUpdate(
      partnerInput({
        address: {},
        activeFields: { street: {}, city: {} },
        fields: { street: { type: 'char' }, city: { type: 'char' } },
      }),
    );
    expect(values).toEqual({ street: false, city: false });
  });

  test('an active current field is not overwritten by the leftovers', () => {
    const values = planAddressFieldUpdate(
      partnerInput({
        activeFields: { street: {} },
        fields: { street: { type: 'char' } },
      }),
    );
    expect(values.street).toBe('rue des Bourlottes 9');
    expect(Object.keys(values)).toEqual(['street']);
  });

  test('follows the Odoo field order', () => {
    expect(STANDARD_ADDRESS_FIELDS).toEqual([
      'street',
      'street2',
      'city',
      'state_id',
      'zip',
      'country_id',
      'city_id',
    ]);
  });
});

describe('extractAddressFieldMap', () => {
  test('keeps only truthy standard field options', () => {
    expect(
      extractAddressFieldMap({
        state_id: 'm2o',
        zip: 'some_char2',
        city: 'some_char3',
        unknown: 'ignored',
        country_id: '',
      }),
    ).toEqual({ state_id: 'm2o', zip: 'some_char2', city: 'some_char3' });
  });

  test('no options give an empty map', () => {
    expect(extractAddressFieldMap()).toEqual({});
  });
});
