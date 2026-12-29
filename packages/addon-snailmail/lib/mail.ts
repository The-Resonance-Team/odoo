// Pure ports of snailmail's extensions of the mail models.
// Source: odoo-old/addons/snailmail/models (pinned 67611077d3ee):
// - mail_notification.py:6-18
// - mail_message.py:5-30
// - mail_thread.py:8-25
// The ORM computes, searches, writes and bus notifications stay in the caller.

import type { Domain } from './domain';

/** notification_type selection_add (mail_notification.py:9). */
export const SNAILMAIL_NOTIFICATION_TYPE = {
  value: 'snail',
  label: 'Snailmail',
  onDelete: 'cascade',
} as const;

/**
 * message_type selection_add (mail_message.py:12-15). Its ondelete lambda
 * rewrites the messages to ' comment', with the source's leading space.
 */
export const SNAILMAIL_MESSAGE_TYPE = {
  value: 'snailmail',
  label: 'Snailmail',
  onDeleteFallback: ' comment',
} as const;

/** failure_type selection_add (mail_notification.py:11-18), in source order. */
export const SNAILMAIL_FAILURE_TYPES = [
  ['sn_credit', 'Snailmail Credit Error'],
  ['sn_trial', 'Snailmail Trial Error'],
  ['sn_price', 'Snailmail No Price Available'],
  ['sn_fields', 'Snailmail Missing Required Fields'],
  ['sn_format', 'Snailmail Format Error'],
  ['sn_error', 'Snailmail Unknown Error'],
  ['sn_undeliverable', 'Snailmail Undeliverable'],
] as const;

export interface SnailmailErrorValues {
  /** mail.message.message_type. */
  readonly messageType: string;
  /** letter_ids[0].state; null when the message has no letters. */
  readonly firstLetterState?: string | null;
}

/**
 * _compute_snailmail_error (mail_message.py:16-20): a snailmail message with
 * letters is in error when its first letter is.
 */
export function computeSnailmailError(values: SnailmailErrorValues): boolean {
  return values.messageType === 'snailmail' && values.firstLetterState === 'error';
}

/**
 * _search_snailmail_error (mail_message.py:22-25): only "in" is supported
 * (anything else is NotImplemented, null here); the operand is ignored and the
 * current user comes from the caller. The domain matches error letters owned
 * by that user.
 */
export function searchSnailmailError(operator: string, userId: number | bigint): Domain | null {
  if (operator !== 'in') {
    return null;
  }
  return ['&', ['letter_ids.state', '=', 'error'], ['letter_ids.user_id', '=', userId]];
}

/** States kept by _notify_cancel_snail (mail_thread.py:13-17). */
export const CANCEL_SNAIL_LETTER_EXCLUDED_STATES = ['sent', 'canceled', 'pending'] as const;

export interface CancelSnailLettersDomainValues {
  /** env.user.id. */
  readonly authorId: number | bigint;
  /** The model whose letters are cancelled, mail.thread._name. */
  readonly model: string;
}

/** The letters _notify_cancel_snail cancels (mail_thread.py:11-18). */
export function cancelSnailLettersDomain(values: CancelSnailLettersDomainValues): Domain {
  return [
    ['state', 'not in', [...CANCEL_SNAIL_LETTER_EXCLUDED_STATES]],
    ['user_id', '=', values.authorId],
    ['model', '=', values.model],
  ];
}

/** notify_cancel_by_type (mail_thread.py:20-25): only the snail type cancels letters. */
export function shouldCancelSnailNotifications(notificationType: string): boolean {
  return notificationType === 'snail';
}
