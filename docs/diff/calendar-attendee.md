# Calendar attendee, invitation and mail integration

## Scope

Odoo 20 `calendar` owns meetings, their attendees (`calendar.attendee`), and
the bridge to `mail` (invitations, notifications, chatter, activities). This
slice adds the pure behavior in `packages/addon-calendar`: one root entry
point, `packages/addon-calendar/index.ts`, with `lib/` private. Tests import
only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-calendar` sits in tier 3, above `addon-mail` (tier 2), matching the
`calendar` manifest dependency on `mail`. The package declares
`@odoo/addon-mail` as a workspace dependency; it reuses the `CalendarDate`
type from that entry point.

Out of scope: views, assets, the frontend, controllers, data files, and
ORM/DML. Mail rendering and sending remain in `addon-mail` and the ORM.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; line numbers are that checkout's, under
`addons/calendar/` unless stated otherwise.

"Ported" means the pure body is in `addon-calendar` and unit-tested; it does
not mean the ORM wiring, the mail delivery or the chatter post is ported.

## Method mapping

### `calendar.attendee` (`calendar_attendee.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `STATE_SELECTION`, `state` default | `24-29`, `42` | `ATTENDEE_STATE_SELECTION`, `DEFAULT_ATTENDEE_STATE` | **Ported** as data: the four values with their labels, in source order, and the `needsAction` default. Tested for order and labels. |
| `_compute_common_name` | `46-49` | `computeCommonName` | **Ported**: the partner name, else the related email, else null (Odoo False). |
| `_compute_mail_tz` | `51-53` | `computeMailTz` | **Ported**: the partner timezone, null when unset. |
| `create` | `55-69` | `computeAttendeeCreateValues` | **Ported** for the value decisions: the current partner without a state is accepted, a missing email is derived from the common name (first colon part with an `@`, else `''`), and no trimming happens. The `super().create` and the event access check are the caller's. Odoo cases: `test_attendees.py` `test_attendee_add_self`, `test_attendee_added_create_with_specific_states`. |
| `_unsubscribe_partner` | `83-86` | `computeUnsubscribePartnerIds` | **Ported** for one event: attendee partners that are also followers, deduplicated, left order. The loop over `event_id` and `message_unsubscribe` are the caller's. |
| `_mail_template_default_values` | `92-101` | `computeAttendeeMailTemplateDefaults` | **Ported**: the template values dict with Odoo field names; False values stay false so it can feed `isExpressionDefault` (`addon-mail`). |
| `_message_add_default_recipients` | `103-112` | `computeAttendeeDefaultRecipients` | **Ported**: each attendee maps to its partner and empty email To/Cc lists. |
| `_send_invitation_emails` | `114-121` | `selectAttendeesToInvite` | **Ported** for the attendee filter: events starting strictly after now. The template lookup and the notify call are `planAttendeeNotification` and the caller. |
| `_notify_attendees` | `123-214` | `planAttendeeNotification` | **Ported** for the decisions: a string template is an error, blocked mail or the no-mail context skips, a missing template skips, draft-event attendees are removed first, a mail is planned per notified attendee with an email (except the current user unless `notify_author`), with author (organizer partner else current user), layout, ICS content and notify flag, and the final force send happens only below the limit. Not ported: `_get_ics_file`, template attachment copying, `_render_field`, `message_notify`, `send_after_commit` and `_message_log_batch`. |
| `do_tentative`, `do_accept`, `do_decline` | `220-242` | `planAttendeeResponse` | **Ported**: the target state and, for accept/decline, the invitation-status chatter message (body, subtype, author is the attendee partner). The `message_post` and `write` are the caller's. |

