// Pure ports of mailing.trace state decisions and related mail.thread rules.
// Source: odoo-old/addons/mass_mailing/models/mailing_trace.py
//   _compute_display_name :127-130
//   create                :132-136
//   action_retry_failed   :138-142
//   set_sent              :154-162
//   set_opened            :164-180
//   set_clicked           :182-197
//   set_replied           :199-215
//   _action_view_mailing_statistics_filtered :247-306
// Source: odoo-old/addons/mass_mailing/models/mail_thread.py
//   _message_route_process :17-26, _routing_handle_bounce :48-90,
//   message_new UTM defaults :92-104
// Source: odoo-old/addons/mass_mailing/models/mail_mail.py
//   _postprocess_sent_message :113-118
// Writes and searches stay with the caller.

import { BLACKLIST_MAX_BOUNCED_LIMIT } from './fields';

/** `_compute_display_name` (mailing_trace.py:127-130). */
export function computeTraceDisplayName(input: {
  traceType: string;
  subject: string;
  id: number;
}): string {
  return `${input.traceType}: ${input.subject} (${input.id})`;
}

/**
 * `set_opened` skip rule (mailing_trace.py:170-178): already opened or
 * replied traces keep their status; others become opened.
 */
export function planOpenedUpdate(traceStatus: string): {
  shouldUpdate: boolean;
  newStatus: 'open';
} {
  return { shouldUpdate: !['open', 'reply'].includes(traceStatus), newStatus: 'open' };
}

/** The contact side effects of set_opened/set_clicked/set_replied (mailing_trace.py:179-215). */
export function contactSideEffectsForTraceUpdate(input: {
  model: string;
  action: 'open' | 'click' | 'reply';
}): { lastOpenedDatetime: boolean; lastClickedDatetime: boolean; lastRepliedDatetime: boolean } {
  const isContact = input.model === 'mailing.contact';
  return {
    lastOpenedDatetime: isContact,
    lastClickedDatetime: isContact && input.action === 'click',
    lastRepliedDatetime: isContact && input.action === 'reply',
  };
}

/** `action_retry_failed` trace filter (mailing_trace.py:138-142). */
export function isRetryableTrace(traceStatus: string): boolean {
  return ['error', 'cancel', 'bounce'].includes(traceStatus);
}

/** `_postprocess_sent_message` (mail_mail.py:113-118): propagate the mail outcome. */
export function computeTraceStatusFromMailOutcome(
  failureType: string | false | null,
): 'failed' | 'sent' {
  return failureType ? 'failed' : 'sent';
}

/** `mailing.trace.create` technical mail id (mailing_trace.py:132-136). */
export function computeMailMailIdInt(values: { mail_mail_id?: number | false }): number | false {
  return values.mail_mail_id ?? false;
}

/** The res_id CHECK constraint (mailing_trace.py:120-123): not null and not 0. */
export function isValidTraceResId(resId: number | false | null | undefined): boolean {
  // Python's False == 0, so a falsy id fails the CHECK as well.
  return Boolean(resId);
}

/** The retry domain built by `action_retry_failed` (mailing_trace.py:142). */
export function retryFailedTraceDomain(traceIds: readonly number[]): [string, string, number[]] {
  return ['mailing_trace_ids', 'in', [...traceIds]];
}

export interface StatisticsActionPlan {
  readonly actionName: string;
  /** Extra leaf appended to the base domain, or null. */
  readonly domainExtra: [string, string, unknown] | null;
  readonly context: Record<string, unknown>;
  readonly helperHeader: string | null;
  readonly helperMessage: string | null;
}

/**
 * `_action_view_mailing_statistics_filtered` (mailing_trace.py:247-306): the
 * KPI filter is added only when the matching `search_default_filter_*` is
 * not already in the context, because the view filter then applies it.
 */
export function planStatisticsAction(input: {
  viewFilter: string;
  context: Readonly<Record<string, unknown>>;
}): StatisticsActionPlan | null {
  const context: Record<string, unknown> = {
    ...input.context,
    create: false,
    graph_mode: 'bar',
    stacked: true,
  };
  const has = (key: string): boolean => Boolean(input.context[key]);
  switch (input.viewFilter) {
    case 'reply':
      if (!has('search_default_filter_replied')) {
        context.search_default_group_reply_date = true;
        return {
          actionName: 'Mailing Statistics',
          domainExtra: ['trace_status', '=', 'reply'],
          context,
          helperHeader: 'No Recipient replied to your mailing yet!',
          helperMessage:
            'To track how many replies this mailing gets, make sure its reply-to address belongs to this database.',
        };
      }
      return {
        actionName: 'Mailing Statistics',
        domainExtra: null,
        context: { ...context, search_default_group_reply_date: true },
        helperHeader: 'No Recipient replied to your mailing yet!',
        helperMessage:
          'To track how many replies this mailing gets, make sure its reply-to address belongs to this database.',
      };
    case 'bounce':
      return {
        actionName: 'Mailing Statistics',
        domainExtra: has('search_default_filter_bounced') ? null : ['trace_status', '=', 'bounce'],
        context,
        helperHeader: 'No Recipient address bounced yet!',
        helperMessage:
          'Bounce happens when a mailing cannot be delivered (fake address, server issues, ...). Check each record to see what went wrong.',
      };
    case 'open': {
      const plan = {
        actionName: 'Mailing Statistics',
        domainExtra: has('search_default_filter_opened')
          ? null
          : (['trace_status', 'in', ['open', 'reply']] as [string, string, unknown]),
        context: { ...context, search_default_group_open_date: true },
        helperHeader: 'No Recipient opened your mailing yet!',
        helperMessage:
          'Come back once your mailing has been sent to track who opened your mailing.',
      };
      return plan;
    }
    case 'delivered':
      return {
        actionName: 'Mailing Statistics',
        domainExtra: has('search_default_filter_delivered')
          ? null
          : ['trace_status', 'in', ['sent', 'open', 'reply']],
        context,
        helperHeader: 'No Recipient received your mailing yet!',
        helperMessage:
          'Wait until your mailing has been sent to check how many recipients you managed to reach.',
      };
    case 'sent':
      return {
        actionName: 'Mailing Statistics',
        domainExtra: has('search_default_filter_sent') ? null : ['sent_datetime', '!=', false],
        context,
        helperHeader: null,
        helperMessage: null,
      };
    default:
      return null;
  }
}

