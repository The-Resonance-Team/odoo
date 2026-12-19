import { describe, expect, test } from 'bun:test';

import type { AuthSession } from '../index';
import { addInactivityTimeoutToSessionInfo, planSessionInactivity } from '../index';

// Odoo 20 source: odoo-old/addons/auth_timeout/models/ir_http.py:71-125.

const NOW = 1_700_000_000;

const sessionWith = (nextCheck?: number | null): AuthSession =>
  nextCheck === undefined ? {} : { 'identity-check-next': nextCheck };

describe('_set_session_inactivity (ir_http.py:71-107)', () => {
  test('sets the next check when absent', () => {
    // 20 minutes of inactivity against a 15 minutes timeout: the marker is 5
    // minutes in the past, i.e. the timeout was reached 5 minutes ago.
    expect(
      planSessionInactivity({
        session: sessionWith(),
        inactivityPeriod: 20 * 60 * 1000,
        timeout: 900,
        now: NOW,
      }),
    ).toEqual({ setNextCheck: NOW - 300, save: true });
  });

  test('replaces an existing marker only when the new one is earlier', () => {
    expect(
      planSessionInactivity({
        session: sessionWith(NOW + 100),
        inactivityPeriod: 20 * 60 * 1000,
        timeout: 900,
        now: NOW,
      }),
    ).toEqual({ setNextCheck: NOW - 300, save: true });
    expect(
      planSessionInactivity({
        session: sessionWith(NOW - 400),
        inactivityPeriod: 20 * 60 * 1000,
        timeout: 900,
        now: NOW,
      }),
    ).toEqual({ save: false });
  });

  test('a null marker counts as absent', () => {
    expect(
      planSessionInactivity({
        session: sessionWith(null),
        inactivityPeriod: 0,
        timeout: 900,
        now: NOW,
        force: true,
      }),
    ).toEqual({ setNextCheck: NOW + 900, save: true });
  });

  test('the exact timeout is already inactive', () => {
    expect(
      planSessionInactivity({
        session: sessionWith(),
        inactivityPeriod: 900_000,
        timeout: 900,
        now: NOW,
      }),
    ).toEqual({ setNextCheck: NOW, save: true });
  });

  test('force marks the session inactive regardless of the period', () => {
    expect(
      planSessionInactivity({
        session: sessionWith(),
        inactivityPeriod: 0,
        timeout: 900,
        now: NOW,
        force: true,
      }),
    ).toEqual({ setNextCheck: NOW + 900, save: true });
  });

  test('activity clears a marker in the future', () => {
    expect(
      planSessionInactivity({
        session: sessionWith(NOW + 10),
        inactivityPeriod: 0,
        timeout: 900,
        now: NOW,
      }),
    ).toEqual({ clearNextCheck: true, save: true });
  });

  test('activity keeps a marker in the past', () => {
    expect(
      planSessionInactivity({
        session: sessionWith(NOW - 10),
        inactivityPeriod: 0,
        timeout: 900,
        now: NOW,
      }),
    ).toEqual({ save: false });
  });

  test('without a timeout the session is never inactive, even forced', () => {
    // `inactive = timeout and (...)` is falsy when timeout is None, so Odoo
    // runs the active branch: a future marker is cleared.
    expect(
      planSessionInactivity({
        session: sessionWith(NOW + 10),
        inactivityPeriod: 0,
        timeout: null,
        now: NOW,
        force: true,
      }),
    ).toEqual({ clearNextCheck: true, save: true });
  });

  test('the period is converted from milliseconds', () => {
    expect(
      planSessionInactivity({
        session: sessionWith(),
        inactivityPeriod: 899_000,
        timeout: 900,
        now: NOW,
      }),
    ).toEqual({ save: false });
  });
});

describe('_session_info_common_auth_timeout (ir_http.py:109-125)', () => {
  test('adds the timeout for a non-public user without bus info', () => {
    expect(
      addInactivityTimeoutToSessionInfo({
        sessionInfo: { uid: 7 },
        isPublic: false,
        inactivityTimeout: 900,
      }),
    ).toEqual({
      sessionInfo: { uid: 7, lock_timeout_inactivity: 900 },
      needsBusSessionInfo: true,
    });
  });

  test('keeps existing bus info with a last id', () => {
    expect(
      addInactivityTimeoutToSessionInfo({
        sessionInfo: { bus_info: { last_id: 5 } },
        isPublic: false,
        inactivityTimeout: 900,
      }),
    ).toEqual({
      sessionInfo: { bus_info: { last_id: 5 }, lock_timeout_inactivity: 900 },
      needsBusSessionInfo: false,
    });
  });

  test('a zero last id still requires bus info', () => {
    expect(
      addInactivityTimeoutToSessionInfo({
        sessionInfo: { bus_info: { last_id: 0 } },
        isPublic: false,
        inactivityTimeout: 900,
      }).needsBusSessionInfo,
    ).toBe(true);
  });

  test('does nothing for public users or without a timeout', () => {
    const sessionInfo = { uid: 7 };
    expect(
      addInactivityTimeoutToSessionInfo({ sessionInfo, isPublic: true, inactivityTimeout: 900 }),
    ).toEqual({ sessionInfo, needsBusSessionInfo: false });
    expect(
      addInactivityTimeoutToSessionInfo({ sessionInfo, isPublic: false, inactivityTimeout: null }),
    ).toEqual({ sessionInfo, needsBusSessionInfo: false });
    expect(
      addInactivityTimeoutToSessionInfo({ sessionInfo, isPublic: false, inactivityTimeout: 0 }),
    ).toEqual({ sessionInfo, needsBusSessionInfo: false });
  });
});
