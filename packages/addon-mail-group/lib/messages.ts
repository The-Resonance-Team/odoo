// Pure ports of mail.group.message construction and of the message counters
// and moderation branch of the incoming-mail flow.
// Source: odoo-old/addons/mail_group/models/mail_group_message.py
//   _compute_email_from_normalized :59-62
//   _constrains_mail_message_id    :78-87
//   create                         :89-103
//   copy_data                      :105-113
// Source: odoo-old/addons/mail_group/models/mail_group.py
//   message counters :54-56, 88-137
//   message_post     :280-369 (the moderation decision)
// Searches, creates and copies stay in the caller.

import { emailNormalize } from './email';
import type { ModerationStatus } from './moderation';

/** The computed message counters of mail.group (mail_group.py:54-56). */
export const MAIL_GROUP_MESSAGE_COUNT_FIELDS = [
  'mail_group_message_count',
  'mail_group_message_moderation_count',
  'mail_group_message_last_month_count',
] as const;

/** `_compute_email_from_normalized` (mail_group_message.py:59-62). */
export function computeEmailFromNormalized(
  emailFrom: string | false | null | undefined,
): string | false {
  return emailNormalize(emailFrom);
}

/**
 * `_constrains_mail_message_id` (mail_group_message.py:78-87): the linked
 * mail.message must belong to mail.group and to the same group record.
 */
export function checkGroupMessageLink(input: {
  readonly model?: string | false | null;
  readonly resId?: number | false | null;
  readonly groupId: number;
}): string | null {
  if (input.model !== 'mail.group') {
    return `Group message can only be linked to mail group. Current model is ${input.model}.`;
  }
  if (input.resId !== input.groupId) {
    return 'The record of the message should be the group.';
  }
  return null;
}

export interface MailMessageCreatePlan {
  readonly createsMessage: boolean;
  readonly messageValues: Record<string, unknown>;
  readonly remainingValues: Record<string, unknown>;
}

/**
 * The `create` branch of mail.group.message (mail_group_message.py:89-103):
 * without a mail_message_id, the values shared by mail.message and the valid
 * thread create fields are moved to the message values, plus model and
 * res_id; the caller creates the message and stores its id.
 */
export function planMailMessageCreate(input: {
  readonly values: Readonly<Record<string, unknown>>;
  readonly groupId: number;
  readonly mailMessageFields: Iterable<string>;
  readonly threadValidFields: Iterable<string>;
}): MailMessageCreatePlan {
  if (input.values.mail_message_id) {
    return {
      createsMessage: false,
      messageValues: {},
      remainingValues: { ...input.values },
    };
  }
  const mailMessageFields = new Set(input.mailMessageFields);
  const threadValidFields = new Set(input.threadValidFields);
  const remainingValues: Record<string, unknown> = { ...input.values };
  const messageValues: Record<string, unknown> = {};
  for (const field of mailMessageFields) {
    if (field in remainingValues && threadValidFields.has(field)) {
      messageValues[field] = remainingValues[field];
      delete remainingValues[field];
    }
  }
  return {
    createsMessage: true,
    messageValues: { ...messageValues, model: 'mail.group', res_id: input.groupId },
    remainingValues,
  };
}

export type ModerationDecisionAction =
  | 'notifyMembers'
  | 'accept'
  | 'reject'
  | 'notifyAuthor'
  | 'none';

export interface ModerationDecision {
  readonly moderationStatus: ModerationStatus;
  readonly action: ModerationDecisionAction;
}

/**
 * The moderation branch of `message_post` (mail_group.py:330-369): the
 * initial status, then what the caller does with the message. An unmoderated
 * group notifies its members at once; a moderated one accepts, rejects or
 * notifies according to the author's rule.
 */
export function moderationDecision(input: {
  readonly moderation: boolean;
  readonly ruleStatus?: 'allow' | 'ban' | false | null;
  readonly moderationNotify?: boolean;
}): ModerationDecision {
  if (!input.moderation) {
    return { moderationStatus: 'accepted', action: 'notifyMembers' };
  }
  if (input.ruleStatus === 'allow') {
    return { moderationStatus: 'pending_moderation', action: 'accept' };
  }
  if (input.ruleStatus === 'ban') {
    return { moderationStatus: 'pending_moderation', action: 'reject' };
  }
  if (input.moderationNotify) {
    return { moderationStatus: 'pending_moderation', action: 'notifyAuthor' };
  }
  return { moderationStatus: 'pending_moderation', action: 'none' };
}

export interface MessageCountRow {
  readonly groupId: number;
  readonly moderationStatus?: ModerationStatus;
  readonly createDate?: string | Date | null;
}

export interface GroupMessageCounts {
  readonly groupId: number;
  readonly messageCount: number;
  readonly moderationCount: number;
  readonly lastMonthCount: number;
}

function timeOf(value: string | Date): number {
  return value instanceof Date ? value.getTime() : Date.parse(value);
}

/**
 * The three `_compute_mail_group_message_*_count` methods (mail_group.py:88-137)
 * after their read_group: all messages, pending ones, and accepted ones since
 * the month date. Groups without rows are absent, like the `.get(group, 0)`
 * default in Odoo. Date comparison uses the parsed instant, not the database
 * timezone.
 */
export function groupMessageCounts(
  rows: readonly MessageCountRow[],
  monthStart: string | Date,
): GroupMessageCounts[] {
  const start = timeOf(monthStart);
  const counts = new Map<
    number,
    { messageCount: number; moderationCount: number; lastMonthCount: number }
  >();
  for (const row of rows) {
    const entry = counts.get(row.groupId) ?? {
      messageCount: 0,
      moderationCount: 0,
      lastMonthCount: 0,
    };
    entry.messageCount += 1;
    if (row.moderationStatus === 'pending_moderation') entry.moderationCount += 1;
    if (row.moderationStatus === 'accepted' && row.createDate && timeOf(row.createDate) >= start) {
      entry.lastMonthCount += 1;
    }
    counts.set(row.groupId, entry);
  }
  return [...counts].map(([groupId, entry]) => ({ groupId, ...entry }));
}
