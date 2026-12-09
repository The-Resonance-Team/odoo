// Pure decision parts of mail.thread message posting.
// Source: odoo-old/addons/mail/models/mail_thread.py (pinned 67611077d3ee):
// - partner To/Cc split: 2367-2369
// - subtype selection: 2389-2392
// - author subscription: 2451-2460
// - notification recipients: 4297-4427
// - extra notification recipients: 4601-4620
// Recordsets, SQL, searches and DML stay in the caller.

import { computeMessageRealAuthor } from './mail-thread';

export interface DirectRecipients {
  readonly partnerIds: readonly bigint[];
  readonly partnerCcIds: readonly bigint[];
  readonly allPartnerIds: readonly bigint[];
}

/**
 * message_post partner handling (mail_thread.py:2367-2369): a partner in
 * both "To" and "Cc" stays in "To" only. Duplicates are kept, as the source
 * keeps the given lists.
 */
export function splitDirectRecipients(
  partnerIds?: readonly bigint[] | null,
  partnerCcIds?: readonly bigint[] | null,
): DirectRecipients {
  const to = [...(partnerIds ?? [])];
  const cc = [...(partnerCcIds ?? [])].filter((partnerId) => !to.includes(partnerId));
  return { partnerIds: to, partnerCcIds: cc, allPartnerIds: [...to, ...cc] };
}

export interface MessageSubtypeValues {
  /** ir.model.data._xmlid_to_res_id(subtype_xmlid), when subtype_xmlid was given. */
  readonly subtypeXmlidId?: bigint | null;
  /** The subtype_id argument. */
  readonly subtypeId?: bigint | null;
  /** mail.mt_note id. */
  readonly noteSubtypeId: bigint;
}

/**
 * message_post subtype selection (mail_thread.py:2389-2392): a given xmlid
 * overrides subtype_id; a falsey subtype falls back to mail.mt_note.
 */
export function selectMessageSubtype(values: MessageSubtypeValues): bigint {
  const subtypeId = values.subtypeXmlidId !== undefined ? values.subtypeXmlidId : values.subtypeId;
  return subtypeId ? subtypeId : values.noteSubtypeId;
}

/** Message types that never subscribe their author (mail_thread.py:2453). */
const AUTHOR_SUBSCRIPTION_SKIPPED_TYPES = new Set([
  'notification',
  'user_notification',
  'auto_comment',
  'out_of_office',
]);

export interface AuthorSubscriptionValues {
  /** context mail_post_autofollow_author_skip. */
  readonly skip?: boolean;
  /** mail.message.message_type. */
  readonly messageType: string;
  /** The selected subtype. */
  readonly subtypeId: bigint;
  /** mail.mt_comment id. */
  readonly commentSubtypeId: bigint;
  /** _message_compute_real_author(author_id) result; null for the empty set. */
  readonly realAuthorId?: bigint | null;
  /** real author res.partner.partner_share. */
  readonly realAuthorPartnerShare?: boolean | null;
}

export interface AuthorSubscriptionDecision {
  /** The source's author_subscribe boolean (mail_thread.py:2451-2455). */
  readonly authorSubscribe: boolean;
  /** Partner subscribed, or null when nobody is subscribed. */
  readonly partnerId: bigint | null;
}

/**
 * The author subscription decision of message_post (mail_thread.py:2451-2460):
 * only a manual post of a comment subtype subscribes its author, and only an
 * existing real author that is not a share (external) partner is subscribed.
 */
export function decideAuthorSubscription(
  values: AuthorSubscriptionValues,
): AuthorSubscriptionDecision {
  const authorSubscribe =
    values.skip !== true &&
    !AUTHOR_SUBSCRIPTION_SKIPPED_TYPES.has(values.messageType) &&
    values.subtypeId === values.commentSubtypeId;
  if (!authorSubscribe) {
    return { authorSubscribe: false, partnerId: null };
  }
  const realAuthorId = values.realAuthorId ?? null;
  return {
    authorSubscribe: true,
    partnerId: realAuthorId && values.realAuthorPartnerShare !== true ? realAuthorId : null,
  };
}

