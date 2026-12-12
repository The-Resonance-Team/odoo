# Calendar recurrence, alarms and user/partner extensions

## Scope

Odoo 20 `calendar` carries event recurrence, reminder alarms and calendar
extensions on `res.users` and `res.partner`. This slice adds the pure
behavior of five model files in `packages/addon-calendar`: one root entry
point, `packages/addon-calendar/index.ts`, with `lib/` private. Tests import
only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-calendar` sits in tier 3, above
`addon-mail` (tier 2), the only addon dependency, matching the Odoo
manifest dependency on `mail`.

Out of scope: views, assets, the frontend, controllers, security, data and
ORM/DML.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`, `addons/calendar/` unless stated otherwise. Line numbers are
that checkout's.

"Ported" means the pure body is in `addon-calendar` and unit-tested; it does
not mean the ORM wiring, dateutil objects or DML around it are ported.

## Method mapping

### `calendar.recurrence` (`models/calendar_recurrence.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| constants and selections | `:17-79` | `MAX_RECURRENT_EVENT`, `RRULE_WEEKDAYS`, `RruleType`, `EndType`, `MonthBy` | **Ported** as the values the rules use; the translated selection labels are inputs or English defaults. |
| `freq_to_select` | `:81-82` | `freqToSelect` | **Ported**, verified for the four frequencies. |
| `freq_to_rrule` | `:85-86` | `freqToRrule` | **Ported**, verified by round-tripping the four frequencies. |
| `weekday_to_field` | `:89-90` | `weekdayToField` | **Ported**, verified for Monday, Sunday and out-of-range indexes. |
| `_get_daily_recurrence_name` | `:137-143` | `computeRecurrenceName` | **Ported**, verified for count, end date and forever (test_recurrence_rule.py:43, :53, :63). |
| `_get_weekly_recurrence_name` | `:144-160` | `computeRecurrenceName` | **Ported**, verified for count, end date and forever (test_recurrence_rule.py:72, :85, :98), weekday order and translated labels. |
| `_get_monthly_recurrence_name` | `:161-179` | `computeRecurrenceName` | **Ported**, verified for the by-day and by-date branches with count, end date and forever (test_recurrence_rule.py:110-184). |
| `_get_yearly_recurrence_name` | `:180-186` | `computeRecurrenceName` | **Ported**, verified for count, end date and forever (test_recurrence_rule.py:186-215). |
| `get_recurrence_name` | `:187-196` | `computeRecurrenceName` | **Ported**, including null without a rule type. |
| `_compute_name` | `:198-201` | none | **Out of scope**: compute/store wiring around the ported name function. |
| `_compute_dtstart` | `:203-210` | none | **Out of scope**: `_read_group` over events. |
| `_compute_rrule` | `:212-216` | none | **Out of scope**: the compute writes the serialized rule; only the validation is ported. |
| `_inverse_rrule` | `:218-226` | `computeUntilDate` | **Partly ported**: the UNTIL timezone-to-date conversion (test_until_conversion, test_recurrence_rule.py:11-38); the write is caller behavior. |
| `_reconcile_events` | `:229-241` | none | **Gap**: set reconciliation over event recordsets, not ported in this slice. |
| `_select_new_base_event` | `:243-248` | none | **Out of scope**: ORM assignment. |
| `_apply_recurrence` | `:250-289` | none | **Out of scope**: ORM copy/create/detach and mail context. |
| `_setup_alarms` | `:291-317` | none | **Out of scope**: SQL, cron triggers and event setup. |
| `_split_from` | `:319-341` | none | **Out of scope**: ORM copy/create. |
| `_stop_at` | `:343-367` | none | **Out of scope**: writes and unlink; its period start is ported in `computeStartOfPeriod`. |
| `_detach_events`, `_write_events` | `:369-383` | none | **Out of scope**: writes. |
| `_rrule_serialize` | `:385-396` | `checkRruleSerialize` | **Partly ported**: the interval and count UserErrors return their English message; dateutil's rrule string is not reproduced. |
| `_rrule_parse` | `:398-446` | `parseRrule` | **Ported** for FREQ, COUNT, INTERVAL, UNTIL, BYDAY and BYMONTHDAY, verified by test_change_week_day_rrule (:529), test_rrule_x_params (:535) and test_rrule_x_params_no_rrule_prefix (:540). Other RRULE parts are ignored (unknown). |
| `_get_lang_week_start` | `:448-451` | none | **Gap**: the `res.lang` lookup; `weekStart` is an input to `computeStartOfPeriod` and `computeRruleParams`. |
| `_get_start_of_period` | `:453-471` | `computeStartOfPeriod` | **Ported**, verified for weekly with Monday and Sunday week starts, monthly, daily, date-only values, and the DST guard of test_backward_pass_dst (test_event_recurrence.py:317). |
| `_get_first_event`, `_get_outliers` | `:473-488` | none | **Out of scope**: ORM sorting/filtering and occurrence expansion. |
| `_range_calculation`, `_get_ranges` | `:490-514` | none | **Gap**: they need the occurrence expansion below. |
| `_get_timezone` | `:516-517` | input | **Input**: the ports take the recurrence `timeZone` (event timezone, context timezone or UTC). |
| `_get_occurrences` | `:519-559` | none | **Unknown / not ported**: dateutil rrule expansion and the fold-0/fold-1 DST emulation. This is the main gap; no occurrence generator is claimed. |
| `_get_events_from` | `:561-565` | none | **Out of scope**: search. |
| `_get_week_days` | `:567-582` | `computeWeekDays` | **Ported**, verified for selected days in Monday-first order and for no day. |
| `_is_allday` | `:584-588` | `computeIsAllDay` | **Ported**, verified for a majority, a tie, a timed majority and no events. |
| `_get_rrule` | `:590-633` | `computeRruleParams` | **Ported** as parameters and horizon, verified for monthly by date/day, weekly byweekday and week start, the 720 cap, the forever horizons (yearly, monthly, weekly with one and two days, daily interval 2, with `limitYears`) and the end-date boundary; a weekly rule without days throws the UserError message. The dateutil rrule object is not reproduced. |
| `_is_event_over` | `:635-649` | none | **Out of scope**: ORM records and now/today. |
| `_before_calendar_cascade_unlink` | `:651-653` | none | **Out of scope**: unlink hook. |

