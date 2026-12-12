// Pure ports of the calendar.attendee invitation and notification decisions.
// Source: odoo-old/addons/calendar/models/calendar_attendee.py (pinned
// 67611077d3ee):
//   _mail_template_default_values    :92-101
//   _message_add_default_recipients  :103-112
//   _send_invitation_emails          :114-121
//   _notify_attendees                :123-214
// The mail rendering, attachment creation, message_notify and the batch send
// stay in the caller (addon-mail and the ORM).

export interface AttendeeMailTemplateDefaults {
  readonly email_from: string;
  readonly email_to: false;
  readonly partner_to: false;
  readonly partner_cc: false;
  readonly lang: string;
  readonly use_default_to: true;
}

/**
 * `_mail_template_default_values` (:92-101): the template values an attendee
 * mail is composed with. Kept as Odoo field names so the result can serve as
 * the `modelDefaults` of `isExpressionDefault` (addon-mail); False stays
 * false, as the source value.
 */
export function computeAttendeeMailTemplateDefaults(): AttendeeMailTemplateDefaults {
  return {
    email_from: "{{ (object.event_id.user_id.email_formatted or user.email_formatted or '') }}",
    email_to: false,
    partner_to: false,
    partner_cc: false,
    lang: '{{ object.partner_id.lang }}',
    use_default_to: true,
  };
}

export interface AttendeeRecipientRow {
  readonly attendeeId: bigint;
  readonly partnerId: bigint;
}

export interface AttendeeDefaultRecipient {
  /** `partners`: the attendee's partner. */
  readonly partnerId: bigint;
  readonly emailToLst: readonly string[];
  readonly emailCcLst: readonly string[];
}

/**
 * `_message_add_default_recipients` (:103-112): partner_id is the only
 * stored field, so each attendee maps to its partner and empty email lists.
 */
export function computeAttendeeDefaultRecipients(
  attendees: readonly AttendeeRecipientRow[],
): Map<bigint, AttendeeDefaultRecipient> {
  return new Map(
    attendees.map((attendee) => [
      attendee.attendeeId,
      { partnerId: attendee.partnerId, emailToLst: [], emailCcLst: [] },
    ]),
  );
}

export interface InvitableAttendee {
  readonly attendeeId: bigint;
  /** `event_id.start`, a naive UTC datetime. */
  readonly eventStart: Date;
}

/**
 * `_send_invitation_emails` (:114-121): only attendees of events starting
 * after now are notified (strict comparison); the caller then notifies them
 * with the invitation template and force_send.
 */
export function selectAttendeesToInvite(
  attendees: readonly InvitableAttendee[],
  now: Date,
): bigint[] {
  return attendees
    .filter((attendee) => attendee.eventStart.getTime() > now.getTime())
    .map((attendee) => attendee.attendeeId);
}

export interface NotificationAttendee {
  readonly attendeeId: bigint;
  readonly eventId: bigint;
  readonly partnerId: bigint;
  /** The related partner email. */
  readonly email: string | null;
  /** `event._skip_send_mail_status_update()` (event is a draft). */
  readonly eventSkipSendMail: boolean;
}

export type MailTemplateInput =
  | { readonly kind: 'record' }
  | { readonly kind: 'string' }
  | { readonly kind: 'none' };

export interface AttendeeNotificationValues {
  readonly attendees: readonly NotificationAttendee[];
  /** `env.user.partner_id.id`. */
  readonly currentPartnerId: bigint;
  readonly notifyAuthor?: boolean;
  readonly forceSend?: boolean;
  /** `mail.mail_force_send_limit`; null or absent means the 100 default. */
  readonly forceSendLimit?: number | null;
  /** `calendar.block_mail` config value. */
  readonly blockMail?: boolean;
  /** `no_mail_to_attendees` context key. */
  readonly noMailToAttendees?: boolean;
  readonly template: MailTemplateInput;
  /** `event.user_id.partner_id.id` by event id; null when unset. */
  readonly organizerPartnerIdByEvent?: ReadonlyMap<bigint, bigint | null>;
  /** `event._get_ics_file()` content by event id. */
  readonly icsFileByEventId?: ReadonlyMap<bigint, string>;
  /** The `completion_log_message` argument. */
  readonly completionLogMessage?: string | null;
}

