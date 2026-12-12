# Calendar event core

## Scope

Odoo 20 `calendar` extends `mail.thread` and `mail.activity.mixin` with
`calendar.event`, a model whose computes mix pure value decisions with
access rules, mail, video calls and recurrence management. The rewrite's
storage already exists (`packages/pkg-db`); storage is not behavior. This
slice adds the pure behavior of `calendar_event.py` in
`packages/addon-calendar`: one root entry point,
`packages/addon-calendar/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-calendar` sits in tier 3, above
`addon-mail` (tier 2), matching the `calendar` manifest dependency on
`mail`. The package imports `@odoo/addon-mail` for the shared
`CalendarDate` type only; no runtime mail helper is needed by these pure
functions.

Out of scope: views, assets, the frontend, controllers, data and ORM/DML,
`calendar_attendee`, `calendar_recurrence`, `calendar_alarm` and the other
`calendar_event.py` methods (recurrence, video calls, iCal, read groups,
fetch query, attendee values, alarm setup, activity sync, create/write/unlink).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; `addons/calendar/models/calendar_event.py` unless stated
otherwise.

"Ported" means the pure body is in `addon-calendar` and unit-tested; it does
not mean the ORM wiring is ported.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `get_weekday_occurence` | `calendar_event.py:80-93` | `getWeekdayOccurrence` | **Ported**: `ceil(day / 7)`, with the fourth and fifth occurrence mapped to -1 (last). Evidence: the docstring examples `date(2019, 12, 17) -> 3` and `date(2019, 12, 25) -> -1`; calendar ships no test for it. |
| `_compute_alarm_ids` | `calendar_event.py:381-388` | `computeAlarmIds` | **Ported**: a user-chosen alarm (stored `_origin` different from the default) is kept, otherwise the default alarm is linked for a timed event and none for an all-day event. The default alarm record (`calendar.alarm_notif_1`, `data/calendar_data.xml:4`) and many2many commands are the caller's. No Odoo test covers the compute; cases derive from the source. |
| `_compute_dates` | `calendar_event.py:506-519` | `computeEventDates` | **Ported**: an all-day event with both datetimes sets `start_date`/`stop_date` to their UTC dates, anything else clears both. Evidence: `tests/test_calendar.py:86-99` (`test_event_allday`) and `:453-469` (`test_event_duplication_allday`). |
| `_compute_duration` | `calendar_event.py:521-524` | `computeEventDuration` | **Ported** through `_get_duration`. |
| `_get_duration` | `calendar_event.py:2140-2145` | `computeEventDuration` | **Ported**: hours between start and stop, `round(duration, 2)` (Python half-to-even on the exact binary value), 0 when a bound is missing. Evidence: `tests/test_event_recurrence.py:231-275` asserts `duration == [1, 1]` across DST changes; `tests/test_calendar_recurrent_event_case2.py:15-42` passes an explicit duration. |
| `_compute_stop` | `calendar_event.py:543-559` | `computeEventStop` | **Ported**: start plus `round((duration or 1.0) * 60)` minutes, an all-day event ending one second earlier. The `remove_to_compute` cache manipulation is ORM behavior (caller). No direct Odoo test; forms create events from a duration (`tests/test_access_rights.py:367-390`). |
| `_inverse_dates` | `calendar_event.py:574-607` | `planDateInverse` | **Ported** as the write plan: for an all-day event, both dates rewrite `start`/`stop` at 8:00/18:00, otherwise the date fields are written from the mixed sources. Evidence: `tests/test_calendar.py:86-99` (start/stop become 08:00/18:00) and `tests/test_attendees.py:167-187` (`test_push_meeting_start`). |
| `_check_private_event_conditions` | `calendar_event.py:1132-1161` | `checkPrivateEventConditions` | **Ported**: public; confidential for internal users; organizer, creator or attendee; calendar owner; the members-only writer/owner branch. `effective_privacy` and the calendar role are inputs (`calendar.user.access_role` has owner/writer only). Evidence: `tests/test_access_rights.py:45-90` (`test_privacy`: raoul reads `Busy`, george as attendee and john as organizer read the name) and `:351-359` (direct call expecting true). |
| `_compute_display_name` | `calendar_event.py:1163-1168` | `computeEventDisplayName` | **Ported**: a hidden event displays `Busy`, a visible one its `name` (the base display name for `calendar.event`). Evidence: `tests/test_access_rights.py:45-90`. |
| Field values, defaults, `privacy_placeholder`, `effective_privacy`, `user_can_edit`, attendee counts, recurrence fields, `display_time`, Google URL, video call fields | `calendar_event.py` (various) | — | **Out of scope**: ORM computes that read context, groups, mail or other models, and formatting (`_get_display_time`, `get_formatted_date_and_time`). |
| `create`, `write`, `unlink`, `copy`, `_fetch_query`, `_read_group`, message and activity methods, recurrence and alarm setup, iCal | `calendar_event.py` (various) | — | **Out of scope**: ORM/DML, access rules, mail, controllers and the frontend. |
| `_check_closing_date`, `_check_organizer_validation_conditions`, `get_default_duration`, `_get_public_fields`, `_get_valid_event_domain`, `_get_today_domain`, `_onchange_date` | `calendar_event.py` (various) | — | **Gap**: pure enough to port later, not in this slice; the constraints, default duration, public-field filtering, search domains and date onchange are not yet mapped function by function. |

