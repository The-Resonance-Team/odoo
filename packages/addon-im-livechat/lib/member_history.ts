// Pure ports of im_livechat.channel.member.history decisions.
// Source: odoo-old/addons/im_livechat/models/im_livechat_channel_member_history.py
// (pinned 67611077d3ee). ORM/storage, searches and DML stay in the caller.

export const LIVECHAT_MEMBER_TYPES = ['agent', 'visitor', 'bot'] as const;
export type LivechatMemberType = (typeof LIVECHAT_MEMBER_TYPES)[number];

export const MEMBER_HELP_STATUS = ['requested', 'provided'] as const;
export type MemberHelpStatus = (typeof MEMBER_HELP_STATUS)[number] | null;

/**
 * _compute_help_status: only agent histories carry a help status.
 * The requesting/providing history are the channel-level references.
 */
export function computeHelpStatus(input: {
  readonly livechatMemberType: LivechatMemberType;
  readonly historyId: number;
  readonly requestingHelpHistoryId?: number | null;
  readonly providingHelpHistoryId?: number | null;
}): MemberHelpStatus {
  if (input.livechatMemberType !== 'agent') {
    return null;
  }
  if (
    input.requestingHelpHistoryId != null &&
    input.historyId === input.requestingHelpHistoryId
  ) {
    return 'requested';
  }
  if (
    input.providingHelpHistoryId != null &&
    input.historyId === input.providingHelpHistoryId
  ) {
    return 'provided';
  }
  return null;
}

/**
 * _compute_session_duration_hour: duration in hours, clamped to 0.
 * The end is the channel end date, else the last message date for ongoing
 * chats, else "now" (all supplied by caller).
 */
export function computeMemberSessionDurationHours(input: {
  readonly createDateMs: number;
  readonly channelEndDateMs?: number | null;
  readonly lastMessageDateMs?: number | null;
  readonly nowMs: number;
}): number {
  const end = input.channelEndDateMs ?? input.lastMessageDateMs ?? input.nowMs;
  return Math.max((end - input.createDateMs) / 3_600_000, 0);
}

/**
 * _compute_has_call: 1 when the history has any call, else 0 (Odoo stores a
 * Float used as a count/percentage flag).
 */
export function computeHasCall(callHistoryCount: number): number {
  return callHistoryCount > 0 ? 1 : 0;
}

/** Sum of call durations in hours for a member history. */
export function computeCallDurationHour(durationsHours: readonly number[]): number {
  let total = 0;
  for (const d of durationsHours) {
    total += d;
  }
  return total;
}
