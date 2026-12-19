import { describe, expect, test } from 'bun:test';

import type { AuthSession, LockTimeoutEntry, LockTimeouts } from '../index';
import { identityCheckClearsNextCheck, mustCheckIdentity } from '../index';

// Odoo 20 source: odoo-old/addons/auth_timeout/models/ir_http.py:11-69.

const NOW = 1_700_000_000;

const timeouts = (
  lock: LockTimeoutEntry[] = [],
  inactivity: LockTimeoutEntry[] = [],
): LockTimeouts => ({ lock_timeout: lock, lock_timeout_inactivity: inactivity });

describe('_must_check_identity (ir_http.py:11-62)', () => {
  test('no configured timeout requires nothing', () => {
    expect(mustCheckIdentity({ timeouts: timeouts(), session: {}, now: NOW })).toEqual({});
  });

  test('the super requirements win when present', () => {
    const superRequirements = { check_identity: true, mfa: true, fingerprint_check: true };
    expect(
      mustCheckIdentity({
        timeouts: timeouts([[900, false]]),
        session: { 'identity-check-next': NOW },
        now: NOW,
        superRequirements,
      }),
    ).toEqual(superRequirements);
  });

  test('an empty super result falls through', () => {
    expect(
      mustCheckIdentity({
        timeouts: timeouts([], [[900, false]]),
        session: { 'identity-check-next': NOW },
        now: NOW,
        superRequirements: {},
      }),
    ).toEqual({
      check_identity: true,
      mfa: false,
      log_reason: 'Locked after 900 seconds of inactivity (1FA).',
    });
  });

  test('the inactivity timeout reached requires a 1FA identity check', () => {
    expect(
      mustCheckIdentity({
        timeouts: timeouts([], [[900, false]]),
        session: { 'identity-check-next': NOW },
        now: NOW,
      }),
    ).toEqual({
      check_identity: true,
      mfa: false,
      log_reason: 'Locked after 900 seconds of inactivity (1FA).',
    });
  });

  test('an inactivity period below the timeout requires nothing', () => {
    // A marker in the future means the shortest timeout is not reached yet.
    expect(
      mustCheckIdentity({
        timeouts: timeouts([], [[900, false]]),
        session: { 'identity-check-next': NOW + 100 },
        now: NOW,
      }),
    ).toEqual({});
  });

  test('an MFA inactivity timeout reports 2FA and the first factor method', () => {
    expect(
      mustCheckIdentity({
        timeouts: timeouts([], [[1800, true]]),
        session: { 'identity-check-next': NOW - 2000, 'identity-check-1fa': [NOW, 'password'] },
        now: NOW,
      }),
    ).toEqual({
      check_identity: true,
      mfa: true,
      first_fa_method: 'password',
      log_reason: 'Locked after 1800 seconds of inactivity (2FA).',
    });
  });

  test('a first factor older than the threshold is not reported', () => {
    expect(
      mustCheckIdentity({
        timeouts: timeouts([], [[1800, true]]),
        session: {
          'identity-check-next': NOW - 2000,
          'identity-check-1fa': [NOW - 2000, 'password'],
        },
        now: NOW,
      }),
    ).toEqual({
      check_identity: true,
      mfa: true,
      log_reason: 'Locked after 1800 seconds of inactivity (2FA).',
    });
  });

  test('the session timeout reached logs the user out', () => {
    expect(
      mustCheckIdentity({
        timeouts: timeouts([[86400, true]]),
        session: { create_time: NOW - 25 * 60 * 60 },
        now: NOW,
      }),
    ).toEqual({
      logout: true,
      mfa: true,
      log_reason: 'Logged out after 86400 seconds of inactivity.',
    });
  });

  test('a missing create_time falls back to 0, i.e. already expired', () => {
    expect(
      mustCheckIdentity({ timeouts: timeouts([[86400, false]]), session: {}, now: NOW }),
    ).toEqual({
      logout: true,
      mfa: false,
      log_reason: 'Logged out after 86400 seconds of inactivity.',
    });
  });

  test('the longest exceeded timeout is reported first', () => {
    expect(
      mustCheckIdentity({
        timeouts: timeouts(
          [],
          [
            [900, false],
            [1800, true],
          ],
        ),
        session: { 'identity-check-next': NOW - 2000 },
        now: NOW,
      }),
    ).toEqual({
      check_identity: true,
      mfa: true,
      log_reason: 'Locked after 1800 seconds of inactivity (1FA).',
    });
  });

  test('a longer timeout is shifted by the shortest one', () => {
    // `identity-check-next` is set by the shortest timeout only: with 10 mins of
    // inactivity the 15 mins entry is reached but the 30 mins one is not.
    const session: AuthSession = { 'identity-check-next': NOW - 600 };
    const configuration = timeouts(
      [],
      [
        [900, false],
        [1800, true],
      ],
    );
    expect(mustCheckIdentity({ timeouts: configuration, session, now: NOW })).toEqual({
      check_identity: true,
      mfa: false,
      log_reason: 'Locked after 900 seconds of inactivity (1FA).',
    });
  });

  test('an exceeded inactivity timeout overwrites an exceeded session timeout', () => {
    // The outer loop does not stop after the logout decision (ir_http.py:30-61).
    expect(
      mustCheckIdentity({
        timeouts: timeouts([[86400, false]], [[900, false]]),
        session: { create_time: NOW - 100_000, 'identity-check-next': NOW },
        now: NOW,
      }),
    ).toEqual({
      check_identity: true,
      mfa: false,
      log_reason: 'Locked after 900 seconds of inactivity (1FA).',
    });
  });
});

describe('_check_identity (ir_http.py:64-69)', () => {
  test('a null result clears the pending inactivity marker', () => {
    expect(identityCheckClearsNextCheck(null)).toBe(true);
    expect(identityCheckClearsNextCheck({ mfa: true })).toBe(false);
  });
});
