# Calendar SMS

## Scope

Odoo 20 `calendar_sms` (Calendar - SMS) sends text messages as event
reminders. It adds the `sms` alarm type and an SMS template to
`calendar.alarm`, the SMS reminder recipients and message to
`calendar.event`, the "Send SMS" composer action, and the SMS branch of the
`calendar.alarm_manager` reminder cron.

This slice adds the pure behavior in `packages/addon-calendar-sms`: one root
entry point, `packages/addon-calendar-sms/index.ts`, with `lib/` private.
Tests import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-calendar-sms` sits in tier 5, above
`addon-calendar` (tier 3) and `addon-sms` (tier 4), matching the manifest
dependencies `['calendar', 'sms']`. The package declares a workspace
dependency on `@odoo/addon-sms` for the `Domain` type of the template
domain; the calendar side takes plain values, so no import of
`@odoo/addon-calendar` exists.

Out of scope: views, data, i18n, security, the cron, and ORM/DML.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`, `addons/calendar_sms/` unless stated otherwise. Line numbers
are that checkout's.

"Ported" means the pure decision is in `addon-calendar-sms` and unit-tested;
it does not mean the ORM wiring, the template rendering or the SMS send
around it is ported.

## Method mapping

### `calendar.alarm` (`models/calendar_alarm.py`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `alarm_type` selection entry | `:10-12` | `SMS_ALARM_TYPE`, `SMS_ALARM_LABEL` | **Ported** as the `sms` value and its English label; the `ondelete={'sms': 'set default'}` schema behavior and the translated label are out of scope. |
| `sms_template_id` field | `:13-17` | `SMS_TEMPLATE_DOMAIN` | **Ported** for the domain, `[('model', 'in', ['calendar.event'])]`; the many2one, `store`/`readonly` and help text are storage and UI wiring, and the template body is data. |
| `_compute_sms_template_id` | `:19-25` | `computeSmsTemplateId` | **Ported**, verified for an SMS alarm without a template (the default id), an SMS alarm that already has one (kept), an email or notification alarm with and without one (cleared), an SMS alarm with no resolved default, and an empty alarm type. The xmlid lookup is an input. |

`DEFAULT_REMINDER_TEMPLATE_XMLID` is the xmlid the compute resolves
(`:23`, `calendar_sms.sms_template_data_calendar_reminder`, defined in
`data/sms_data.xml:4-10`). Only the reference is a constant; the lookup and
the template record are out of scope.

### `calendar.event` (`models/calendar_event.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_do_sms_reminder` | `:11-32` | `planSmsReminder`, `formatSmsReminderMessage` | **Ported** for the loop body of one event and one alarm: the mail partners with a sanitized number that did not decline (`:14-18`), the responsible partner removed unless the alarm notifies them (`:19-20`), and the template (`:21-26`) or fallback (`:27-32`) branch. Verified from the addon tests: only partners with a number (`test_attendees_with_number`, test_calendar_sms.py:103-107), the fallback is posted verbatim, not inline-rendered (`test_sms_fallback_is_not_rendered`, :109-125), and each alarm keeps its own template (`test_send_reminder_match_both_events`, :127-142). The sends (`_message_sms_with_template`, `_message_sms`) are out of scope; `put_in_queue=False` belongs to them. |
| `action_send_sms` | `:34-49` | `planSendSmsAction` | **Ported**: the no-attendee UserError message (`:35-36`, returned as the error branch) and the whole `ir.actions.act_window` dictionary (`:37-49`), verified key by key, including the mass composition on `res.partner` with the attendee ids and the kept log. Opening the action is the caller's. |
| `_get_trigger_alarm_types` | `:51-52` | `extendTriggerAlarmTypes` | **Ported**, verified appending `sms` to `['email']` and not mutating the base list. |

