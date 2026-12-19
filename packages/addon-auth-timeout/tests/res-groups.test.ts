import { describe, expect, test } from 'bun:test';

import type { GroupLockTimeoutValues } from '../index';
import {
  CACHE_INVALIDATE_FIELDS,
  compute2faSelection,
  computeHasTimeout,
  computeLockTimeouts,
  hasLockTimeoutValues,
  inverse2faSelection,
  onchangeHasLockTimeout,
  onchangeHasLockTimeoutInactivity,
  touchesLockTimeoutCache,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_timeout/models/res_groups.py.

const noTimeouts = (): GroupLockTimeoutValues => ({
  lockTimeout: 0,
  lockTimeoutMfa: false,
  lockTimeoutInactivity: 0,
  lockTimeoutInactivityMfa: false,
});

describe('_get_lock_timeouts (res_groups.py:191-235)', () => {
  // Transcribed from the Odoo test `test_user_lock_timeouts`
  // (tests/test_auth_timeout.py): the user has three groups, updated in turn,
  // with every other implied group left at its zero defaults.
  test('follows the Odoo test sequence', () => {
    const groups = [noTimeouts(), noTimeouts(), noTimeouts()];
    const [group1, group2, group3] = groups as [
      GroupLockTimeoutValues,
      GroupLockTimeoutValues,
      GroupLockTimeoutValues,
    ];

    // 15 mins inactivity timeout, 24 hours re-authenticate interval with MFA.
    group1.lockTimeoutInactivity = 15;
    group1.lockTimeout = 24 * 60;
    group1.lockTimeoutMfa = true;
    expect(computeLockTimeouts(groups)).toEqual({
      lock_timeout: [[86400, true]],
      lock_timeout_inactivity: [[900, false]],
    });

    // A higher inactivity timeout on another group changes nothing.
    group2.lockTimeoutInactivity = 60;
    expect(computeLockTimeouts(groups)).toEqual({
      lock_timeout: [[86400, true]],
      lock_timeout_inactivity: [[900, false]],
    });

    // Requiring MFA after one hour adds the MFA entry after the 15 mins one.
    group2.lockTimeoutInactivityMfa = true;
    expect(computeLockTimeouts(groups)).toEqual({
      lock_timeout: [[86400, true]],
      lock_timeout_inactivity: [
        [900, false],
        [3600, true],
      ],
    });

    // Making it shorter than 15 mins drops the non-MFA entry.
    group2.lockTimeoutInactivity = 6;
    expect(computeLockTimeouts(groups)).toEqual({
      lock_timeout: [[86400, true]],
      lock_timeout_inactivity: [[360, true]],
    });

    // A higher re-authenticate interval changes nothing.
    group2.lockTimeout = 48 * 60;
    group2.lockTimeoutMfa = true;
    expect(computeLockTimeouts(groups)).toEqual({
      lock_timeout: [[86400, true]],
      lock_timeout_inactivity: [[360, true]],
    });

    // 12 hours instead of 24: the shortest session timeout is now 12 hours.
    group2.lockTimeout = 12 * 60;
    expect(computeLockTimeouts(groups)).toEqual({
      lock_timeout: [[43200, true]],
      lock_timeout_inactivity: [[360, true]],
    });

    // Without MFA, both the 12 hours (no MFA) and 24 hours (MFA) entries stay.
    group2.lockTimeoutMfa = false;
    expect(computeLockTimeouts(groups)).toEqual({
      lock_timeout: [
        [43200, false],
        [86400, true],
      ],
      lock_timeout_inactivity: [[360, true]],
    });

    // 18 hours without MFA is higher than the 12 hours one: no change.
    group3.lockTimeout = 18 * 60;
    expect(computeLockTimeouts(groups)).toEqual({
      lock_timeout: [
        [43200, false],
        [86400, true],
      ],
      lock_timeout_inactivity: [[360, true]],
    });

    // With MFA, 18 hours becomes the shortest MFA entry.
    group3.lockTimeoutMfa = true;
    expect(computeLockTimeouts(groups)).toEqual({
      lock_timeout: [
        [43200, false],
        [64800, true],
      ],
      lock_timeout_inactivity: [[360, true]],
    });

    // 6 hours with MFA is shorter than everything: the others are dropped.
    group3.lockTimeout = 6 * 60;
    expect(computeLockTimeouts(groups)).toEqual({
      lock_timeout: [[21600, true]],
      lock_timeout_inactivity: [[360, true]],
    });

    // A 3 mins inactivity timeout without MFA is added before the 6 mins MFA one.
    group3.lockTimeoutInactivity = 3;
    expect(computeLockTimeouts(groups)).toEqual({
      lock_timeout: [[21600, true]],
      lock_timeout_inactivity: [
        [180, false],
        [360, true],
      ],
    });

    // With MFA, the 3 mins entry replaces both.
    group3.lockTimeoutInactivityMfa = true;
    expect(computeLockTimeouts(groups)).toEqual({
      lock_timeout: [[21600, true]],
      lock_timeout_inactivity: [[180, true]],
    });
  });

  test('a group without any timeout is ignored', () => {
    expect(computeLockTimeouts([noTimeouts()])).toEqual({
      lock_timeout: [],
      lock_timeout_inactivity: [],
    });
    expect(computeLockTimeouts([])).toEqual({
      lock_timeout: [],
      lock_timeout_inactivity: [],
    });
  });

  test('equal MFA and non-MFA timeouts keep only the MFA entry', () => {
    const mfa = { ...noTimeouts(), lockTimeout: 10, lockTimeoutMfa: true };
    const nonMfa = { ...noTimeouts(), lockTimeout: 10 };
    expect(computeLockTimeouts([mfa, nonMfa]).lock_timeout).toEqual([[600, true]]);
  });

  test('minutes are converted to seconds', () => {
    expect(computeLockTimeouts([{ ...noTimeouts(), lockTimeout: 2 }]).lock_timeout).toEqual([
      [120, false],
    ]);
  });
});

describe('field UI helpers (res_groups.py:90-170)', () => {
  test('_compute_has_lock_timeout and _compute_lock_timeout_inactivity_bool', () => {
    expect(computeHasTimeout(0)).toBe(false);
    expect(computeHasTimeout(15)).toBe(true);
  });

  test('_compute_*_2fa_selection and _inverse_*_2fa_selection', () => {
    expect(compute2faSelection(true)).toBe('with_2fa');
    expect(compute2faSelection(false)).toBe('without_2fa');
    expect(inverse2faSelection('with_2fa')).toBe(true);
    expect(inverse2faSelection('without_2fa')).toBe(false);
  });

  test('_onchange_has_lock_timeout defaults to one day with MFA', () => {
    expect(onchangeHasLockTimeout(true)).toEqual({ lockTimeout: 1440, lockTimeoutMfa: true });
    expect(onchangeHasLockTimeout(false)).toEqual({ lockTimeout: 0, lockTimeoutMfa: false });
  });

  test('_onchange_has_lock_timeout_inactivity defaults to 15 minutes without MFA', () => {
    expect(onchangeHasLockTimeoutInactivity(true)).toEqual({
      lockTimeoutInactivity: 15,
      lockTimeoutInactivityMfa: false,
    });
    expect(onchangeHasLockTimeoutInactivity(false)).toEqual({
      lockTimeoutInactivity: 0,
      lockTimeoutInactivityMfa: false,
    });
  });
});

describe('cache invalidation decisions (res_groups.py:172-189)', () => {
  test('CACHE_INVALIDATE_FIELDS lists the four timeout fields', () => {
    expect(CACHE_INVALIDATE_FIELDS).toEqual([
      'lock_timeout',
      'lock_timeout_mfa',
      'lock_timeout_inactivity',
      'lock_timeout_inactivity_mfa',
    ]);
  });

  test('create/write invalidate when a timeout field is present, even when falsy', () => {
    expect(touchesLockTimeoutCache([{ lock_timeout: 0 }])).toBe(true);
    expect(touchesLockTimeoutCache([{ name: 'x' }, { lock_timeout_inactivity_mfa: false }])).toBe(
      true,
    );
    expect(touchesLockTimeoutCache([{ name: 'x' }])).toBe(false);
    expect(touchesLockTimeoutCache([])).toBe(false);
  });

  test('unlink invalidates only when a timeout value is truthy', () => {
    expect(hasLockTimeoutValues(noTimeouts())).toBe(false);
    expect(hasLockTimeoutValues({ ...noTimeouts(), lockTimeout: 1 })).toBe(true);
    expect(hasLockTimeoutValues({ ...noTimeouts(), lockTimeoutInactivityMfa: true })).toBe(true);
  });
});