## Verified versus unknown

**Verified** by `packages/addon-calendar/tests/` (31 tests across four files):
the weekday occurrence 1..3 and the -1 mapping (`weekday-occurrence.test.ts`);
the all-day dates and their clearing, the two-decimal duration with Python's
half-to-even rounding (including 0.125 -> 0.12, 0.375 -> 0.38 and
2.675 -> 2.67), the zero duration without bounds, the stop from a duration
with the one-hour fallback and half-to-even minutes, the all-day one-second
shortening, and the three inverse-date plans (`event-dates.test.ts`); the
privacy branches for public, private, confidential, members-only, organizer,
creator, attendee and calendar owner (`event-display-name.test.ts`); the
default alarm link, the all-day and missing-default clears, and the kept
user-chosen alarms (`event-alarm.test.ts`). Expected values are transcribed
from the Odoo source and the cited Odoo tests; no differential run against a
live Odoo is included in this slice.

**Unknown**: the ORM compute/store/`depends` wiring and recompute triggers;
multi-record recordsets (Odoo loops per record, the port takes one);
`_origin` semantics of the many2many (the caller supplies the stored ids);
`effective_privacy` itself (it falls back to the calendar and user defaults,
not ported); `_is_internal()` and the access groups (inputs); translations
(`Busy` is English in the port); the ACL rules that hide private fields, which
are separate from the display-name compute; `fields.Datetime.from_string`
on strings with timezones; the all-day convention that `start`/`stop` are not
UTC; the default alarm record's existence; `_get_display_time` formatting and
locale.

## Intentional differences

- Odoo's `False` is `null` (dates, datetimes, strings, selection values);
  ids are plain numbers.
- Recordsets are single values: the caller loops, and recordset equality in
  `_compute_alarm_ids` is modeled on ids.
- `planDateInverse` leaves a key out when Odoo would raise on a missing date
  and datetime; Odoo's `AttributeError` on `False.replace(...)` is not
  reproduced.
- `computeEventStop` returns `null` for a missing start where Odoo would
  raise on an all-day event (`False - timedelta`).
- Naive UTC datetimes are `Date` objects and dates are `YYYY-MM-DD`
  `CalendarDate` strings (the repo convention).

Evidence: `odoo-old/addons/calendar/models/calendar_event.py`,
`odoo-old/addons/calendar/models/calendar_user.py:25-28`,
`odoo-old/addons/calendar/data/calendar_data.xml:4`,
`odoo-old/addons/calendar/tests/test_access_rights.py`,
`odoo-old/addons/calendar/tests/test_attendees.py`,
`odoo-old/addons/calendar/tests/test_calendar.py`,
`odoo-old/addons/calendar/tests/test_calendar_recurrent_event_case2.py`,
`odoo-old/addons/calendar/tests/test_event_recurrence.py`
and the tests under `packages/addon-calendar/tests/`.