The template branch renders the template body
(`addons/sms/models/mail_thread.py:85-88`) while the fallback goes through
`_message_sms` with an already-built body, which is why the test's
`{{ 1 + 1 }}` event name stays literal. Template rendering is a gap of
`addon-sms` (`docs/diff/sms-mail.md`); the port returns the template id
instead of a rendered body. `display_time` and
`_mail_get_partners()[event.id]` are inputs (the first is not ported in
`addon-calendar`, the second is `addon-mail`'s helper), as are
`phone_sanitized` and the declined attendee states.

### `calendar.alarm_manager` (`models/calendar_alarm_manager.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_send_reminder` | `:10-24` | `planSmsReminderDispatch` | **Ported** for the override's own decisions: the empty-grouping guard (`:16-17`), the deduplicated event ids used for the prefetch (`:19`), and the per-alarm dispatch with its recurrent alarm setup (`:20-24`). The base `super()._send_reminder()` email part, the SQL selection `_get_events_by_alarm_to_notify('sms')` (`addons/calendar/models/calendar_alarm_manager.py:133-170`), the ORM browses, the SMS send and `_setup_event_recurrent_alarms` are out of scope. |

### Data and views

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| default reminder template | `data/sms_data.xml:4-10` | none | **Out of scope**: data. Its xmlid is exported as `DEFAULT_REMINDER_TEMPLATE_XMLID`; its body is an inline template over the event and the partner timezone. |
| alarm and event views | `views/calendar_alarm_views.xml`, `views/calendar_views.xml` | none | **Out of scope**: UI, including the send buttons and the phone widget option. |
| translations | `i18n/` | none | **Out of scope**: i18n; the ports return English strings. |

## Verified versus unknown

**Verified** by `packages/addon-calendar-sms/tests/` (27 tests in three
files): the template compute branches and the field constants; the reminder
recipients with a sanitized number, declined attendees, the responsible
partner with and without `notify_responsible`, order and duplicate collapse,
and the template versus verbatim fallback body; the Send SMS error and action
dictionary and the copied id list; the trigger alarm types; the dispatch
guard, grouping, deduplication and copied lists; and the three SMS of the two
Odoo test events matched to their alarm templates. Expected values are
transcribed from the Odoo source and its test; no differential run against a
live Odoo is included.

**Unknown**:

- `sms.template` body rendering into the SMS, and `_message_sms_with_template`'s
  fallback rendering path.
- `calendar.event.display_time` (the formatted date and time of the message),
  not ported in `addon-calendar`.
- The `phone_sanitized` compute and the blacklist, the attendee state values,
  and `_mail_get_partners` ordering beyond its documented contract.
- The ORM compute/store/`depends` wiring and recompute triggers of
  `sms_template_id`, including that writing `False` on an SMS alarm can
  recompute the default template.
- The SQL window selection of the reminder cron, the email reminders of the
  base class, `_setup_event_recurrent_alarms` and `get_next_alarm_date`.
- The actual SMS create, notification, queue and send, the composer, access
  rules, the cron, views, data and translations.

## Intentional differences

- Odoo raises `UserError` for an event without attendees; the port returns an
  error branch with the English message.
- Odoo's `False` is `null`; model ids are `bigint` in the ports, while the
  JSON-facing composer `default_res_ids` are plain numbers (the type
  `addon-sms` uses for the same context).
- `list(set(...))` for the event ids becomes a first-seen-order list: the same
  set, deterministically ordered (Odoo only uses it for a prefetch).
- A recordset holds a partner once; duplicate mail-partner rows in the input
  collapse to the first occurrence.
- Translated strings are English defaults; the caller owns the translation.

## Evidence

- `odoo-old/addons/calendar_sms/models/calendar_alarm.py`,
  `calendar_alarm_manager.py`, `calendar_event.py`
- `odoo-old/addons/calendar_sms/tests/test_calendar_sms.py`,
  `data/sms_data.xml`, `views/`, `__manifest__.py`
- `odoo-old/addons/calendar/models/calendar_alarm_manager.py`,
  `calendar_event.py` (the inherited methods)
- `odoo-old/addons/sms/models/mail_thread.py` (`_message_sms`,
  `_message_sms_with_template`)
- The tests under `packages/addon-calendar-sms/tests/`
