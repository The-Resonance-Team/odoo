import { describe, expect, it } from 'bun:test';

import {
  planMailingsMarkedDone,
  planSmsTraceUpdate,
  SMS_STATE_TO_TRACE_STATUS,
  TRACE_STATUSES_TO_IGNORE,
  traceStatusFromSmsState,
} from '../index';

describe('sms tracker mappings', () => {
  it('maps sms state to trace status', () => {
    expect(SMS_STATE_TO_TRACE_STATUS).toEqual({
      error: 'error',
      process: 'process',
      outgoing: 'outgoing',
      canceled: 'cancel',
      pending: 'pending',
      sent: 'sent',
    });
    expect(traceStatusFromSmsState('canceled')).toBe('cancel');
  });

  it('exposes ignore sets from Odoo source', () => {
    expect(TRACE_STATUSES_TO_IGNORE.cancel).toContain('sent');
    expect(TRACE_STATUSES_TO_IGNORE.sent).toEqual(['sent']);
  });
});

describe('planSmsTraceUpdate', () => {
  it('filters ignored statuses and plans sent_datetime updates', () => {
    const plan = planSmsTraceUpdate(
      [
        { id: 1n, traceStatus: 'outgoing', sentDatetime: null },
        { id: 2n, traceStatus: 'sent', sentDatetime: '2026-01-01 00:00:00' },
        { id: 3n, traceStatus: 'pending', sentDatetime: null },
      ],
      'sent',
      false,
      false,
    );
    expect(plan?.toUpdateIds).toEqual([1n, 3n]);
    expect(plan?.sentDatetimeIds).toEqual([1n, 3n]);
    expect(plan?.action).toBe('write');
  });

  it('uses set_bounced/set_failed actions', () => {
    expect(
      planSmsTraceUpdate(
        [{ id: 1n, traceStatus: 'pending', sentDatetime: null }],
        'bounce',
        'sms_bounce',
        'bad',
      )?.action,
    ).toBe('set_bounced');
    expect(
      planSmsTraceUpdate(
        [{ id: 1n, traceStatus: 'pending', sentDatetime: null }],
        'error',
        'sms_credit',
        'no credit',
      )?.action,
    ).toBe('set_failed');
  });

  it('returns null when no trace can be updated', () => {
    expect(
      planSmsTraceUpdate([{ id: 1n, traceStatus: 'sent', sentDatetime: 'x' }], 'sent'),
    ).toBeNull();
    expect(planSmsTraceUpdate([], 'sent')).toBeNull();
  });
});

describe('planMailingsMarkedDone', () => {
  it('marks mailings done only when no process trace and not done', () => {
    const plan = planMailingsMarkedDone([
      { id: 1n, state: 'sending', sentDate: null, hasProcessTrace: false },
      { id: 2n, state: 'sending', sentDate: '2026-01-01', hasProcessTrace: false },
      { id: 3n, state: 'sending', sentDate: null, hasProcessTrace: true },
      { id: 4n, state: 'done', sentDate: null, hasProcessTrace: false },
    ]);
    expect(plan).toEqual([
      { id: 1n, values: { state: 'done', kpiMailRequired: true } },
      { id: 2n, values: { state: 'done', kpiMailRequired: false } },
    ]);
  });
});
