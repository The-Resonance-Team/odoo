// Pure port of the auth_timeout auth_totp.device extension.
// Source: odoo-old/addons/auth_timeout/models/auth_totp_device.py (pinned
// 67611077d3ee).

import type { LockTimeouts } from './res-groups';

/**
 * `_get_trusted_device_age` (auth_totp_device.py:7-14): a trusted device never
 * outlives the shortest MFA session timeout, so the age is capped by every
 * `lock_timeout` entry that requires MFA. The super age (configured in days) is
 * the caller's input.
 */
export function trustedDeviceAge(age: number, timeouts: LockTimeouts): number {
  const mfaThresholds = timeouts.lock_timeout
    .filter(([, mfa]) => mfa)
    .map(([threshold]) => threshold);
  if (mfaThresholds.length) {
    return Math.min(age, ...mfaThresholds);
  }
  return age;
}
