// Pure ports of the mail.thread message helpers.
// Source: odoo-old/addons/mail/models/mail_thread.py (pinned 67611077d3ee):
// - _message_compute_body_with_trackings:3159-3172
// - _message_compute_real_author:3174-3186
// - _message_compute_parent_id:3188-3211
// - _message_compute_subject:3213-3221
// and odoo/tools/mail.py append_content_to_html:739-790.

import { shorten } from './textwrap';

export interface TrackingBodyValues<T> {
  /** The message body, escaped or Markup as message_post receives it. */
  readonly body: string;
  /** tracking_values, in the caller's order (most important last). */
  readonly trackingValues: readonly T[];
  /**
   * ir.qweb render of "mail.mail_tracking_template" for the reversed values.
   * Rendering is ORM/QWeb work; the port only fixes its input order.
   */
  readonly renderTrackingHtml: (reversedTrackingValues: readonly T[]) => string;
}

/**
 * _message_compute_body_with_trackings (mail_thread.py:3159-3172): the
 * tracking HTML is rendered from the reversed tracking values (the database
 * reads them by id DESC, so the most important one is inserted last) and
 * appended after the body with append_content_to_html(plaintext=False,
 * add_line_breaks=False).
 */
export function computeMessageBodyWithTrackings<T>(values: TrackingBodyValues<T>): string {
  const trackingHtml = values.renderTrackingHtml([...values.trackingValues].reverse()).trim();
  return appendHtmlContent(values.body, trackingHtml);
}

// append_content_to_html (odoo/tools/mail.py:739-790) for the call above:
// plaintext=False and add_line_breaks=False. The plaintext/preserve branches
// are not ported (docs/diff/mail-thread.md).
const HTML_ENVELOPE_REGEX = /(<\/?(?:html|body|head|!\s*DOCTYPE)[^>]*>)/gi;
const OPENING_TAG_REGEX = /(<\/?)(\w+)([ >])/g;

function appendHtmlContent(html: string, content: string): string {
  const strippedContent = content.replace(HTML_ENVELOPE_REGEX, '');
  // Force all tags to lowercase, as Odoo does (only tags followed by a space
  // or '>' match the source regex).
  const loweredHtml = html.replace(
    OPENING_TAG_REGEX,
    (_match: string, opening: string, tag: string, close: string) =>
      opening + tag.toLowerCase() + close,
  );
  let insertLocation = loweredHtml.indexOf('</body>');
  if (insertLocation === -1) {
    insertLocation = loweredHtml.indexOf('</html>');
  }
  if (insertLocation === -1) {
    return loweredHtml + strippedContent;
  }
  return loweredHtml.slice(0, insertLocation) + strippedContent + loweredHtml.slice(insertLocation);
}

export interface RealAuthorValues {
  /** env.user.active. */
  readonly currentUserActive: boolean;
  /** env.user.partner_id.id. */
  readonly currentUserPartnerId: bigint;
  /** message.author_id.id; null is Odoo False. */
  readonly authorId?: bigint | null;
  /** res.partner.active of author_id. */
  readonly authorActive?: boolean | null;
  /** base.partner_root id. */
  readonly rootPartnerId: bigint;
}

/**
 * _message_compute_real_author (mail_thread.py:3174-3186): an active current
 * user is the real author. An inactive user posts on behalf of the message
 * author, unless that author is inactive or the root (OdooBot) partner.
 * Returns the partner id, or null for the empty record set.
 */
export function computeMessageRealAuthor(values: RealAuthorValues): bigint | null {
  if (values.currentUserActive) {
    return values.currentUserPartnerId;
  }
  const authorId = values.authorId ?? null;
  if (authorId && values.authorActive === true && authorId !== values.rootPartnerId) {
    return authorId;
  }
  return null;
}

export interface ParentMessageCandidate {
  readonly id: bigint;
  /** mail.message.message_type. */
  readonly messageType: string;
  /** mail.message.date; null or empty is Odoo False. */
  readonly date?: string | null;
  /** mail.message.create_date. */
  readonly createDate?: string | null;
}

export interface MessageParentValues {
  readonly parentId?: bigint | null;
  /** The search [id=parent_id, model=record model, res_id=record id] found it. */
  readonly parentMatches?: boolean;
  /** mail.thread._mail_flat_thread. */
  readonly mailFlatThread: boolean;
  /**
   * The flat-thread search: this record's messages except user_notification,
   * ordered date desc, id desc, limited to 200. The port re-sorts them, so the
   * given order is not significant.
   */
  readonly flatThreadCandidates?: readonly ParentMessageCandidate[];
}

function contentRank(candidate: ParentMessageCandidate): number {
  return candidate.messageType === 'comment' || candidate.messageType === 'email' ? 1 : 0;
}

// msg.date or msg.create_date or datetime.datetime.min (mail_thread.py:3207).
function candidateDate(candidate: ParentMessageCandidate): string {
  return candidate.date || candidate.createDate || '';
}

function compareBigIntDescending(a: bigint, b: bigint): number {
  return a < b ? 1 : a > b ? -1 : 0;
}

function compareCandidatesDescending(a: ParentMessageCandidate, b: ParentMessageCandidate): number {
  const rank = contentRank(b) - contentRank(a);
  if (rank !== 0) {
    return rank;
  }
  const dateA = candidateDate(a);
  const dateB = candidateDate(b);
  if (dateA !== dateB) {
    return dateA < dateB ? 1 : -1;
  }
  return compareBigIntDescending(a.id, b.id);
}

/**
 * _message_compute_parent_id (mail_thread.py:3188-3211): a valid given parent
 * is kept. Without a valid parent, a flat thread links to the newest comment
 * or email, then the newest message by date (falling back to create_date),
 * then the highest id. Searching, ordering and the 200-message limit are the
 * caller's; the sort expression and the selection are ported.
 */
export function computeMessageParentId(values: MessageParentValues): bigint | null {
  let currentAncestor = values.parentId && values.parentMatches === true ? values.parentId : null;
  if (values.mailFlatThread && currentAncestor === null) {
    const sorted = [...(values.flatThreadCandidates ?? [])].sort(compareCandidatesDescending);
    currentAncestor = sorted.length > 0 ? sorted[0].id : null;
  }
  return currentAncestor;
}

/**
 * _message_compute_subject (mail_thread.py:3213-3221): the record's display
 * name (or the empty Char default), shortened to 100 columns with '...' as
 * the placeholder.
 */
export function computeMessageSubject(displayName: string | null | undefined): string {
  return shorten(displayName ?? '', 100, '...');
}
