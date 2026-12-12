import { describe, expect, test } from 'bun:test';

import { joinStreet, splitStreet } from '../index';

// Odoo 20 source:
//   odoo-old/odoo/tools/business_data.py street_split :101-116, _ADDRESS_REGEXES :6-30
//   odoo-old/addons/base_address_extended/models/res_partner.py
//     _inverse_street_data :24-30, _compute_street_data :32-37
// Odoo test cases: addons/base_address_extended/tests/test_street_fields.py
//   test_partner_create :17-46 (street, street_name, street_number,
//   street_number2, computed street).
const VALUES: ReadonlyArray<
  readonly [street: string, name: string, number: string, number2: string, joined: string]
> = [
  ['', '', '', '', ''],
  ['Place Royale', 'Place Royale', '', '', 'Place Royale'],
  ['Chaussee de Namur 40a - 2b', 'Chaussee de Namur', '40a', '2b', 'Chaussee de Namur 40a - 2b'],
  ['Chaussee de Namur 1', 'Chaussee de Namur', '1', '', 'Chaussee de Namur 1'],
  ['40 Chaussee de Namur', 'Chaussee de Namur', '40', '', 'Chaussee de Namur 40'],
  [
    'Chaussee de Namur, 40 - Apt 2b',
    'Chaussee de Namur',
    '40',
    'Apt 2b',
    'Chaussee de Namur 40 - Apt 2b',
  ],
  [
    'header Chaussee de Namur, 40 trailer ',
    'header Chaussee de Namur',
    '40',
    '',
    'header Chaussee de Namur 40',
  ],
  ['\nCl 53\n # 43 - 81', 'Cl 53\n #', '43', '81', 'Cl 53\n # 43 - 81'],
  [
    'Street Line 1\nNumber Line 2 44 76',
    'Street Line 1\nNumber Line 2 44',
    '76',
    '',
    'Street Line 1\nNumber Line 2 44 76',
  ],
  [
    '1600 Pennsylvania Ave NW, Apt 4B',
    'Pennsylvania Ave NW',
    '1600',
    'Apt 4B',
    'Pennsylvania Ave NW 1600 - Apt 4B',
  ],
  ['10, Rue de la Paix', 'Rue de la Paix', '10', '', 'Rue de la Paix 10'],
  ['Calle Gran Vía, 42, 3º Dcha', 'Calle Gran Vía', '42', '3º Dcha', 'Calle Gran Vía 42 - 3º Dcha'],
  [
    'Jean-Baptiste-Lebas 12 - A-3',
    'Jean-Baptiste-Lebas',
    '12',
    'A-3',
    'Jean-Baptiste-Lebas 12 - A-3',
  ],
  [
    'Jean-Baptiste-Lebas, 12 / A-3',
    'Jean-Baptiste-Lebas',
    '12',
    'A-3',
    'Jean-Baptiste-Lebas 12 - A-3',
  ],
  [
    '1-7-1 Nagatacho, Chiyoda-ku, Apt 3',
    'Nagatacho, Chiyoda-ku',
    '1-7-1',
    'Apt 3',
    'Nagatacho, Chiyoda-ku 1-7-1 - Apt 3',
  ],
];

describe('splitStreet', () => {
  for (const [street, name, number, number2] of VALUES) {
    test(`splits ${JSON.stringify(street)}`, () => {
      expect(splitStreet(street)).toEqual({
        streetName: name,
        streetNumber: number,
        streetNumber2: number2,
      });
    });
  }

  test('a missing street splits to empty parts', () => {
    expect(splitStreet(null)).toEqual({ streetName: '', streetNumber: '', streetNumber2: '' });
    expect(splitStreet(undefined)).toEqual({
      streetName: '',
      streetNumber: '',
      streetNumber2: '',
    });
  });
});

describe('joinStreet', () => {
  for (const [, name, number, number2, joined] of VALUES) {
    test(`joins ${JSON.stringify([name, number, number2])}`, () => {
      expect(joinStreet({ streetName: name, streetNumber: number, streetNumber2: number2 })).toBe(
        joined,
      );
    });
  }

  test('missing parts join to an empty street', () => {
    expect(joinStreet({})).toBe('');
    expect(joinStreet({ streetName: null, streetNumber: null, streetNumber2: null })).toBe('');
  });

  test('a Unicode decimal digit counts as a door number', () => {
    // Python \\d matches every Nd digit; JS \\d is ASCII only, so the port uses \\p{Nd}.
    expect(splitStreet('Rue 12 - ٣')).toEqual({
      streetName: 'Rue',
      streetNumber: '12',
      streetNumber2: '٣',
    });
  });
});