export interface AttendeeNotificationMail {
  readonly attendeeId: bigint;
  readonly eventId: bigint;
  readonly partnerId: bigint;
  /** `author_id`: the event organizer partner, else the current user's. */
  readonly authorPartnerId: bigint;
  readonly notifyAuthor: boolean;
  readonly emailLayoutXmlid: 'mail.mail_notification_light';
  /** The ICS attachment content for this attendee's event, when any. */
  readonly icsFile: string | null;
}

export type AttendeeNotificationPlan =
  | { readonly kind: 'error'; readonly error: 'template-is-string' }
  | { readonly kind: 'skipped'; readonly reason: 'blocked' | 'no-template' }
  | {
      readonly kind: 'planned';
      /** Attendees left after draft events were removed, in input order. */
      readonly notifiedAttendeeIds: readonly bigint[];
      /** One mail per eligible attendee, in notified order. */
      readonly mails: readonly AttendeeNotificationMail[];
      /** `force_send` and fewer notified attendees than the limit. */
      readonly forceSendNow: boolean;
      /** Unique events collecting the completion log message, in mail order. */
      readonly completionLogEventIds: readonly bigint[];
    };

/**
 * `_notify_attendees` decisions (:123-214):
 *
 * - a string template is an error (:139-140, Odoo raises ValueError);
 * - blocked mail or the no-mail context skips silently (:141-142);
 * - no template skips with a warning (:143-145);
 * - attendees of draft events (`_skip_send_mail_status_update`) are removed
 *   first (:134-138);
 * - a mail is built for each notified attendee with an email, unless it is
 *   the current user and notify_author is unset (:165);
 * - the final force send happens only when force_send is set and the notified
 *   attendee count is below the limit (:212), and only then are the
 *   completion log messages written.
 *
 * Odoo browses a set of ids (arbitrary order); the port keeps the input order
 * and drops duplicate attendee ids.
 */
export function planAttendeeNotification(
  values: AttendeeNotificationValues,
): AttendeeNotificationPlan {
  const uniqueAttendees = new Map<bigint, NotificationAttendee>();
  for (const attendee of values.attendees) {
    if (!uniqueAttendees.has(attendee.attendeeId)) {
      uniqueAttendees.set(attendee.attendeeId, attendee);
    }
  }
  const skippedEventIds = new Set(
    [...uniqueAttendees.values()]
      .filter((attendee) => attendee.eventSkipSendMail)
      .map((attendee) => attendee.eventId),
  );
  const notified = [...uniqueAttendees.values()].filter(
    (attendee) => !skippedEventIds.has(attendee.eventId),
  );

  if (values.template.kind === 'string') {
    return { kind: 'error', error: 'template-is-string' };
  }
  if (values.blockMail || values.noMailToAttendees) {
    return { kind: 'skipped', reason: 'blocked' };
  }
  if (values.template.kind === 'none') {
    return { kind: 'skipped', reason: 'no-template' };
  }

  const mails: AttendeeNotificationMail[] = [];
  const completionLogEventIds: bigint[] = [];
  const loggedEvents = new Set<bigint>();
  for (const attendee of notified) {
    if (!attendee.email) {
      continue;
    }
    if (!values.notifyAuthor && attendee.partnerId === values.currentPartnerId) {
      continue;
    }
    const organizerPartnerId = values.organizerPartnerIdByEvent?.get(attendee.eventId) ?? null;
    mails.push({
      attendeeId: attendee.attendeeId,
      eventId: attendee.eventId,
      partnerId: attendee.partnerId,
      authorPartnerId: organizerPartnerId || values.currentPartnerId,
      notifyAuthor: values.notifyAuthor === true,
      emailLayoutXmlid: 'mail.mail_notification_light',
      icsFile: values.icsFileByEventId?.get(attendee.eventId) ?? null,
    });
    if (values.completionLogMessage && !loggedEvents.has(attendee.eventId)) {
      loggedEvents.add(attendee.eventId);
      completionLogEventIds.push(attendee.eventId);
    }
  }

  const forceSendLimit = values.forceSendLimit ?? 100;
  return {
    kind: 'planned',
    notifiedAttendeeIds: notified.map((attendee) => attendee.attendeeId),
    mails,
    forceSendNow: values.forceSend === true && notified.length < forceSendLimit,
    completionLogEventIds,
  };
}