### `calendar.alarm` (`models/calendar_alarm.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_interval_selection` | `:11` | `ALARM_INTERVAL_LABELS` | **Ported** as the three units and their labels. |
| `_compute_duration_minutes` | `:32-42` | `computeDurationMinutes` | **Ported**, verified for minutes, hours, days and an unknown/empty unit (0). Odoo creates such alarms in test_event_notifications.py:322, :413, :440. |
| `_compute_mail_template_id` | `:44-49` | `computeMailTemplateId` | **Ported**, verified for an email alarm without/with a template, a notification alarm and a missing default. The xmlid lookup is an input. |
| `_search_duration_minutes` | `:51-66` | `searchDurationMinutes` | **Ported**, verified for `=` with a falsy and a truthy value, `>=`, `in` and unsupported operators (null, Odoo's NotImplemented). |
| `_onchange_duration_interval` | `:68-80` | `computeOnchangeDurationInterval` | **Ported**, verified for the notify reset, the notify suffix kept for another type, an empty unit and translated labels. |

### `calendar.alarm_manager` (`models/calendar_alarm_manager.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_next_potential_limit_alarm` | `:15-91` | none | **Out of scope**: SQL, access filtering and recordset reads. |
| `do_check_alarm_for_one_date` | `:93-124` | `checkAlarmsForOneDate` | **Ported**, verified from test_bus_notif (test_event_notifications.py:322): the 30 minute alarm is due at 08:20 for an 08:50 occurrence, plus the future-window skip, per-alarm window skip, type filter, ack filter and the `missing` past widening. |
| `_get_notify_alert_extra_conditions` | `:126-131` | none | **Out of scope**: SQL extension hook. |
| `_get_events_by_alarm_to_notify` | `:133-170` | none | **Out of scope**: SQL over event/alarm relations. |
| `_send_reminder` | `:172-196` | none | **Out of scope**: ORM, attendee filtering, mail sending and trigger setup. |
| `get_next_notif` | `:198-215` | none | **Out of scope**: ORM reads and bus; its selection pieces are ported separately. |
| `do_notif_reminder` | `:217-232` | `computeNotificationReminder` | **Ported** for the notification payload (title, timer, notifyAt string); the message is an input of the port. Verified for a 20 minute timer, another alarm type and a negative timer. |
| `_notify_next_alarm` | `:234-242` | none | **Out of scope**: bus sending. |
| `_format_notification_message` | `:244-267` | `formatNotificationMessage` | **Ported**, verified for today with one date, today crossing midnight, another day under 24 hours, another day over 24 hours and location/body fallbacks. Formatted dates and times are inputs (`get_formatted_date_and_time` is not in this slice). |

### `res.users` (`models/res_users.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_primary_calendar` | `:20-24` | `computePrimaryCalendar` | **Ported**, verified for a primary owner, a primary reader and no match. |
| `_compute_calendar_ids` | `:26-34` | `computeCalendarIds` | **Ported**, verified for all/owned/writable sets and a user without membership (test_res_users_calendars.py). |
| `_find_or_create_primary_calendar` | `:36-43` | none | **Out of scope**: creation. |
| `_generate_primary_calendar` | `:45-60` | `computePrimaryCalendarCreateValues` | **Ported** as the create values, verified for the public default and a configured privacy (test_res_users.py:9); the create is caller behavior. |
| `get_selected_calendars_partner_ids` | `:62-79` | `computeSelectedCalendarPartnerIds` | **Ported**, verified for the default include, `includeUser` false and no user partner. The filters search is an input. |
| `create`, `unlink` | `:81-90` | none | **Out of scope**: DML and cascading membership removal. |
| `_systray_get_calendar_event_domain` | `:92-153` | `computeSystrayDateBounds`, `computeSystrayCalendarEventDomain` | **Ported** for the date bounds and domain; verified against test_notification_event_timezone (test_event_notifications.py:652) with Brussels, Lima, Manila and no timezone, and the exact prefix domain. The attendee search is an input. |
| `_get_activity_groups` | `:158-182` | none | **Out of scope**: `search_read`, systray view metadata and UI dict. |
| `check_calendar_credentials`, `check_synchronization_status`, `get_calendar_sync_email`, `_has_any_active_synchronization` | `:184-210` | none | **Out of scope**: empty stubs for calendar sync modules that are not in this slice. |
| `get_calendar_model_data` | `:196-202` | none | **Out of scope**: action payload assembled from the stubs and the event default duration. |

### `res.partner` (`models/res_partner.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_meeting_count` | `:23-27` | `computeMeetingCount` | **Ported**, verified through the meeting map. |
| `_compute_meeting_display` | `:29-47` | `computeMeetingDisplay` | **Ported**, verified for a next meeting in two timezones, past meetings only and no meeting. The `_read_group` result and partner timezone are inputs. |
| `_compute_meeting` | `:49-80` | `computeMeeting` | **Ported**, verified by test_meeting_count (test_res_partner.py:10): the parent/child counts 7, 2, 6, 3, 2, 1, 1 and the subtree union. The SQL rows after ir.rules are inputs; the multi-company access case (:81) is caller access behavior. |
| `get_attendee_detail` | `:82-106` | `computeAttendeeDetails` | **Ported** in [calendar-attendee.md](calendar-attendee.md); this ledger keeps no second port. |
| `_creation_message` | `:108-113` | `computeCreationMessage` | **Ported**, verified for the calendar-sync context and the base fallback. |
| `_set_calendar_last_notif_ack` | `:115-117` | none | **Out of scope**: write. |
| `action_schedule_meeting` | `:119-134` | none | **Out of scope**: window action and views (UI). |
| `_get_busy_calendar_events` | `:136-155` | `getBusyCalendarEvents` | **Ported**, verified for the interval filter (inclusive bounds), the busy filter, partner restriction/grouping and events of partners outside `self`. Sudo field access is an input. |

## Verified versus unknown

**Verified** by `packages/addon-calendar/tests/` (111 tests in this slice's
seven files): recurrence names for every type and end type plus weekday order,
labels and the all-day score; RRULE parsing (X- extensions, prefix-less
strings, weekday and month-day fields, UNTIL timezone conversion across
Buenos Aires, UTC and Kolkata), serialization validation, rrule parameters
and horizons, and period starts including the DST guard; alarm duration,
template, search-domain and onchange behavior; alarm-manager selection and
notification formatting from the bus test scenario; user calendar sets,
primary calendar values, selected partner ids, systray date bounds and
domain; partner meeting aggregation against test_meeting_count, display
labels, attendee details and busy-event grouping. Expected values are
transcribed from the Odoo source and the cited Odoo tests; no differential
run against a live Odoo is included in this slice.

**Unknown**: the ORM compute/store/`depends` wiring and recompute triggers;
multi-record recordsets (Odoo loops, the ports take one record or a flat
list); dateutil rrule occurrence expansion, its BY* combinations and the DST
fold emulation (`_get_occurrences`); dateutil's rrule string form;
`res.lang` week start lookup; RRULE parts beyond FREQ/COUNT/INTERVAL/UNTIL/
BYDAY/BYMONTHDAY, and multiple positioned BYDAY entries (Odoo reads the
first of an unordered set); translations of labels and messages (the ports
return English strings or accept labels); access rules and sudo behavior;
mail, bus and cron side effects; `time.max` microseconds (JS keeps
milliseconds); DST fold/hole resolution through `Intl` (the ports approximate
Python's `fold` semantics).

## Intentional differences

- `_get_rrule` with `end_type = 'end_date'` and no `until`: Odoo combines False with
  time.max and raises TypeError; the port returns an unbounded rule (no UNTIL)
  and records it here instead of raising.

- Odoo's `False` is `null`; ids are numbers.
- Odoo returns `list(set(...))` for meeting ids; the port sorts ascending,
  which is the same set with deterministic order.
- Check functions return Odoo's English message (or null) instead of raising
  `UserError`; a throw remains only for the weekly rule without days, where
  the params cannot be built.
- `computeStartOfPeriod` detects a DST change by comparing UTC offsets
  instead of Python's `.dst()`; both are equal for ordinary zones.
- Translated selection labels are optional inputs with English defaults
  rather than reading `res.lang`.
- `parseRrule` ignores RRULE parts it does not model instead of letting
  dateutil apply them; those parts are in the unknown list above.