### `calendar.event` attendee and mailing helpers (`calendar_event.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_attendees_count` | `390-407` | `computeAttendeesCount` | **Ported**: state counts, attendee count from partners, awaiting remainder (can be negative, as in the source). |
| `_compute_invalid_email_partner_ids` | `427-432` | `computeInvalidEmailPartnerIds` | **Ported**: partners without a single valid address. Odoo cases: `test_attendee_without_email`, `test_attendee_with_invalid_email`. |
| `_compute_is_organizer_alone` | `488-500` | `computeIsOrganizerAlone` | **Ported**: more than one attendee and every non-organizer attendee declined. |
| `_attendees_values` | `1311-1349` | `planAttendeeCommands` | **Ported**: plain id lists are a set; 2/3 remove, 6 sets, 4 links; 0/1 ignored; attendees of removed partners are unlinked and one attendee per added partner is created. The ORM search and command execution are the caller's. Odoo case: `test_attendees.py` `test_attendee_removed`. |
| `_skip_send_mail_status_update` | `1595-1597` | `computeSkipSendMailStatusUpdate` | **Ported**: a draft event skips mail. |
| `_track_log_get_default_subtype` | `1599-1602` | `computeTrackLogDefaultSubtype` | **Ported**: a start/stop/location change logs under `calendar.mt_calendar_event_updated`; null means the mail.thread default. |
| `_sync_activities` | `1608-1629` | `computeActivitySyncValues` | **Ported**: the activity write values for summary (draft prefix), note, deadline (unless guarded) and assignee; null when nothing is written. The write is the caller's. Odoo case: `test_calendar_activity.py` `test_event_activity`. |
| `_get_activity_deadline_from_start` | `1631-1643` | `computeActivityDeadlineFromStart` | **Ported**: the start's date, read in the user timezone for a timed event with one. Odoo case: `test_calendar_activity.py` `test_synchronize_activity_timezone`. |
| `change_attendee_status` | `1919-1932` | `attendeeResponseKindForStatus` | **Ported** for the dispatch: accepted/declined map to their methods, anything else to tentative. The event selection over the recurrence (`:1921-1927`) and the `do_*` call are not ported. |
| `find_partner_customer` | `1934-1940` | `findPartnerCustomer` | **Ported**: first attendee partner that is not the organizer. Odoo's empty-recordset fallback becomes null. |
| `_reset_attendees_status` | `1956-1962` | `planResetAttendeesStatus` | **Ported**: current partner accepted, others needs action, as writes. Odoo case: `test_event_recurrence.py:1090-1117`. |
| `_get_new_invited_attendees` | `2074-2079` | `computeNewInvitedAttendees` | **Ported**: leaving the draft invites everyone, otherwise the current-minus-previous difference. |

