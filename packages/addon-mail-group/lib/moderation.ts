// Pure ports of the moderation behavior of mail.group, mail.group.message
// and mail.group.moderation, plus the reject wizard decisions.
// Source: odoo-old/addons/mail_group/models/mail_group_moderation.py
//   fields, _mail_group_email_uniq :13-22
//   create                        :24-31
//   write                         :33-37
// Source: odoo-old/addons/mail_group/models/mail_group_message.py
//   author_moderation selection :47-48
//   moderation_status selection:50-55
//   _compute_author_moderation :64-76
//   action_moderate_accept     :115-127
//   action_moderate_reject_with_comment :130-134
//   action_moderate_reject     :136-141
//   _get_pending_same_author_same_group :167-177
//   _create_moderation_rule    :179-214
//   _assert_moderable          :216-231
//   _moderate_send_reject_email:233-250
// Source: odoo-old/addons/mail_group/wizard/mail_group_message_reject.py
//   _compute_subject   :19-22
//   _compute_send_email:24-27
//   action_send_mail   :29-43
// Searches and writes stay in the caller; the functions plan them.

import { emailNormalize } from './email';

export type ModerationStatus = 'pending_moderation' | 'accepted' | 'rejected';
export type ModerationRuleStatus = 'allow' | 'ban';

/** `moderation_status` selection (mail_group_message.py:50-55). */
export const MODERATION_STATUS_SELECTION: Readonly<Record<ModerationStatus, string>> = {
  pending_moderation: 'Pending Moderation',
  accepted: 'Accepted',
  rejected: 'Rejected',
};

/** Default of `moderation_status` (mail_group_message.py:50-55). */
export const MODERATION_STATUS_DEFAULT: ModerationStatus = 'pending_moderation';

/** `mail.group.moderation.status` selection (mail_group_moderation.py:14-16). */
export const MODERATION_RULE_STATUS_SELECTION: Readonly<Record<ModerationRuleStatus, string>> = {
  allow: 'Always Allow',
  ban: 'Permanent Ban',
};

/** Default of `mail.group.moderation.status` (mail_group_moderation.py:14-16). */
export const MODERATION_RULE_DEFAULT_STATUS: ModerationRuleStatus = 'ban';

/** `author_moderation` selection (mail_group_message.py:47-48). */
export const AUTHOR_MODERATION_SELECTION: Readonly<Record<ModerationRuleStatus, string>> = {
  ban: 'Banned',
  allow: 'Whitelisted',
};

/**
 * The email normalization shared by `mail.group.moderation.create` and
 * `write` (mail_group_moderation.py:24-37). Odoo raises a UserError; the port
 * returns the English message.
 */
export function normalizeModerationEmail(
  email: string | false | null | undefined,
): { readonly email: string } | { readonly error: string } {
  const normalized = emailNormalize(email);
  if (!normalized) {
    return { error: `Invalid email address “${email ?? 'None'}”` };
  }
  return { email: normalized };
}

export interface ModerationRuleLike {
  readonly id?: number;
  readonly groupId: number;
  readonly email: string;
  readonly status: ModerationRuleStatus;
}

export interface GroupMessageLike {
  readonly id?: number;
  readonly groupId: number;
  readonly emailFromNormalized?: string | false | null;
  readonly moderationStatus?: ModerationStatus;
  readonly subject?: string | false | null;
}

/**
 * `_compute_author_moderation` (mail_group_message.py:64-76): the rule status
 * for the message's (group, normalized email), false when no rule matches.
 */
export function computeAuthorModeration(
  messages: readonly GroupMessageLike[],
  rules: readonly ModerationRuleLike[],
): (ModerationRuleStatus | false)[] {
  const emails = new Set(
    messages
      .map((message) => message.emailFromNormalized)
      .filter((email): email is string => !!email),
  );
  const statusByKey = new Map<string, ModerationRuleStatus>();
  for (const rule of rules) {
    if (!emails.has(rule.email)) continue;
    statusByKey.set(`${rule.groupId}:${rule.email}`, rule.status);
  }
  return messages.map(
    (message) => statusByKey.get(`${message.groupId}:${message.emailFromNormalized}`) ?? false,
  );
}

/**
 * `_get_pending_same_author_same_group` (mail_group_message.py:167-177):
 * pending messages of the same (group, normalized email) pairs as the source,
 * as the search would return them from the candidate rows.
 */
