import { describe, expect, test } from 'bun:test';

import {
  PA_CONSTRAINT_MESSAGES,
  validatePaCities,
  validatePaCorregimientos,
} from '@odoo/addon-l10n-pa';

// Sources: odoo-old/addons/l10n_pa/models/res_city.py:11-14 and
// models/res_city_corregimiento.py:23-30.

describe('validatePaCities', () => {
  test('distinct codes are valid', () => {
    expect(
      validatePaCities([
        { cityId: 'city_1', code: '1-1' },
        { cityId: 'city_2', code: '1-2' },
      ]),
    ).toEqual([]);
  });

  test('a duplicated DGI code is one violation with the Odoo message', () => {
    const violations = validatePaCities([
      { cityId: 'city_1', code: '1-1' },
      { cityId: 'city_2', code: '1-1' },
    ]);
    expect(violations).toHaveLength(1);
    expect(violations[0]?.constraint).toBe('cityCodeUnique');
    expect(violations[0]?.message).toBe(PA_CONSTRAINT_MESSAGES.cityCodeUnique);
    expect(violations[0]?.values).toEqual(['1-1', 'city_1:1-1', 'city_2:1-1']);
  });

  test('empty codes do not collide, like a NULL unique column', () => {
    expect(
      validatePaCities([
        { cityId: 'city_1', code: null },
        { cityId: 'city_2', code: null },
      ]),
    ).toEqual([]);
  });
});

describe('validatePaCorregimientos', () => {
  test('same name in different districts is valid', () => {
    expect(
      validatePaCorregimientos([
        { cityId: 'city_1', name: 'Cabecera', code: '1-1-1' },
        { cityId: 'city_2', name: 'Cabecera', code: '2-1-1' },
      ]),
    ).toEqual([]);
  });

  test('a duplicated name in one district violates the district rule', () => {
    const violations = validatePaCorregimientos([
      { cityId: 'city_1', name: 'Cabecera', code: '1-1-1' },
      { cityId: 'city_1', name: 'Cabecera', code: '1-1-2' },
    ]);
    expect(violations.map((violation) => violation.constraint)).toEqual([
      'corregimientoNameCityUnique',
    ]);
    expect(violations[0]?.message).toBe(PA_CONSTRAINT_MESSAGES.corregimientoNameCityUnique);
  });

  test('a duplicated DGI code anywhere violates the code rule', () => {
    const violations = validatePaCorregimientos([
      { cityId: 'city_1', name: 'One', code: '1-1-1' },
      { cityId: 'city_2', name: 'Two', code: '1-1-1' },
    ]);
    expect(violations.map((violation) => violation.constraint)).toEqual([
      'corregimientoCodeUnique',
    ]);
    expect(violations[0]?.message).toBe(PA_CONSTRAINT_MESSAGES.corregimientoCodeUnique);
  });

  test('both rules can fail on the same rows', () => {
    const violations = validatePaCorregimientos([
      { cityId: 'city_1', name: 'Same', code: '9-9-9' },
      { cityId: 'city_1', name: 'Same', code: '9-9-9' },
    ]);
    expect(violations.map((violation) => violation.constraint)).toEqual([
      'corregimientoNameCityUnique',
      'corregimientoCodeUnique',
    ]);
  });
});
