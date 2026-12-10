import { describe, expect, test } from 'bun:test';
import {
  computeRoleDefaultColor,
  getRoleUserDomain,
  ROLE_COLOR_MAX,
  ROLE_COLOR_MIN,
} from '../index';

// Odoo 20 source: odoo-old/addons/project/models/project_role.py.
//   _get_default_color :10-11, user_ids domain :17-24.

describe('computeRoleDefaultColor (_get_default_color, :10-11)', () => {
  test('the draw maps onto randint(1, 11), both bounds included', () => {
    expect(computeRoleDefaultColor(0)).toBe(1);
    expect(computeRoleDefaultColor(0.5)).toBe(6);
    expect(computeRoleDefaultColor(10 / 11)).toBe(11);
    expect(computeRoleDefaultColor(0.999999)).toBe(11);
  });

  test('every valid draw stays inside the range', () => {
    for (let draw = 0; draw < 1; draw += 0.05) {
      const color = computeRoleDefaultColor(draw);
      expect(color).toBeGreaterThan(ROLE_COLOR_MIN - 1);
      expect(color).toBeLessThan(ROLE_COLOR_MAX + 1);
    }
  });

  test('the range is the inclusive randint bounds', () => {
    expect(ROLE_COLOR_MIN).toBe(1);
    expect(ROLE_COLOR_MAX).toBe(11);
  });
});

describe('getRoleUserDomain (user_ids domain, :17-24)', () => {
  test('the domain is all_group_ids = the project user group', () => {
    expect(getRoleUserDomain(42n)).toEqual({
      field: 'all_group_ids',
      operator: '=',
      value: 42n,
    });
  });
});
