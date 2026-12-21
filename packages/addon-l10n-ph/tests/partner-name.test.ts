import { describe, expect, test } from 'bun:test';

import { phPartnerNameFields, splitPhName } from '@odoo/addon-l10n-ph';

// Transcribed from l10n_ph/tests/test_partner_name.py test_name_computation.
const NAMES_TO_TEST: readonly (readonly [string, readonly [string, string, string]])[] = [
  ['Jose Rizal', ['Jose', '', 'Rizal']],
  ['Maria Clara Santos Reyes', ['Maria Clara', 'Santos', 'Reyes']],
  ['Jose Maria Eduardo Santos Reyes', ['Jose Maria Eduardo', 'Santos', 'Reyes']],
  ['Rizal', ['', '', 'Rizal']],
  ['   Pedro   ', ['', '', 'Pedro']],
  ['Juan dela Cruz', ['Juan', '', 'dela Cruz']],
  ['Ana de la Rosa', ['Ana', '', 'de la Rosa']],
  ['Miguel del Rosario', ['Miguel', '', 'del Rosario']],
  ['Maria de los Santos', ['Maria', '', 'de los Santos']],
  ['Jose San Diego', ['Jose', '', 'San Diego']],
  ['Juan dela Cruz Reyes', ['Juan', 'dela Cruz', 'Reyes']],
  ['Juan San Miguel Cruz', ['Juan', 'San Miguel', 'Cruz']],
  ['Ana Sta Maria Bautista', ['Ana', 'Sta Maria', 'Bautista']],
  ['Miguel de los Reyes Garcia', ['Miguel', 'de los Reyes', 'Garcia']],
  ['Jose Sto Tomas Mendoza', ['Jose', 'Sto Tomas', 'Mendoza']],
  ['Maria Anna de los Reyes dela Cruz', ['Maria Anna', 'de los Reyes', 'dela Cruz']],
  ['Jose San Juan de Castro', ['Jose', 'San Juan', 'de Castro']],
  ['Carlos del Mundo Sta Maria', ['Carlos', 'del Mundo', 'Sta Maria']],
  ['Luz de la Peña del Rosario', ['Luz', 'de la Peña', 'del Rosario']],
  ['Maria del Carmen Santos Reyes', ['Maria del Carmen', 'Santos', 'Reyes']],
  ['Sancho Panza dela Cruz', ['Sancho', 'Panza', 'dela Cruz']],
  ['Mac Arthur Tolentino dela Rosa', ['Mac Arthur', 'Tolentino', 'dela Rosa']],
  ['Maria del Carmen de los Santos dela Peña', ['Maria del Carmen', 'de los Santos', 'dela Peña']],
  [
    'Juan Miguel Mac Arthur de la Rosa San Jose',
    ['Juan Miguel Mac Arthur', 'de la Rosa', 'San Jose'],
  ],
  ['Maria-Clara delos Santos-Reyes', ['Maria-Clara', '', 'delos Santos-Reyes']],
  ['Jose-Maria dela Cruz Garcia-Lopez', ['Jose-Maria', 'dela Cruz', 'Garcia-Lopez']],
  ['  Juan   Miguel   de  la   Cruz  ', ['Juan', 'Miguel', 'de la Cruz']],
  ['Maria   dela   Peña   Santos', ['Maria', 'dela Peña', 'Santos']],
  ['Juan dela Cruz Jr.', ['Juan Jr', '', 'dela Cruz']],
  ['Fernando Poe Jr', ['Fernando Jr', '', 'Poe']],
  ['Emilio Aguinaldo Sr.', ['Emilio Sr', '', 'Aguinaldo']],
  ['Jose Maria Santos Reyes III', ['Jose Maria III', 'Santos', 'Reyes']],
  ['Ramon Magsaysay IV', ['Ramon IV', '', 'Magsaysay']],
  ['Rosa Santos Vda. de Ramos', ['Rosa', 'Santos', 'Vda. de Ramos']],
  ['Maria Cruz Vda de los Reyes', ['Maria', 'Cruz', 'Vda de los Reyes']],
  ['Juan dela Cruz, Jr.', ['Juan Jr', '', 'dela Cruz']],
  ['Jose Maria Santos Reyes, III', ['Jose Maria III', 'Santos', 'Reyes']],
  ['Atty. Juan dela Cruz', ['Juan', '', 'dela Cruz']],
  ['Dr. Maria Clara Santos Reyes', ['Maria Clara', 'Santos', 'Reyes']],
  ['Engr Lito Cruz', ['Lito', '', 'Cruz']],
  ['Atty. Juan dela Cruz, Jr.', ['Juan Jr', '', 'dela Cruz']],
  ['Dra. Maria Clara dos Santos, CPA', ['Maria', 'Clara', 'dos Santos']],
  ['Hon Mac Arthur Tolentino da Silva RN', ['Mac Arthur', 'Tolentino', 'da Silva']],
  ['Fr. Jose Al Rashid MD', ['Jose', '', 'Al Rashid']],
  ['Gov. Ana St. Clair, PhD', ['Ana', '', 'St. Clair']],
  ['Ptr Sancho Panza St Maria', ['Sancho', 'Panza', 'St Maria']],
  ['Gen Carlos von Trapp Esq.', ['Carlos', '', 'von Trapp']],
  ['Sec. Luz van Rijn Snr', ['Luz Snr', '', 'van Rijn']],
];

describe('splitPhName (l10n_ph res_partner.py split_name)', () => {
  test('splits every Odoo test vector through the computed fields', () => {
    for (const [name, expected] of NAMES_TO_TEST) {
      const fields = phPartnerNameFields({ name, entityType: null, fiscalCountryCodes: ['PH'] });
      expect([fields.firstName, fields.middleName, fields.lastName], name).toEqual([...expected]);
    }
  });

  test('returns the suffix separately', () => {
    expect(splitPhName('Juan dela Cruz Jr.').suffix).toBe('Jr.');
    expect(splitPhName('Jose Rizal').suffix).toBe('');
  });

  test('a lone name lands in the last name', () => {
    expect(splitPhName('Rizal')).toEqual({
      firstName: '',
      middleName: '',
      lastName: 'Rizal',
      suffix: '',
    });
  });
});

describe('phPartnerNameFields (_l10n_ph_compute_split_name)', () => {
  const input = (overrides: Partial<Parameters<typeof phPartnerNameFields>[0]>) => ({
    name: 'Juan dela Cruz Jr.',
    entityType: null,
    fiscalCountryCodes: ['PH'],
    ...overrides,
  });

  test('a PH individual is split and the suffix is appended to the first name', () => {
    expect(phPartnerNameFields(input({}))).toEqual({
      firstName: 'Juan Jr',
      middleName: '',
      lastName: 'dela Cruz',
    });
  });

  test('a corporation gets no split name (Odoo test_name_computation_corporate)', () => {
    expect(phPartnerNameFields(input({ entityType: 'corporation' }))).toEqual({
      firstName: false,
      middleName: false,
      lastName: false,
    });
  });

  test('a non-PH partner gets no split name', () => {
    expect(phPartnerNameFields(input({ fiscalCountryCodes: ['US'] }))).toEqual({
      firstName: false,
      middleName: false,
      lastName: false,
    });
  });

  test('a partner without a name gets no split name', () => {
    expect(phPartnerNameFields(input({ name: '' }))).toEqual({
      firstName: false,
      middleName: false,
      lastName: false,
    });
  });
});
