// Pure ports of the mail.message author fields and author resolution.
// Sources:
// - odoo-old/addons/mail/models/mail_message.py:163-174 (default_get)
// - odoo-old/addons/mail/models/mail_message.py:372-383
//   (_compute_is_current_user_or_guest_author)
// - odoo-old/addons/mail/models/mail_thread.py:3135-3157
//   (_message_compute_author)
//
// In this module an absent optional value (undefined) is Python None, and
// null is Odoo False: the source distinguishes `is None` from falsey values.

/** A partner value as the ORM would read it; null email is Odoo False. */
export interface AuthorPartner {
  readonly id: number;
  /** res.partner.email_formatted. */
  readonly emailFormatted: string | null;
}

export interface CurrentUserGuestAuthorValues {
  /** mail.message.author_id. */
  readonly authorId: number | null;
  /** mail.message.author_guest_id. */
  readonly authorGuestId: number | null;
  /** env.user.partner_id. */
  readonly userPartnerId: number | null;
  /** mail.guest._get_guest_from_context(). */
  readonly contextGuestId: number | null;
  /** env.user._is_public(). */
  readonly isPublicUser: boolean;
}

/**
 * _compute_is_current_user_or_guest_author (mail_message.py:374-383): the
 * message is authored by the current user when the user is not public and the
 * author partner is the user's partner, or by the context guest when the
 * author guest matches it.
 */
export function computeIsCurrentUserOrGuestAuthor(values: CurrentUserGuestAuthorValues): boolean {
  if (
    !values.isPublicUser &&
    values.authorId !== null &&
    values.authorId === values.userPartnerId
  ) {
    return true;
  }
  if (values.authorGuestId !== null && values.authorGuestId === values.contextGuestId) {
    return true;
  }
  return false;
}

export interface MessageAuthorValues {
  /** values.get('author_id'): undefined is None, null is False. */
  readonly authorId?: number | null;
  /** values.get('email_from'): undefined is None, null is False. */
  readonly emailFrom?: string | null;
  /** env.user.partner_id. */
  readonly currentUserPartner: AuthorPartner;
  /** _partner_find_from_emails_single([email_from], no_create=True). */
  readonly partnerByEmail?: AuthorPartner | null;
  /** res.partner.browse(author_id). */
  readonly authorPartner?: AuthorPartner | null;
}

export interface MessageAuthorResult {
  readonly authorId: number | null;
  readonly emailFrom: string | null;
}

/**
 * _message_compute_author (mail_thread.py:3135-3157), reached from
 * mail.message.default_get (mail_message.py:163-174): a missing author is
 * resolved from the email address when one is given, otherwise from the
 * current user's partner (which also fills the email); a missing email is the
 * author partner's formatted email. The partner lookups are injected as data.
 */
export function computeMessageAuthor(values: MessageAuthorValues): MessageAuthorResult {
  let authorId = values.authorId;
  let emailFrom = values.emailFrom;
  if (authorId === undefined) {
    if (emailFrom) {
      const author = values.partnerByEmail ?? null;
      authorId = author ? author.id : null;
    } else {
      authorId = values.currentUserPartner.id;
      // Odoo keeps False here; only an explicit None may fall to the next branch.
      emailFrom = values.currentUserPartner.emailFormatted;
    }
  }
  if (emailFrom === undefined && authorId) {
    emailFrom = values.authorPartner?.emailFormatted ?? undefined;
  }
  return { authorId: authorId ?? null, emailFrom: emailFrom ?? null };
}
