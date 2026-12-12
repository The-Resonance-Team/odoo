import { describe, expect, test } from 'bun:test';

import { planSmsGc } from '../index';

// Odoo 20 source: odoo-old/addons/sms/models/sms_sms.py _gc_old_sms :248-267.
// Odoo test case: odoo-old/addons/test_mail_sms/tests/test_sms_sms.py
// test_sms_send_delete_all (:55-72): a failed SMS written at now + 1 month is
// kept at now + 6 months (the deadline is now) and collected at now + 7 months
// (the deadline is now + 1 month, inclusive).

const utc = (...parts: [number, number, number, number?, number?]): Date =>
  new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], parts[3] ?? 0, parts[4] ?? 0));

describe('planSmsGc (_gc_old_sms, :248-267)', () => {
  test('only records marked for deletion are collected', () => {
    const plan = planSmsGc(
      [{ id: 1n, state: 'sent', toDelete: false, writeDate: utc(2020, 1, 1) }],
      {
        now: utc(2026, 1, 1),
      },
    );
    expect(plan.removeIds).toEqual([]);
  });

  test('a sent record is collected whatever the write date', () => {
    const plan = planSmsGc(
      [{ id: 1n, state: 'sent', toDelete: true, writeDate: utc(2026, 1, 1) }],
      {
        monthsLimit: 0,
        now: utc(2026, 1, 1),
      },
    );
    expect(plan.historyDeadline).toBeNull();
    expect(plan.removeIds).toEqual([1n]);
  });

  test('an outgoing record is never collected by the history deadline', () => {
    const plan = planSmsGc(
      [{ id: 1n, state: 'outgoing', toDelete: true, writeDate: utc(2020, 1, 1) }],
      { now: utc(2026, 1, 1) },
    );
    expect(plan.removeIds).toEqual([]);
  });

  test('a non-positive months limit keeps the unsent history', () => {
    const plan = planSmsGc(
      [{ id: 1n, state: 'error', toDelete: true, writeDate: utc(2020, 1, 1) }],
      {
        monthsLimit: 0,
        now: utc(2026, 1, 1),
      },
    );
    expect(plan.historyDeadline).toBeNull();
    expect(plan.removeIds).toEqual([]);
  });

  test('the deadline is inclusive', () => {
    const deadlineRecord = {
      id: 1n,
      state: 'error',
      toDelete: true,
      writeDate: utc(2025, 6, 1, 10),
    };
    const justAfter = { ...deadlineRecord, id: 2n, writeDate: utc(2025, 6, 1, 10, 1) };
    const plan = planSmsGc([deadlineRecord, justAfter], { now: utc(2025, 12, 1, 10) });
    expect(plan.historyDeadline).toEqual(utc(2025, 6, 1, 10));
    expect(plan.removeIds).toEqual([1n]);
  });

  test('the Odoo delete-all timeline: kept at 6 months, collected at 7', () => {
    const writeDate = utc(2026, 1, 1);
    const records = [{ id: 1n, state: 'error', toDelete: true, writeDate }];
    expect(planSmsGc(records, { now: utc(2026, 6, 1) }).removeIds).toEqual([]);
    expect(planSmsGc(records, { now: utc(2026, 7, 1) }).removeIds).toEqual([1n]);
  });

  test('month subtraction clamps the day, like relativedelta', () => {
    const plan = planSmsGc([], { monthsLimit: 1, now: utc(2025, 3, 31) });
    expect(plan.historyDeadline).toEqual(utc(2025, 2, 28));
  });

  test('a leap-year clamp keeps February 29', () => {
    const plan = planSmsGc([], { monthsLimit: 1, now: utc(2024, 3, 31) });
    expect(plan.historyDeadline).toEqual(utc(2024, 2, 29));
  });

  test('records are ordered by id and capped by the unlink limit', () => {
    const plan = planSmsGc(
      [
        { id: 3n, state: 'sent', toDelete: true, writeDate: utc(2026, 1, 1) },
        { id: 1n, state: 'sent', toDelete: true, writeDate: utc(2026, 1, 1) },
        { id: 2n, state: 'sent', toDelete: true, writeDate: utc(2026, 1, 1) },
      ],
      { now: utc(2026, 1, 1), unlinkLimit: 2 },
    );
    expect(plan.removeIds).toEqual([1n, 2n]);
  });
});
