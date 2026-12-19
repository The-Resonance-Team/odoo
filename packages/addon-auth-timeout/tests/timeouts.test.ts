import { describe, expect, test } from 'bun:test';

import type { LockTimeouts } from '../index';
import { getLockTimeoutInactivity, trustedDeviceAge } from '../index';

// Odoo 20 source: odoo-old/addons/auth_timeout/models/auth_totp_device.py:7-14
// and odoo-old/addons/auth_timeout/models/res_users.py:21-34.

const timeouts = (
  lock: [number, boolean][] = [],
  inactivity: [number, boolean][] = [],
): LockTimeouts => ({ lock_timeout: lock, lock_timeout_inactivity: inactivity });

describe('_get_trusted_device_age (auth_totp_device.py:7-14)', () => {
  const TRUSTED_DEVICE_AGE = 30 * 86400;

  test('caps the age with the shortest MFA session timeout', () => {
    expect(trustedDeviceAge(TRUSTED_DEVICE_AGE, timeouts([[86400, true]]))).toBe(86400);
    expect(
      trustedDeviceAge(
        TRUSTED_DEVICE_AGE,
        timeouts([
          [43200, false],
          [172800, true],
          [86400, true],
        ]),
      ),
    ).toBe(86400);
  });

  test('keeps the age without an MFA session timeout', () => {
    expect(trustedDeviceAge(TRUSTED_DEVICE_AGE, timeouts())).toBe(TRUSTED_DEVICE_AGE);
    expect(trustedDeviceAge(TRUSTED_DEVICE_AGE, timeouts([[3600, false]]))).toBe(
      TRUSTED_DEVICE_AGE,
    );
  });

  test('never increases a shorter age', () => {
    expect(trustedDeviceAge(600, timeouts([[86400, true]]))).toBe(600);
  });
});

describe('_get_lock_timeout_inactivity (res_users.py:21-34)', () => {
  test('returns the shortest inactivity timeout', () => {
    expect(
      getLockTimeoutInactivity(
        timeouts(
          [],
          [
            [180, false],
            [360, true],
          ],
        ),
      ),
    ).toBe(180);
  });

  test('returns null when no inactivity timeout is configured', () => {
    expect(getLockTimeoutInactivity(timeouts())).toBeNull();
    expect(getLockTimeoutInactivity(timeouts([[900, true]]))).toBeNull();
  });
});