### `mail.activity` integration (`mail_activity.py`, `mail_activity_mixin.py`, `mail_activity_type.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `calendar_event_id` field | `mail_activity.py:12` | -- | **Storage only**: the meeting link is a schema field, not ported here. |
| `write` | `mail_activity.py:14-33` | `planActivityDeadlineSync` | **Ported** for the start shift: all-day events apply the date difference directly, timed events compute the day difference in the user timezone, and the guard/context conditions return null. The event write is the caller's. Odoo cases: `test_calendar_activity.py` `test_synchronize_activity_timezone`, `test_synchronize_activity_timezone_allday`. |
| `action_create_calendar_event` | `mail_activity.py:35-59` | `computeActivityCreateContext` | **Ported** for the context dict: activity type, res id/model from context, name, description, meeting activity command, partner ids, user, initial date, event and origin activity ids, breadcrumb flag. Not ported: the action lookup, the customer partner resolution (current user partner plus the record's customer when readable) and opening the action. Odoo cases: `test_calendar_activity.py` `test_event_activity_user_sync`, `test_activity_event_multiple_meetings`. |
| `_action_done` | `mail_activity.py:61-69` | -- | **Out of scope**: it appends feedback to the event notes (DML) through `is_html_empty`/`plaintext2html`, mail helpers that are not part of the addon-mail entry point. |
| `unlink_w_meeting` | `mail_activity.py:71-75` | -- | **Out of scope**: unlink DML only. |
| `_get_activity_done_message_extra_values` | `mail_activity.py:77-94` | `computeActivityDoneMessageExtraValues` | **Ported**: attendee names and the truncated form (two names plus "N others" above three partners), null for no partners (Odoo's empty dict). `format_list` is locale-dependent; only the English pattern is reproduced. |
| `_store_activity_fields` | `mail_activity.py:96-99` | -- | **Out of scope**: bus store payload. |
| `_compute_activity_calendar_event_id` | `mail_activity_mixin.py:13-21` | `computeActivityCalendarEventId` | **Ported**: only the next (first) activity's event counts; later activities are never searched. Odoo case: `test_mail_activity_mixin.py` `test_activity_calendar_event_id`. |
| `category` selection add `meeting` | `mail_activity_type.py:9` | -- | **Storage only**: a selection value. |

### `res.partner` (`res_partner.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `get_attendee_detail` | `82-106` | `computeAttendeeDetails` | **Ported**: one detail row per attendee of a requested partner: status, event, attendee id, alone flag (organizer of an organizer-alone event), organizer flag and internal flag. The meeting browse is the caller's. |

## Out of scope

- `discuss_channel.py` (meeting channels): domains, SQL subqueries, avatar
  generation, bus and unlink DML; it holds no attendee, invitation or
  notification decision.
- `res_users.py` (systray notification domain, calendar sync, primary
  calendar), `res_users_settings.py` (settings flag), `utils.py`
  (`interval_from_events`), and the `res_partner` meeting aggregates and
  scheduling action.
- The rest of `calendar_event.py`: recurrence machinery, alarms, videocall
  channels, ICS generation (`_get_ics_file`), controller actions, the mail
  template rendering and the chatter/bus posts.
- `calendar_alarm*.py`, `calendar_calendar.py`, `calendar_event_type.py`,
  `calendar_filter.py`, `calendar_recurrence.py`, `calendar_user.py` and
  `ir_http.py`.
- Views, assets, the frontend, controllers, data files, i18n and access
  rights.
- Mail rendering, sending, attachments and the bus: those are `addon-mail`
  and the ORM.

## Verified versus unknown

**Verified** by `packages/addon-calendar/tests/` (97 tests across 6 files):
the selection data; common name and mail timezone; create state/email
decisions; response plans; status reset; unsubscribe intersection; template
defaults and default recipients; the invitation filter; every notification
branch (error, blocked, no template, draft removal, self skip, no email,
author fallback, ICS, force-send limit including 0 and the 100 default,
completion log events, duplicate ids); attendee details; partner command
mapping; invited attendee difference; draft skip; tracking subtype; activity
deadline; attendee counts; invalid emails; organizer-alone; customer partner;
activity deadline sync (timezone and all-day); activity sync values; the
create context; the done-message names; and the next-activity event id.
Expected values are transcribed from the Odoo source and the cited Odoo
tests. No differential run against a live Odoo is included in this slice.

**Unknown**:

- The exact mail rendered by `_render_field` (subject, body, `email_from`
  fallback) and the delivery result of `message_notify`; rendering is
  `addon-mail`'s mail template behavior, delivery is the ORM/mail queue.
- Attachment copying and the `split_every` mapping of template attachments to
  attendees.
- Locale-dependent `format_list` output in non-English languages.
- DST gaps and folds when converting a naive start to the user timezone: the
  port reads the wall clock through Intl (fold 0), like the other ports.
- Access rights on `calendar.event`/`calendar.attendee` and the behavior of
  the calendar controllers.
- Runtime parity of the web client details mapping (the widget reads more
  fields than the port returns).

## Intentional differences

- Odoo's `False` is `null`; record ids are `bigint`.
- `format_list` is English-only (Odoo is locale-dependent).
- `single_email_re`: Python's `$` matches before a trailing newline,
  JavaScript's does not, so `'a@b.co\n'` is invalid here.
- `planAttendeeNotification` keeps the input attendee order; Odoo browses a
  set of ids. Duplicate attendee ids are dropped.
- A missing timezone is treated as UTC; Odoo's `astimezone(None)` uses the
  process timezone.
- `planAttendeeCommands` returns the unlink/create id decisions instead of
  ORM command tuples; `computeAttendeeCreateValues` returns the effective
  state (including the field default) and the email only when it is written
  (null when untouched, `''` when the common name had no address).
- `findPartnerCustomer` returns null where Odoo returns an empty
  `calendar.attendee` recordset.
- `computeActivitySyncValues` returns a plain record keyed by Odoo field
  names, with `date_deadline` as a calendar date string.
- `computeActivityDoneMessageExtraValues` returns null for Odoo's empty dict.

## Evidence

- `odoo-old/addons/calendar/models/calendar_attendee.py`,
  `calendar_event.py`, `mail_activity.py`, `mail_activity_mixin.py`,
  `mail_activity_type.py`, `discuss_channel.py`, `res_partner.py`,
  `res_users.py`, `res_users_settings.py`, `utils.py`
- `odoo-old/addons/calendar/tests/` (`test_attendees.py`,
  `test_event_notifications.py`, `test_event_recurrence.py`,
  `test_calendar_activity.py`, `test_mail_activity_mixin.py`,
  `test_res_partner.py`, `test_calendar.py`)
- `odoo-old/addons/mail/models/mail_template.py`, `models.py`
- `odoo-old/odoo/tools/mail.py` (`single_email_re`),
  `odoo/tools/i18n.py` (`format_list`)
- The tests under `packages/addon-calendar/tests/`
