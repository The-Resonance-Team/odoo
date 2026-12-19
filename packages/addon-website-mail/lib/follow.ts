// Pure ports of the website_mail follow widget controller decisions.
// Source: odoo-old/addons/website_mail/controllers/main.py (pinned
// 67611077d3ee)
//   WebsiteMail.website_message_subscribe :10-49
//   WebsiteMail._subscribe_partner       :51-57
// The JSON-RPC route, request and session access, the ORM browse, exists and
// access checks, the recaptcha HTTP verification, the partner email search
// and the mail.thread subscribe/unsubscribe writes stay in the caller.

/** The route's `message_is_follower="on"` default (main.py:11). */
export const DEFAULT_MESSAGE_IS_FOLLOWER = 'on';

/**
 * `is_follower = message_is_follower == 'on'` (main.py:23): only the exact
 * string `'on'` means the visitor already follows; every other value (the
 * default included) is treated as not following.
 */
export function parseFollowerState(messageIsFollower: string): boolean {
  return messageIsFollower === 'on';
}

/**
 * The value the route returns (main.py:24-26, 49): `False` when the record
 * does not exist, otherwise `not is_follower`, the follower state after the
 * toggle. A missing record and an unsubscribe both answer `false` in Odoo.
 */
export function computeFollowResult(recordExists: boolean, messageIsFollower: string): boolean {
  if (!recordExists) {
    return false;
  }
  return !parseFollowerState(messageIsFollower);
}

/**
 * `self._subscribe_partner(record, partner_id, not is_follower)`
 * (main.py:48): a visitor who was not following is subscribed, a follower is
 * unsubscribed.
 */
export function shouldSubscribe(messageIsFollower: string): boolean {
  return !parseFollowerState(messageIsFollower);
}

/**
 * `if not is_follower: request.session['partner_id'] = partner_id`
 * (main.py:44-46): the resolved partner is remembered for later public
 * requests only when the visitor is being subscribed.
 */
export function shouldStorePartnerInSession(messageIsFollower: string): boolean {
  return !parseFollowerState(messageIsFollower);
}

/**
 * The recaptcha branch (main.py:35-40): when
 * `_verify_request_recaptcha_token` raises, partner creation is disabled
 * (`no_create = True`); when it passes, creation is allowed
 * (`no_create = False`). The verification itself is the caller's.
 */
export function computeNoCreate(captchaVerified: boolean): boolean {
  return !captchaVerified;
}

export interface FollowPartnerValues {
  /** `request.env.user == request.env.website.user_id`: the public visitor. */
  readonly isPublicUser: boolean;
  /** `request.env.user.partner_id.id` for a logged-in user. */
  readonly userPartnerId: bigint;
  /** `_partner_find_from_emails_single([email], ...).id`; Odoo's empty recordset is `null`. */
  readonly emailPartnerId: bigint | null;
}

/**
 * Partner source for the follow route (main.py:31-32, 41-42): a logged-in
 * user follows as their own partner; a public visitor follows as the partner
 * found from the submitted email (with `no_create` decided by
 * `computeNoCreate`).
 */
export function selectFollowPartner(values: FollowPartnerValues): bigint | null {
  return values.isPublicUser ? values.emailPartnerId : values.userPartnerId;
}

/** Where the public e-mail lookup runs (main.py:41). */
export type PartnerFinder = 'record' | 'mail.thread';

/**
 * `thread_record` selection (main.py:41):
 * `record if hasattr(record, "_partner_find_from_emails_single") else
 * request.env['mail.thread']`. When the followed record's model provides the
 * lookup it is used, otherwise the generic `mail.thread` model.
 */
export function selectPartnerFinder(recordSupportsEmailSearch: boolean): PartnerFinder {
  return recordSupportsEmailSearch ? 'record' : 'mail.thread';
}
