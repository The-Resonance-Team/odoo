import { describe, expect, test } from 'bun:test';
import type {
  HrPresenceState,
  PresenceCheckResult,
  PresenceCheckValues,
  PresenceStateValues,
} from '@odoo/addon-hr-presence';
import { computePresenceCheck, computePresenceState } from '@odoo/addon-hr-presence';
import {
  computePresenceCheck as attendanceComputePresenceCheck,
  computePresenceState as attendanceComputePresenceState,
} from '@odoo/addon-hr-attendance';

// Issue #369: addon-hr-presence re-exports the canonical presence port from
// addon-hr-attendance instead of keeping a second copy. The behavior is
// covered by packages/addon-hr-attendance/tests/presence.test.ts.

describe('presence port re-export', () => {
  test('the computes are the attendance functions', () => {
    expect(computePresenceCheck).toBe(attendanceComputePresenceCheck);
    expect(computePresenceState).toBe(attendanceComputePresenceState);
  });

  test('the check runs through the re-export', () => {
    const values: PresenceCheckValues = {
      employeeIds: [1],
      controlIp: false,
      ipList: null,
      controlEmail: false,
      emailAmount: 0,
      employeeIps: new Map(),
      sentEmails: new Map(),
    };
    const result: PresenceCheckResult = computePresenceCheck(values);
    expect(result).toEqual({ ipConnected: [], emailSent: [], remaining: [1] });
  });

  test('the state compute runs through the re-export', () => {
    const values: PresenceStateValues = {
      baseState: 'absent',
      controlEmail: false,
      controlIp: false,
      lastComputeDate: null,
      isWorkingNow: true,
      emailSent: false,
      ipConnected: false,
      manuallySetPresent: false,
      isAbsent: true,
      now: new Date('2026-02-05T12:00:00Z'),
    };
    const state: HrPresenceState = computePresenceState(values);
    expect(state).toBe('absent');
  });
});