/**
 * `link.tracker.click._prepare_click_values_from_route` (link_tracker.py:23-37):
 * a trace id that no longer exists is voided; otherwise the trace fills the
 * campaign and mailing when the route did not.
 */
export function prepareClickValues(input: {
  clickValues: Readonly<Record<string, unknown>>;
  trace: { campaignId: number | false; massMailingId: number | false } | null;
}): Record<string, unknown> {
  const values: Record<string, unknown> = { ...input.clickValues };
  if (values.mailing_trace_id) {
    if (!input.trace) {
      values.mailing_trace_id = false;
    } else {
      if (!values.campaign_id) {
        values.campaign_id = input.trace.campaignId;
      }
      if (!values.mass_mailing_id) {
        values.mass_mailing_id = input.trace.massMailingId;
      }
    }
  }
  return values;
}

/** `link.tracker.click.add_click` trace side effects (link_tracker.py:39-46). */
export function clickTraceActions(input: {
  hasClick: boolean;
  mailingTraceId: number | false | null;
}): ('opened' | 'clicked')[] {
  return input.hasClick && input.mailingTraceId ? ['opened', 'clicked'] : [];
}

/**
 * `mail.blacklist._track_log_get_default_subtype` (mail_blacklist.py:18-23):
 * an opt-out reason makes the log a comment.
 */
export function computeDefaultSubtype(input: {
  trackInitValues: Readonly<Record<string, unknown>>;
  optOutReasonId: number | false | null;
}): string | null {
  if ('opt_out_reason_id' in input.trackInitValues && input.optOutReasonId) {
    return 'mail.mt_comment';
  }
  return null;
}

/** Context that keeps message_post from being treated as mass mailing (mail_thread.py:28-46). */
export const MESSAGE_POST_MAILING_OFF_CONTEXT: Readonly<Record<string, false>> = {
  default_mass_mailing_create: false,
  default_mass_mailing_id: false,
};

/** `mail_header_msgid_re` matches (odoo/tools/mail.py:830): message ids in a References header. */
export function extractMessageIds(references: string): string[] {
  return references.match(/<[^<>]+>/g) ?? [];
}

/**
 * The auto-blacklist rule of `_routing_handle_bounce` (mail_thread.py:58-89):
 * at least 5 bounced traces in the last 13 weeks, one week between the
 * oldest and newest bounce, and either no partner or a partner with 5+ bounces.
 */
export function shouldAutoBlacklist(input: {
  /** write_date of the bounced traces for this email, newest last. */
  bounceDates: readonly Date[];
  /** message_bounce of each bounced partner. */
  partnerBounceCounts: readonly number[];
  hasPartner: boolean;
  now: Date;
}): boolean {
  const cutoff = new Date(input.now.getTime() - 13 * 7 * 24 * 3600 * 1000);
  const recent = input.bounceDates.filter((date) => date.getTime() > cutoff.getTime());
  if (recent.length < BLACKLIST_MAX_BOUNCED_LIMIT) {
    return false;
  }
  if (
    input.hasPartner &&
    !input.partnerBounceCounts.some((count) => count >= BLACKLIST_MAX_BOUNCED_LIMIT)
  ) {
    return false;
  }
  const times = recent.map((date) => date.getTime());
  const oldest = Math.min(...times);
  const newest = Math.max(...times);
  return newest > oldest + 7 * 24 * 3600 * 1000;
}

export interface MessageNewTraceDefaults {
  readonly campaign_id: number;
  readonly medium_id: number;
  readonly source_id: number;
  readonly utm_reference: string;
}

/**
 * `message_new` UTM defaults (mail_thread.py:92-104): a References header
 * that matches a trace copies its campaign, medium, source and reference.
 * The caller finds the first matching trace.
 */
export function computeMessageNewTraceDefaults(
  trace: {
    campaignId: number;
    mailingMediumId: number;
    mailingSourceId: number;
    mailingName: string;
    mailingId: number;
  } | null,
): MessageNewTraceDefaults | null {
  if (!trace) {
    return null;
  }
  return {
    campaign_id: trace.campaignId,
    medium_id: trace.mailingMediumId,
    source_id: trace.mailingSourceId,
    utm_reference: `${trace.mailingName},${trace.mailingId}`,
  };
}
