import { describe, expect, test } from 'bun:test';

import { guessNumberFromInput } from '../index';

// Odoo 20 source: odoo-old/addons/google_address_autocomplete/controllers/google_address_autocomplete.py
// _guess_number_from_input :83-95.

describe('guessNumberFromInput', () => {
  test('removes zip, street and city, keeps the first comma part and trims', () => {
    expect(
      guessNumberFromInput('12 Main Street, Springfield 12345', {
        street: 'Main Street',
        city: 'Springfield',
        zip: '12345',
      }),
    ).toBe('12');
  });

  test('keeps the full input when no part matches', () => {
    expect(
      guessNumberFromInput('odoo farm 2', {
        street: 'rue des Bourlottes',
        city: 'Ramillies',
        zip: '1367',
      }),
    ).toBe('odoo farm 2');
  });

  test('removes every occurrence like Python str.replace', () => {
    expect(guessNumberFromInput('Main Street Main Street 7', { street: 'Main Street' })).toBe('7');
  });

  test('missing standard fields remove nothing', () => {
    expect(guessNumberFromInput('42 Foo, Bar', {})).toBe('42 Foo');
  });

  test('trims after splitting on the comma', () => {
    expect(guessNumberFromInput('  42  , Bar', {})).toBe('42');
  });
});
