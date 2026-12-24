import { describe, expect, test } from 'bun:test';

import {
  clickTraceActions,
  computeDefaultSubtype,
  computeMailMailIdInt,
  computeMessageNewTraceDefaults,
  computeTraceDisplayName,
  computeTraceStatusFromMailOutcome,
  contactSideEffectsForTraceUpdate,
  extractMessageIds,
  isRetryableTrace,
  isValidTraceResId,
  MESSAGE_POST_MAILING_OFF_CONTEXT,
  planOpenedUpdate,
  prepareClickValues,
  planStatisticsAction,
  retryFailedTraceDomain,
  shouldAutoBlacklist,
} from '../index';

describe('mailing.trace decisions', () => {
  test('_compute_display_name (mailing_trace.py:127-130)', () => {
    expect(computeTraceDisplayName({ traceType: 'mail', subject: 'S', id: 3 })).toBe('mail: S (3)');
  });

  test('set_opened skips open and reply (mailing_trace.py:164-180)', () => {
    expect(planOpenedUpdate('sent')).toEqual({ shouldUpdate: true, newStatus: 'open' });
    expect(planOpenedUpdate('open').shouldUpdate).toBe(false);
    expect(planOpenedUpdate('reply').shouldUpdate).toBe(false);
  });

  test('contact side effects only for mailing.contact traces (mailing_trace.py:179-215)', () => {
    expect(contactSideEffectsForTraceUpdate({ model: 'mailing.contact', action: 'click' })).toEqual(
      {
        lastOpenedDatetime: true,
        lastClickedDatetime: true,
        lastRepliedDatetime: false,
      },
    );
    expect(contactSideEffectsForTraceUpdate({ model: 'res.partner', action: 'reply' })).toEqual({
      lastOpenedDatetime: false,
      lastClickedDatetime: false,
      lastRepliedDatetime: false,
    });
  });

  test('retry only failed traces (mailing_trace.py:138-142)', () => {
    expect(['error', 'cancel', 'bounce'].every(isRetryableTrace)).toBe(true);
    expect(['sent', 'open', 'outgoing'].some(isRetryableTrace)).toBe(false);
    expect(retryFailedTraceDomain([1, 2])).toEqual(['mailing_trace_ids', 'in', [1, 2]]);
  });

  test('mail outcome becomes failed or sent (mail_mail.py:113-118)', () => {
    expect(computeTraceStatusFromMailOutcome('mail_smtp')).toBe('failed');
    expect(computeTraceStatusFromMailOutcome(false)).toBe('sent');
    expect(computeTraceStatusFromMailOutcome(null)).toBe('sent');
  });

  test('create copies the technical mail id (mailing_trace.py:132-136)', () => {
    expect(computeMailMailIdInt({ mail_mail_id: 4 })).toBe(4);
    expect(computeMailMailIdInt({})).toBe(false);
  });

  test('res_id must be set and non-zero (mailing_trace.py:120-123)', () => {
    expect(isValidTraceResId(3)).toBe(true);
    expect(isValidTraceResId(0)).toBe(false);
    expect(isValidTraceResId(false)).toBe(false);
    expect(isValidTraceResId(null)).toBe(false);
  });
});

describe('_action_view_mailing_statistics_filtered (mailing_trace.py:247-306)', () => {
  test('reply adds its filter unless the context already has it', () => {
    const plan = planStatisticsAction({ viewFilter: 'reply', context: {} });
    expect(plan?.domainExtra).toEqual(['trace_status', '=', 'reply']);
    expect(plan?.context.search_default_group_reply_date).toBe(true);
    expect(
      planStatisticsAction({ viewFilter: 'reply', context: { search_default_filter_replied: 1 } })
        ?.domainExtra,
    ).toBeNull();
  });

  test('bounce, open, delivered and sent filters', () => {
    expect(planStatisticsAction({ viewFilter: 'bounce', context: {} })?.domainExtra).toEqual([
      'trace_status',
      '=',
      'bounce',
    ]);
    expect(planStatisticsAction({ viewFilter: 'open', context: {} })?.domainExtra).toEqual([
      'trace_status',
      'in',
      ['open', 'reply'],
    ]);
    expect(planStatisticsAction({ viewFilter: 'delivered', context: {} })?.domainExtra).toEqual([
      'trace_status',
      'in',
      ['sent', 'open', 'reply'],
    ]);
    expect(planStatisticsAction({ viewFilter: 'sent', context: {} })?.domainExtra).toEqual([
      'sent_datetime',
      '!=',
      false,
    ]);
    expect(
      planStatisticsAction({
        viewFilter: 'delivered',
        context: { search_default_filter_delivered: 1 },
      })?.domainExtra,
    ).toBeNull();
  });

  test('the base context always disables create and stacks the graph', () => {
    expect(
      planStatisticsAction({ viewFilter: 'sent', context: { keep: 1 } })?.context,
    ).toMatchObject({
      keep: 1,
      create: false,
      graph_mode: 'bar',
      stacked: true,
    });
  });

  test('an unknown KPI has no action', () => {
    expect(planStatisticsAction({ viewFilter: 'unknown', context: {} })).toBeNull();
  });
});

