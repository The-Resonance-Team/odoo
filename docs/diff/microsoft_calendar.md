# Microsoft Calendar sync

## Scope

Odoo 20 `microsoft_calendar` extends `calendar` and `microsoft_account` with two-way
synchronization between Odoo events/recurrences and Microsoft Outlook (Microsoft Graph).
This slice adds the pure/domain behavior of the addon in
`packages/addon-microsoft-calendar`: one root entry point,
`packages/addon-microsoft-calendar/index.ts`, with `lib/` private. Tests import
only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`: `addon-microsoft-calendar`
is in tier 4 (above `addon-calendar`, tier 3). The task requested deps respect
`addon-microsoft-account` and `addon-calendar`; `addon-microsoft-account` is not present
in this workspace (Odoo source depends on `microsoft_account` / `base_setup`), so no
workspace package dependency is declared on it. The package currently depends on
`@odoo/addon-mail` for shared types only, matching the existing addon package pattern.

Out of scope: ORM model wiring, HTTP/Graph API transport, token refresh/storage,
cron, post-commit hooks, controllers, wizard UI, views/assets/security/data/i18n,
and database searches/writes.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`,
`addons/microsoft_calendar/` unless stated otherwise.

"Ported" means the pure decision/body is in `addon-microsoft-calendar` and unit-tested;
it does not mean ORM wiring, recordsets, mail, transaction or network behavior are ported.

## Method mapping

### `utils/microsoft_event.py` (`MicrosoftEvent`)

| Odoo 20 method/behavior | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `__init__` / set container semantics | `:26-39` | none | **Out of scope**: immutable set container/plumbing. Port uses plain arrays/objects; callers keep set semantics. |
| `ids`, `microsoft_ids`, `uids` | `:71-86` | `getMicrosoftEventId`, `getMicrosoftEventIcalUid`, `getMicrosoftIds`, `getMicrosoftUids` | **Ported**: returns event id / iCalUId values. |
| `is_recurrence` | `:189-190` | `isRecurrence` | **Ported**: `type == 'seriesMaster'`. |
| `is_recurrent` | `:192-193` | `isRecurrent` | **Ported**: seriesMaster or has `seriesMasterId`. |
| `is_recurrent_not_master` | `:195-196` | `isRecurrentNotMaster` | **Ported**: has `seriesMasterId`. |
| `get_recurrence` | `:198-258` | `getRecurrence` | **Ported**: maps Graph recurrence pattern/range to Odoo recurrence values (type/end/interval/count/day/byday/until/month_by/weekdays/weekday). Empty recurrence returns `{}`. |
| `is_cancelled` | `:260-261` | `isCancelled` | **Ported**: `isCancelled` flag or removed marker. |
| `is_removed` | `:263-264` | `isRemoved` | **Ported**: `@removed.reason == 'deleted'`. |
| `is_recurrence_outlier` | `:266-267` | `isRecurrenceOutlier` | **Ported**: `type == 'exception'`. |
| `cancelled` | `:269-270` | `filterCancelledEvents` | **Ported**. |
| `_meta_odoo_id` / `odoo_id(s)` loading/matching | `:88-177`, `:272-304` | none / `getOrganizerEmailNormalized` helper only | **Out of scope**: DB matching/loading and metadata id lookup (Odoo implementation returns None / reads DB). Organizer email extraction helper is ported for pure decision support. |
| `owner_id` | `:141-165` | `resolveOwnerId`, `getOrganizerEmailNormalized` | **Partly ported**: organizer/self-vs-email resolution decision is ported; user lookup by email is caller input. |

### `utils/microsoft_calendar.py` (`MicrosoftCalendarService`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_check_full_sync_required` | `:96-100` | `isFullSyncRequired`, `FULL_SYNC_REQUIRED_CODES` | **Ported**: detects `fullSyncRequired`/`SyncStateNotFound`. |
| `is_authorized` | `:199-200` | `isMicrosoftServiceAuthorized` | **Ported**. |
| `_get_calendar_scope` | `:202-203` | `MICROSOFT_CALENDAR_SCOPE` | **Ported** constant. |
| HTTP request methods (`get_events`, insert/patch/delete/answer, delta/pagination) | `:41-197` | `computeSyncRangeWindow`, `MICROSOFT_ANSWER_ACTIONS` (constants/helpers only) | **Out of scope**: network transport and pagination. Range window and action constants ported as pure helpers. |

### `models/microsoft_sync.py` (`microsoft.calendar.sync`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `write` need_sync marking decision | `:71-83` | `computeNeedSyncMWrite`, `checkValuesToSync` | **Ported** for the pure need_sync_m marking decision. API write/delete orchestration is out of scope. |
| `create` stopped-sync forcing | `:119-123` | `computeCreateNeedSyncM` | **Ported**. Record creation and insert orchestration are out of scope. |
| `_sync_odoo2microsoft` classification | `:170-210` | `classifyOdoo2Microsoft` | **Ported** as classification (cancelled synced inactive, updated synced needing sync, new unsynced non-draft needing sync). API calls remain caller-side. |
| `_get_microsoft_sync_domain` / `_extend_microsoft_domain` | `:430-440` | `extendMicrosoftDomain` | **Ported**. |
| `_check_old_event_update_required` | `:381-403` | `checkOldEventUpdateRequired` | **Ported**. |
| `_microsoft_delete/_patch/_insert`, matching, recurrence sync, after_commit/token plumbing | remainder | none | **Out of scope / unknown**: DB/HTTP/transaction orchestration; not ported as runtime behavior. |

