// Pure ports of the mail.message flag computes.
// Source: odoo-old/addons/mail/models/mail_message.py:
// - _compute_is_bookmarked:414-427
// - _compute_has_poll:434-440

export interface BookmarkedValues {
  /** mail.message.bookmarked_partner_ids ids (read with active_test=False). */
  readonly bookmarkedPartnerIds: readonly number[];
  /** env.user.partner_id.id. */
  readonly partnerId: number;
  /** env.user.partner_id.active. */
  readonly partnerActive: boolean;
}

/**
 * _compute_is_bookmarked (mail_message.py:416-426): the message is bookmarked
 * for the current user when the user's partner is among
 * bookmarked_partner_ids and that partner is active. The partner relation is
 * read with active_test=False, so an archived bookmarked partner still
 * matches; only the current user's own active flag is checked.
 */
export function computeIsBookmarked(values: BookmarkedValues): boolean {
  return values.partnerActive && values.bookmarkedPartnerIds.includes(values.partnerId);
}

export interface PollValues {
  /** mail.message.started_poll_ids ids. */
  readonly startedPollIds: readonly number[];
  /** mail.message.ended_poll_ids ids. */
  readonly endedPollIds: readonly number[];
}

/**
 * _compute_has_poll (mail_message.py:434-437): has_poll is the truthiness of
 * started_poll_ids or ended_poll_ids, which Odoo assigns as recordsets to a
 * boolean field.
 */
export function computeHasPoll(values: PollValues): boolean {
  return values.startedPollIds.length > 0 || values.endedPollIds.length > 0;
}
