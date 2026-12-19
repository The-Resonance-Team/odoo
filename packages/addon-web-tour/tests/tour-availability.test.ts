import { describe, expect, test } from 'bun:test';

import {
  canConsumeTour,
  computeTourEnabled,
  consumeTour,
  firstTourJson,
  getCurrentTour,
  isCurrentTourEligible,
  sessionInfoTours,
  tourByNameDomain,
  toursToRunDomain,
} from '../index';

// Odoo source: odoo-old/addons/web_tour/models/tour.py:30-47,
// models/res_users.py:9-18 and models/ir_http.py:7-11. The expected
// current-tour order is tests/test_tours.py:test_get_current_tour.

describe('toursToRunDomain', () => {
  test('non-custom tours the user has not consumed', () => {
    expect(toursToRunDomain(7)).toEqual([
      ['custom', '=', false],
      ['user_consumed_ids', 'not in', 7],
    ]);
  });
});

describe('tourByNameDomain', () => {
  test('searches by exact name', () => {
    expect(tourByNameDomain('my_tour')).toEqual([['name', '=', 'my_tour']]);
  });
});

describe('computeTourEnabled', () => {
  const enabled = (overrides = {}) =>
    computeTourEnabled({ isAdmin: true, demoModulesCount: 0, currentTest: false, ...overrides });

  test('an admin, no demo module and no running test', () => {
    expect(enabled()).toBe(true);
  });

  test('a non-admin is disabled', () => {
    expect(enabled({ isAdmin: false })).toBe(false);
  });

  test('any demo module disables it', () => {
    expect(enabled({ demoModulesCount: 1 })).toBe(false);
  });

  test('a test run disables it even with demo modules', () => {
    expect(enabled({ currentTest: true })).toBe(false);
    expect(enabled({ currentTest: true, demoModulesCount: 2 })).toBe(false);
  });
});

describe('user guards', () => {
  test('the current tour needs an existing, onboarded internal user', () => {
    expect(isCurrentTourEligible(null)).toBe(false);
    expect(isCurrentTourEligible({})).toBe(false);
    expect(isCurrentTourEligible({ tourEnabled: true })).toBe(false);
    expect(isCurrentTourEligible({ tourEnabled: false, isInternal: true })).toBe(false);
    expect(isCurrentTourEligible({ tourEnabled: true, isInternal: true })).toBe(true);
  });

  test('consuming only needs an internal user', () => {
    expect(canConsumeTour(null)).toBe(false);
    expect(canConsumeTour({})).toBe(false);
    expect(canConsumeTour({ isInternal: true })).toBe(true);
  });
});

describe('consumeTour', () => {
  test('links an internal user to a found tour', () => {
    expect(consumeTour({ isInternal: true }, true)).toBe(true);
  });

  test('does nothing without the tour or for a non-internal user', () => {
    expect(consumeTour({ isInternal: true }, false)).toBe(false);
    expect(consumeTour({ isInternal: false }, true)).toBe(false);
    expect(consumeTour(null, true)).toBe(false);
  });
});

describe('getCurrentTour', () => {
  const user = { tourEnabled: true, isInternal: true };

  test('no user or no onboarding gives null (Odoo None)', () => {
    expect(getCurrentTour({ user: null, tours: ['a'] })).toBeNull();
    expect(getCurrentTour({ user: { ...user, tourEnabled: false }, tours: ['a'] })).toBeNull();
    expect(getCurrentTour({ user: { ...user, isInternal: false }, tours: ['a'] })).toBeNull();
  });

  test('no remaining tour gives false (Odoo False)', () => {
    expect(getCurrentTour({ user, tours: [] })).toBe(false);
  });

  test('the first tour of the search wins', () => {
    expect(getCurrentTour({ user, tours: [{ name: 'their_tour' }, { name: 'my_tour' }] })).toEqual({
      name: 'their_tour',
    });
  });
});

describe('firstTourJson', () => {
  test('the first element or false', () => {
    expect(firstTourJson([])).toBe(false);
    expect(firstTourJson(['a', 'b'])).toBe('a');
  });
});

describe('sessionInfoTours', () => {
  test('adds tour_enabled and current_tour to the session info', () => {
    expect(sessionInfoTours({ tourEnabled: true, currentTour: { name: 'my_tour' } })).toEqual({
      tour_enabled: true,
      current_tour: { name: 'my_tour' },
    });
    expect(sessionInfoTours({ tourEnabled: false, currentTour: false })).toEqual({
      tour_enabled: false,
      current_tour: false,
    });
  });
});