### `models/calendar_event.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_microsoft_synced_fields` | `:65-69` | `MICROSOFT_EVENT_SYNCED_FIELDS` | **Ported**. |
| `_check_microsoft_sync_status` | `:83-89` | `isMicrosoftCalendarConnected` | **Ported** (token + not stopped decision). |
| `_get_microsoft_sync_domain` | `:539-555` | `computeEventMicrosoftSyncDomain` | **Ported**. |
| `_check_organizer_validation_conditions` | `:468-480` | `shouldBlockOrganizerValidation` | **Ported** decision. |
| `_check_organizer_update_rule` | `:482-497` | `shouldBlockOrganizerUpdate` | **Ported** decision. |
| `_check_organizer_validation` | `:499-508` | `shouldBlockOrganizerSyncStoppedUpdate` | **Ported** decision. |
| `_is_match_timeslot` | `:564-568` | `isMatchTimeslot` | **Ported**. |
| `_check_recurrence_overlapping` | `:581-602` | `hasRecurrenceOverlapping` | **Ported** as conservative range/start overlap decision; caller supplies comparable ranges/starts. Marked **partial** for full Odoo interval semantics (month-based interval details remain ORM/context dependent). |
| `_microsoft_values` | `:604-760` | `computeMicrosoftEventValues` | **Ported** for core payload fields (subject/body/time/allday/location/online meeting/reminder/organizer/attendees/sensitivity/cancel/series master recurrence attachment). |
| `_microsoft_to_odoo_values` | `:320-403` | `computeOdooEventValuesFromMicrosoft` | **Ported** for core mapping (name/description/location/user/privacy/times/status/recurrency/follow_recurrence/videocall/ids). Timezone-normalized DB semantics remain caller responsibility. |
| `_odoo_attendee_commands_m` | `:433-488` | `computeAttendeeCommandsFromMicrosoft` | **Ported** command decisions on resolved inputs. Partner lookup/creation side effects are out of scope. |
| `_odoo_reminders_commands_m` | `:490-545` | `computeReminderCommandsFromMicrosoft`, `reminderSpec` | **Ported** command/spec decisions; alarm DB lookup is caller input. |
| `_get_attendee_status_o2m` | `:547-550` | `ATTENDEE_CONVERTER_O2M` (+ mapping logic in payload builder) | **Ported** mapping. |
| `_get_microsoft_update_item_order` / insertion block | `:794-818`, `:712-716` | `getMicrosoftUpdateItemOrder`, `isMicrosoftInsertionBlocked` | **Ported**. |
| Remaining event methods (create/write flows, forbid exceptions/messages, split/detach, attendee mail sending, recurrence master detail fetch) | remainder | none | **Out of scope / unknown**: ORM, mail, exceptions/UI policy side effects, API calls. |

### `models/calendar_recurrence_rule.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_microsoft_synced_fields` | `:100-102` | `MICROSOFT_RECURRENCE_SYNCED_FIELDS` | **Ported**. |
| `_microsoft_to_odoo_values` | `:237-248` | `computeOdooRecurrenceValuesFromMicrosoft` | **Ported** (delegates to `getRecurrence` + optional ids). |
| `_write_from_microsoft` / `_apply_recurrence` / `_cancel_microsoft` | remainder | none | **Out of scope / unknown**: ORM write/apply/cancel orchestration; rrule parse depends on base calendar implementation not present in this package. |

### `models/res_users.py` / `models/res_users_settings.py` / `models/res_config_settings.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_microsoft_sync_status` | `res_users.py:87-96` | `computeMicrosoftSyncStatus` | **Ported**. |
| `_get_fields_blacklist` | `res_users_settings.py:22-31` | `MICROSOFT_SETTINGS_FIELDS_BLACKLIST`, `computeSettingsFieldsBlacklist` | **Ported**. |
| Token refresh, sync cron, auth redirect, config fields, stop/restart/pause flows | remainder | none | **Out of scope**: runtime/HTTP/DB/settings UI. |

### Controllers / wizard / data / assets

| Odoo 20 area | Status and evidence |
| --- | --- |
| `controllers/main.py`, `controllers/microsoft_auth.py` | **Out of scope**: HTTP routes/auth callback. |
| `wizard/reset_account.py` | **Out of scope**: transient wizard/ORM action. |
| XML views/data/security/static tests | **Out of scope**. |

## Intentional differences / unknowns

- **Unknown (runtime parity):** Graph delta pagination, token refresh, post-commit execution, ORM transaction behavior, and mail side effects are not ported; only pure decision/value mapping is covered.
- **Intentional (deep module boundary):** package exposes a single root entry point; no `lib/` imports from outside and no controllers/ORM classes.
- **Intentional (dependency representation):** task dependency `addon-microsoft-account` is not a workspace package here, so it is recorded as an unmodeled workspace dependency (tier placement still respects calendar/microsoft-account ordering by being above tier 3).
- **Partial:** `hasRecurrenceOverlapping` uses supplied comparable ranges/starts; Odoo's original interval/month semantics are more specific and DB-contextual.
- **Partial:** Microsoft->Odoo datetime conversion is represented as JS `Date` values; Odoo ORM timezone/naive-datetime persistence semantics remain caller responsibility.