export function pendingSameAuthorSameGroup<T extends GroupMessageLike>(
  source: readonly T[],
  candidates: readonly T[],
): T[] {
  const pairs = new Set(
    source.map((message) => `${message.groupId}:${message.emailFromNormalized}`),
  );
  return candidates.filter(
    (message) =>
      message.moderationStatus === 'pending_moderation' &&
      pairs.has(`${message.groupId}:${message.emailFromNormalized}`),
  );
}

export interface ExistingModerationRule {
  readonly id: number;
  readonly groupId: number;
  readonly email: string;
  readonly status: ModerationRuleStatus;
}

export interface MessageEmailInput {
  readonly groupId: number;
  readonly emailFrom?: string | false | null;
}

export interface ModerationRulePlan {
  readonly status: ModerationRuleStatus;
  readonly updates: { readonly id: number; readonly status: ModerationRuleStatus }[];
  readonly creates: {
    readonly email: string;
    readonly groupId: number;
    readonly status: ModerationRuleStatus;
  }[];
}

export type ModerationRulePlanResult = ModerationRulePlan | { readonly error: string };

/**
 * `_create_moderation_rule` (mail_group_message.py:179-214): validate the
 * status and every email, update the existing rule of each (email, group)
 * pair, then create the missing pairs. Odoo compares new emails against all
 * matched rule emails, not per pair, so a rule in one group also suppresses a
 * create in another; that quirk is kept. Creates follow message order instead
 * of set order.
 */
export function planModerationRules(
  messages: readonly MessageEmailInput[],
  existingRules: readonly ExistingModerationRule[],
  status: string,
): ModerationRulePlanResult {
  if (status !== 'ban' && status !== 'allow') {
    return { error: `Wrong status (${status})` };
  }
  const normalizedEmails: string[] = [];
  for (const message of messages) {
    const email = emailNormalize(message.emailFrom);
    if (!email) {
      return { error: `The email "${message.emailFrom ?? ''}" is not valid.` };
    }
    normalizedEmails.push(email);
  }
  const pairs = new Set(
    messages.map((message, index) => `${message.groupId}:${normalizedEmails[index]}`),
  );
  const matched = existingRules.filter((rule) => pairs.has(`${rule.groupId}:${rule.email}`));
  const matchedEmails = new Set(matched.map((rule) => rule.email));
  const creates: ModerationRulePlan['creates'] = [];
  const seen = new Set<string>();
  messages.forEach((message, index) => {
    const email = normalizedEmails[index];
    const key = `${email}:${message.groupId}`;
    if (matchedEmails.has(email) || seen.has(key)) return;
    seen.add(key);
    creates.push({ email, groupId: message.groupId, status });
  });
  return {
    status,
    updates: matched.map((rule) => ({ id: rule.id, status })),
    creates,
  };
}

/**
 * `_assert_moderable` (mail_group_message.py:216-231): null when every message
 * is pending, otherwise Odoo's single or batch message.
 */
export function assertModerable(
  messages: readonly {
    readonly moderationStatus?: ModerationStatus;
    readonly subject?: string | false | null;
  }[],
): string | null {
  const nonModerable = messages.filter(
    (message) => message.moderationStatus !== 'pending_moderation',
  );
  if (nonModerable.length === 0) return null;
  if (messages.length === 1) return 'This message can not be moderated';
  const subjects = nonModerable.map((message) => message.subject || '').join(', ');
  return `Those messages can not be moderated: ${subjects}.`;
}

/** Write values of `action_moderate_accept`/`_reject` (mail_group_message.py:115-141). */
export function moderationWriteValues(
  status: 'accepted' | 'rejected',
  userId: number,
): { readonly moderation_status: 'accepted' | 'rejected'; readonly moderator_id: number } {
  return { moderation_status: status, moderator_id: userId };
}

export interface RejectEmailValues {
  readonly emailTo: string;
  readonly subject: string;
  readonly references: string | false | null;
}

/**
 * `_moderate_send_reject_email` (mail_group_message.py:233-250): one email per
 * message that has a sender. The body (comment + original body) needs the
 * mail HTML helpers and stays with the caller.
 */
export function rejectEmailRecipients(
  messages: readonly {
    readonly emailFrom?: string | false | null;
    readonly messageId?: string | false | null;
  }[],
  subject: string,
): RejectEmailValues[] {
  return messages
    .filter((message) => !!message.emailFrom)
    .map((message) => ({
      emailTo: message.emailFrom as string,
      subject,
      references: message.messageId ?? false,
    }));
}