describe('mail.thread bounce rules (mail_thread.py)', () => {
  test('message ids are extracted from References', () => {
    expect(extractMessageIds('abc <m1@x> def <m2@y>')).toEqual(['<m1@x>', '<m2@y>']);
    expect(extractMessageIds('')).toEqual([]);
  });

  test('auto blacklist after five bounces over at least a week', () => {
    const now = new Date(Date.UTC(2026, 0, 31));
    const days = (day: number): Date => new Date(Date.UTC(2026, 0, day));
    expect(
      shouldAutoBlacklist({
        bounceDates: [days(1), days(8), days(10), days(12), days(14)],
        partnerBounceCounts: [5],
        hasPartner: true,
        now,
      }),
    ).toBe(true);
    expect(
      shouldAutoBlacklist({
        bounceDates: [days(1), days(2), days(3), days(4), days(5)],
        partnerBounceCounts: [5],
        hasPartner: true,
        now,
      }),
    ).toBe(false);
    expect(
      shouldAutoBlacklist({
        bounceDates: [days(1), days(8), days(10), days(12)],
        partnerBounceCounts: [5],
        hasPartner: true,
        now,
      }),
    ).toBe(false);
    expect(
      shouldAutoBlacklist({
        bounceDates: [days(1), days(8), days(10), days(12), days(14)],
        partnerBounceCounts: [4],
        hasPartner: true,
        now,
      }),
    ).toBe(false);
    expect(
      shouldAutoBlacklist({
        bounceDates: [days(1), days(8), days(10), days(12), days(14)],
        partnerBounceCounts: [],
        hasPartner: false,
        now,
      }),
    ).toBe(true);
    expect(
      shouldAutoBlacklist({
        bounceDates: [new Date(Date.UTC(2025, 0, 1)), days(14)],
        partnerBounceCounts: [5],
        hasPartner: true,
        now,
      }),
    ).toBe(false);
  });

  test('message_new UTM defaults from the matching trace (mail_thread.py:92-104)', () => {
    expect(
      computeMessageNewTraceDefaults({
        campaignId: 1,
        mailingMediumId: 2,
        mailingSourceId: 3,
        mailingName: 'mailing.mailing',
        mailingId: 4,
      }),
    ).toEqual({
      campaign_id: 1,
      medium_id: 2,
      source_id: 3,
      utm_reference: 'mailing.mailing,4',
    });
    expect(computeMessageNewTraceDefaults(null)).toBeNull();
  });

  test('a trace fills the click UTM values and a missing one is voided (link_tracker.py:23-37)', () => {
    expect(
      prepareClickValues({
        clickValues: { mailing_trace_id: 3 },
        trace: { campaignId: 1, massMailingId: 2 },
      }),
    ).toEqual({ mailing_trace_id: 3, campaign_id: 1, mass_mailing_id: 2 });
    expect(
      prepareClickValues({
        clickValues: { mailing_trace_id: 3, campaign_id: 9 },
        trace: { campaignId: 1, massMailingId: 2 },
      }),
    ).toEqual({ mailing_trace_id: 3, campaign_id: 9, mass_mailing_id: 2 });
    expect(prepareClickValues({ clickValues: { mailing_trace_id: 3 }, trace: null })).toEqual({
      mailing_trace_id: false,
    });
    expect(prepareClickValues({ clickValues: {}, trace: null })).toEqual({});
  });

  test('a click opens and clicks the trace (link_tracker.py:39-46)', () => {
    expect(clickTraceActions({ hasClick: true, mailingTraceId: 3 })).toEqual(['opened', 'clicked']);
    expect(clickTraceActions({ hasClick: true, mailingTraceId: false })).toEqual([]);
    expect(clickTraceActions({ hasClick: false, mailingTraceId: 3 })).toEqual([]);
  });

  test('an opt-out reason makes the blacklist log a comment (mail_blacklist.py:18-23)', () => {
    expect(
      computeDefaultSubtype({ trackInitValues: { opt_out_reason_id: 2 }, optOutReasonId: 2 }),
    ).toBe('mail.mt_comment');
    expect(computeDefaultSubtype({ trackInitValues: {}, optOutReasonId: 2 })).toBeNull();
    expect(
      computeDefaultSubtype({ trackInitValues: { opt_out_reason_id: 2 }, optOutReasonId: false }),
    ).toBeNull();
  });

  test('message_post keeps mailings off (mail_thread.py:28-46)', () => {
    expect(MESSAGE_POST_MAILING_OFF_CONTEXT).toEqual({
      default_mass_mailing_create: false,
      default_mass_mailing_id: false,
    });
  });
});