/** A row of _get_recipient_data (mail_followers.py:91-349), as plain data. */
export interface RecipientData {
  /** res.partner.active. */
  readonly active: boolean | null;
  /** res.partner.email_normalized. */
  readonly emailNormalized: string | null;
  /** res.partner id; null is Odoo False for email-only recipients. */
  readonly id: bigint | null;
  readonly isFollower?: boolean;
  readonly name?: string | null;
  readonly lang?: string | null;
  readonly groups?: readonly bigint[];
  /** 'inbox', 'email' or an override such as 'sms'. */
  readonly notif?: string;
  readonly share?: boolean | null;
  readonly uid?: bigint | null;
  readonly ushare?: boolean | null;
  /** 'user', 'portal' or 'customer'. */
  readonly type?: string;
}

export interface NotifyRecipientValues {
  /** _get_recipient_data(...)[self.id if self else 0], keyed by partner id. */
  readonly recipients: ReadonlyMap<bigint, RecipientData>;
  /** (message.partner_ids | message.partner_cc_ids).ids. */
  readonly pids: readonly bigint[];
  /** message.partner_cc_ids.ids. */
  readonly partnerCcIds: readonly bigint[];
  /** message.author_id.id; null is Odoo False. */
  readonly authorId?: bigint | null;
  /** env.user.active, env.user.partner_id.id and base.partner_root id. */
  readonly currentUserActive: boolean;
  readonly currentUserPartnerId: bigint;
  readonly authorActive?: boolean | null;
  readonly rootPartnerId: bigint;
  /** kwargs.get('notify_author') or context mail_notify_author. */
  readonly notifyAuthor?: boolean;
  /** kwargs.get('notify_author_mention') or context mail_notify_author_mention. */
  readonly notifyAuthorMention?: boolean;
  /** email_normalize_all(incoming_email_to + ', ' + incoming_email_cc). */
  readonly incomingEmailsNormalized?: readonly string[];
  /** email_split_and_normalize(outgoing_email_to). */
  readonly outgoingEmails?: readonly { readonly name?: string | null; readonly email: string }[];
  /** kwargs.pop('skip_existing', False). */
  readonly skipExisting?: boolean;
  /** mail.notification res_partner_id ids of this message, when skipping. */
  readonly existingNotificationPartnerIds?: readonly bigint[];
}

export interface NotifyRecipient extends RecipientData {
  readonly isCc: boolean;
}

/**
 * The decision part of _notify_get_recipients (mail_thread.py:4297-4427) once
 * _get_recipient_data returned its rows: no partner row and no additional
 * email means nobody; the real author is skipped unless notify_author is set
 * or a mentioned author is a direct recipient; inactive partners and
 * addresses already emailed are skipped; Cc partners are flagged; additional
 * outgoing emails become customer recipients; skip_existing drops partners
 * that already have a notification for the message. The SQL data fetch,
 * email parsing/normalization and the mail.notification search are the
 * caller's.
 */
