import { describe, expect, test } from 'bun:test';

import { computePrivateCityId, planPrivateCityInverse } from '../index';

// Odoo 20 source:
//   odoo-old/addons/hr_address_extended/models/hr_version.py
//     _compute_private_city_id :17-21, _inverse_private_city_id :23-28
//   odoo-old/addons/hr_address_extended/models/hr_employee.py
//     _onchange_private_city_id :7-9 (delegates to the version inverse)
// Odoo test cases: addons/hr_address_extended/tests/test_hr_version.py
//   test_onchange_private_city_id_fills_state_new_employee :25-32,
//   test_onchange_private_city_id_fills_state_existing_employee :35-44 and
//   test_write_private_city_id_fills_state :47-52 use the city "Kiwi center"
//   (zip 88800) in the state "Kiwi Land".

const KIWI_CITY = { id: 11n, name: 'Kiwi center', zipcode: '88800', stateId: 7n };

describe('computePrivateCityId', () => {
  test('a city in the same state is kept', () => {
    expect(computePrivateCityId(11n, 7n, 7n)).toBe(11n);
  });

  test('a city in another state is cleared', () => {
    expect(computePrivateCityId(11n, 7n, 8n)).toBeNull();
  });

  test('a city is kept when the version has no state', () => {
    expect(computePrivateCityId(11n, 7n, null)).toBe(11n);
  });

  test('a city without a state is cleared against a set state', () => {
    // Odoo compares recordsets: False != state, so the city is cleared.
    expect(computePrivateCityId(11n, null, 7n)).toBeNull();
  });

  test('a city without a state is kept when the version has none', () => {
    expect(computePrivateCityId(11n, null, null)).toBe(11n);
  });

  test('no city stays empty', () => {
    expect(computePrivateCityId(null, null, 7n)).toBeNull();
    expect(computePrivateCityId(undefined, undefined, undefined)).toBeNull();
  });
});

describe('planPrivateCityInverse', () => {
  // test_onchange_private_city_id_fills_state_new_employee :25-32,
  // test_onchange_private_city_id_fills_state_existing_employee :35-44 and
  // test_write_private_city_id_fills_state :47-52 share this decision: the
  // form and write paths all end in the version inverse.
  test('fills state, city and zip (the three Odoo form and write tests)', () => {
    expect(planPrivateCityInverse(KIWI_CITY)).toEqual({
      stateId: 7n,
      city: 'Kiwi center',
      zip: '88800',
    });
  });

  test('a city without a state or zip plans null writes', () => {
    expect(planPrivateCityInverse({ id: 3n, name: 'Springfield' })).toEqual({
      stateId: null,
      city: 'Springfield',
      zip: null,
    });
  });

  test('no city plans no write', () => {
    expect(planPrivateCityInverse(null)).toEqual({});
    expect(planPrivateCityInverse(undefined)).toEqual({});
  });
});
