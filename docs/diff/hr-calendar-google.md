# HR Calendar Google

## Scope

Odoo 20 `hr_calendar_google` is an auto-installed bridge over `hr_calendar` and
`google_calendar`. It extends the abstract `google.event.sync` so Google
"working location" events update the employee weekday work locations and never
become calendar events, and extends `res.users` with the weekly fetch and its
cron. The rewrite's storage already exists (`packages/pkg-db`); storage is not
behavior. This slice adds the pure behavior in
`packages/addon-hr-calendar-google`: one root entry point,
`packages/addon-hr-calendar-google/index.ts`, with `lib/` private. Tests import
only the root entry point. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-hr-calendar-google` sits in tier 4, above
`addon-hr` (tier 2) and `addon-calendar` (tier 3), matching the `hr_calendar`
and `google_calendar` dependencies on `hr` and `calendar`. The package imports
no other package: events are plain objects carrying the Google fields the addon
reads, and the `GoogleEvent` wrapper's set operations are not needed by these
functions.

Out of scope: the Google Calendar service calls and OAuth token handling
(`_fetch_week_gevents` request and `HTTPError` fallback), the `hr.work.location`
search/create and the employee write, the cron and its `ir.cron` data, views,
security, assets and translations.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; `addons/hr_calendar_google/` unless stated otherwise.

"Ported" means the pure body is in `addon-hr-calendar-google` and unit-tested;
it does not mean the ORM wiring is ported.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_pre_process_google_events` | `models/google_sync.py:10-15` | `partitionWorkingLocationEvents` | **Ported** as the filter and the non-empty guard: the working-location events are the ones Odoo syncs, and the employee sync itself (`env.user`, `_sync_employee_locations`) is caller-supplied. No Odoo test calls it directly; `tests/test_work_location_sync.py:96-99` reaches it through `_sync_google2odoo`. |
| `_get_skipped_google_events` | `models/google_sync.py:17-20` | `partitionWorkingLocationEvents` | **Ported**: Odoo appends the working-location events to the skipped set so they never become calendar events; those events are the working-location side of the partition. The base hook's own skipped events (`google_calendar/models/google_event_sync.py:263-265`) are another addon's behavior. |
| `_get_location_data` | `models/google_sync.py:22-31` | `getWorkingLocationData` | **Ported**: custom locations map to `other` with their label or `Custom`, home offices to `home`/`Home`, office locations to `office` with their label or `Office`, anything else to no data. Evidence: the payloads at `tests/test_work_location_sync.py:42-92`; there is no direct assertion. |
| `_sync_employee_locations` | `models/google_sync.py:33-68` | `planWorkingLocationSync`, `workLocationKey`, `dayFieldForDate` | **Ported** steps 1-3: group the events by `(location_type, name)` keeping first-seen order and dropping empty names, list the missing locations against the existing rows, then map every event start date to `{weekday}_location_id`, later events overwriting earlier ones. Step 4 (`employee_id.sudo().write`) is caller-supplied, and Odoo's name search is the caller's `existingLocations`. Evidence: `tests/test_work_location_sync.py:94-113` expects two created locations (`Home` already exists, `hr/data/hr_data.xml:81-91`) and Monday office, Tuesday home, Wednesday and Thursday custom. |
| `_fetch_week_gevents` | `models/res_users.py:15-45` | `normalizeLangWeekStart`, `computeWeekRange`, `buildWorkingLocationSearchParams` | **Ported** the week math: `int(week_start or '7') - 1`, the Python-modulo subtraction from today, the seven-day window and the `timeMin`/`timeMax`/`eventTypes`/`singleEvents` search parameters. The language lookup, service call, token and `HTTPError` logging are out of scope. No Odoo test covers it; cases derive from the source. |
| `cron_sync_working_locations` | `models/res_users.py:47-56` | — | **Out of scope**: cron, token search, per-user network fetch and ORM dispatch. |
| `ir.cron` record | `data/ir_cron_data.xml` | — | **Out of scope**: data/cron registration. |
| `hr.work.location` rows and the employee weekday fields | `hr/models/hr_work_location.py`, `hr/models/hr_employee.py:368-374` | `ExistingWorkLocation`, `DAYS`, `DayField` | **Storage/caller**: the default Home/Office/Other rows and the many2one values are database state; the port takes existing rows as input and returns location refs. |

## Verified versus unknown

**Verified** by `packages/addon-hr-calendar-google/tests/` (36 tests across
three files): the office and custom labels with their `Office`/`Custom`
defaults, the home office always named `Home`, an explicit null label, an
unknown type, a missing properties block, the partition order and empty sides,
the first-seen grouping with de-duplication and skipped nameless events, and
the start-date precedence with an offset datetime
(`google-working-location.test.ts`); the weekday field order, the Odoo test
plan with its two creates and four weekday mappings, an already existing
location, the same name under another type, a later group overwriting a
weekday, a datetime start, a missing start and non working-location events,
plus the location identity key (`employee-location-sync.test.ts`); the week
start normalization defaults and Odoo values, five week ranges (Monday and
Sunday starts, Sunday belonging to the previous Monday, Saturday, a month
boundary) and the search parameters (`week-range.test.ts`). Expected values
are transcribed from the Odoo source and the cited Odoo test; no differential
run against a live Odoo is included in this slice.

**Unknown**: the ORM compute/store wiring and recompute triggers; multi-record
loops; translations (labels are English in the port); `env.user` versus the
fetched user's employee; the `res.lang` lookup and its fallback; Google API
payload variability (Odoo assumes `workingLocationProperties` is present);
Python `datetime.fromisoformat`'s full grammar versus the date-prefix split;
timezone handling of the naive `now()` (only its date is used); access rights
around the sudo creates and writes.

## Intentional differences

- Odoo's `False` is `null`; records are plain refs and ids.
- `getWorkingLocationData` returns `null` for a missing
  `workingLocationProperties` or nested block where Odoo raises
  `AttributeError`/`KeyError`.
- Labels are the English msgids; Odoo's `env._` translations are UI/caller
  behavior.
- `planWorkingLocationSync` returns location refs instead of record ids
  because it does not create records: the caller creates `toCreate` and
  resolves the refs to ids for `updates`.

Evidence: `odoo-old/addons/hr_calendar_google/models/google_sync.py`,
`odoo-old/addons/hr_calendar_google/models/res_users.py`,
`odoo-old/addons/hr_calendar_google/tests/test_work_location_sync.py`,
`odoo-old/addons/hr_calendar_google/data/ir_cron_data.xml`,
`odoo-old/addons/hr/models/hr_employee_location.py:6`,
`odoo-old/addons/hr/models/hr_work_location.py`,
`odoo-old/addons/hr/data/hr_data.xml:81-91`,
`odoo-old/addons/google_calendar/utils/google_event.py`,
`odoo-old/addons/google_calendar/models/google_event_sync.py:259-265` and the
tests under `packages/addon-hr-calendar-google/tests/`.