export function computeNotifyRecipients(values: NotifyRecipientValues): NotifyRecipient[] {
  const outgoingEmails = values.outgoingEmails ?? [];
  if (values.recipients.size === 0 && outgoingEmails.length === 0) {
    return [];
  }

  let skipAuthorId: bigint | null = null;
  if (values.notifyAuthor !== true) {
    skipAuthorId = computeMessageRealAuthor({
      currentUserActive: values.currentUserActive,
      currentUserPartnerId: values.currentUserPartnerId,
      authorId: values.authorId ?? null,
      authorActive: values.authorActive,
      rootPartnerId: values.rootPartnerId,
    });
    if (
      values.notifyAuthorMention === true &&
      skipAuthorId !== null &&
      values.pids.includes(skipAuthorId)
    ) {
      skipAuthorId = null;
    }
  }

  const emailedNormalized = new Set(values.incomingEmailsNormalized ?? []);
  const ccPartners = new Set(values.partnerCcIds);
  const recipients: NotifyRecipient[] = [];
  for (const [partnerId, partnerData] of values.recipients) {
    if (partnerId !== 0n && partnerId === skipAuthorId) {
      continue;
    }
    if (partnerData.active === false) {
      continue;
    }
    if (
      partnerData.emailNormalized !== null &&
      emailedNormalized.has(partnerData.emailNormalized)
    ) {
      continue;
    }
    recipients.push({ ...partnerData, isCc: ccPartners.has(partnerId) });
  }

  for (const outgoing of outgoingEmails) {
    recipients.push({
      active: true,
      emailNormalized: outgoing.email,
      id: null,
      isCc: false,
      isFollower: false,
      name: outgoing.name || outgoing.email,
      lang: null,
      groups: [],
      notif: 'email',
      share: true,
      type: 'customer',
      uid: null,
      ushare: false,
    });
  }

  if (values.skipExisting === true) {
    const partnerIds = recipients.flatMap((recipient) => (recipient.id ? [recipient.id] : []));
    if (partnerIds.length > 0) {
      const existing = new Set(values.existingNotificationPartnerIds ?? []);
      return recipients.filter((recipient) => !recipient.id || !existing.has(recipient.id));
    }
  }
  return recipients;
}

export interface ExtraNotificationRecipient {
  readonly active: boolean | null;
  readonly id: bigint | null;
  readonly notif?: string | null;
}

export interface ExtraNotificationValues {
  readonly recipients: readonly ExtraNotificationRecipient[];
  /** mail.message.message_type. */
  readonly messageType: string;
  /** mail.message.author_id.id; null is Odoo False. */
  readonly authorId?: bigint | null;
  /** mail.message.subtype_id.id. */
  readonly subtypeId: bigint;
  /** mail.mt_important_notification id. */
  readonly importantNotificationSubtypeId: bigint;
}

/** Message types whose extra notifications exclude the author (mail_thread.py:4616-4619). */
const EXTRA_NOTIFICATION_MESSAGE_TYPES = new Set([
  'notification',
  'user_notification',
  'email',
  'tracking',
]);

/**
 * _notify_get_recipients_for_extra_notifications (mail_thread.py:4601-4620):
 * the recipients that get an extra (push) notification: active partners with
 * an id. Comments notify everyone but the author; other notification types
 * also exclude recipients outside the inbox, unless the subtype is the
 * important-notification one. The source returns a set.
 */
export function computeNotifyRecipientsForExtraNotifications(
  values: ExtraNotificationValues,
): ReadonlySet<bigint> {
  const notifPartnerIds: bigint[] = [];
  const notifPartnerIdsNotInbox: bigint[] = [];
  for (const recipient of values.recipients) {
    if (!recipient.active || !recipient.id) {
      continue;
    }
    notifPartnerIds.push(recipient.id);
    if (recipient.notif !== 'inbox' && values.subtypeId !== values.importantNotificationSubtypeId) {
      notifPartnerIdsNotInbox.push(recipient.id);
    }
  }
  if (notifPartnerIds.length === 0) {
    return new Set();
  }

  const authorId = values.authorId ?? null;
  if (values.messageType === 'comment' || values.messageType === 'whatsapp_message') {
    return new Set(notifPartnerIds.filter((partnerId) => partnerId !== authorId));
  }
  if (EXTRA_NOTIFICATION_MESSAGE_TYPES.has(values.messageType)) {
    const excluded = new Set<bigint>(notifPartnerIdsNotInbox);
    if (authorId !== null) {
      excluded.add(authorId);
    }
    return new Set(notifPartnerIds.filter((partnerId) => !excluded.has(partnerId)));
  }
  return new Set();
}
