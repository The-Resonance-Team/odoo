# Google Calendar sync

## Scope

Odoo 20 `google_calendar` extends `calendar` and `google_account` with two-way
synchronization between Odoo events, recurrences and calendars and Google
Calendar. This slice adds the pure behavior of the addon in
`packages/addon-google-calendar`: one root entry point,
`packages/addon-google-calendar/index.ts`, with `lib/` private. Tests import
only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-google-calendar` sits in tier 4, above
`addon-calendar` (tier 3) and `addon-mail` (tier 2). Its only package
dependency is `@odoo/addon-mail`, for the shared `Domain` and `CalendarDate`
types. `google_account` is not ported, so the OAuth and API transport it
provides are out of scope for this slice.

Out of scope: views, assets, the frontend, controller routing, security, data,
i18n, network calls, cron, post-commit hooks, ORM reads/writes/creates/
unlinks, the OAuth redirect and the Google API client.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`, `addons/google_calendar/` unless stated otherwise. Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-google-calendar` and unit-tested; it
does not mean the ORM wiring, recordsets, mail, transaction or network around
it are ported.

## Method mapping

### `utils/google_api_resource.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `__init__`, `__iter__`, `__add__`, `__contains__`, `__len__`, `__bool__`, `__getattr__`, `__repr__`, `ids`, `filter` | `:18-72` | none | **Out of scope**: the immutable set container is generic plumbing. The port takes plain arrays and keeps the meaningful set semantics (union by id, filtering) in the callers. |
| `_meta_odoo_id` | `:78-85` | `getMetaOdooId` | **Ported** in `google-event.ts`: shared properties first, private as fallback, unparsable values null. |
| `odoo_id`, `odoo_ids` | `:74-77`, `:87-97` | none | **Out of scope**: browse and metadata loading against the database. |
| `_get_model`, `_load_odoo_ids_from_db`, `_load_odoo_ids_from_metadata` | `:99-113` | none | **Out of scope**: ORM model access and searches. |

### `utils/google_event.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `rrule` | `:25-32` | `getEventRrule` | **Ported**: first recurrence item holding RRULE; a boolean (resolved ambiguity) or a missing list yields null. |
| `_meta_odoo_id` | `:34-41` | `getMetaOdooId` | **Ported** (see the base resource row). |
| `_load_odoo_ids_from_metadata` | `:43-55` | none | **Out of scope**: browse and duplicate matching against the database. |
| `owner` | `:57-88` | `resolveOwnerId` | **Ported** as the decision: an existing metadata owner, then the self creator, then the user found by normalized creator email. The user search and email normalization are inputs. Replayed from `test_invalid_owner_property` and `test_valid_owner_property` (test_sync_google2odoo.py:200-255). |
| `clear_type_ambiguity` | `:90-96` | `resolveTypeAmbiguity` | **Ported** as the decision; the google-id/metadata lookup of linked Odoo ids is the caller's. |
| `is_recurrence` | `:98-107` | `isRecurrence` | **Ported**: a resolved recurrence or a recurrence list with an actual RRULE. The ambiguity warning is not reproduced (a pure function only decides). |
| `is_recurrent` | `:109-111` | `isRecurrent` | **Ported**. |
| `is_cancelled` | `:112-113` | `isCancelled` | **Ported**. |
| `is_recurrence_follower` | `:115-116` | `isRecurrenceFollower` | **Ported** with structural dict equality (Python ignores key order). |
| `full_recurring_event_id` | `:118-151` | `fullRecurringEventId` | **Ported**: the regex reconstruction of `ID_RANGE_TIMESTAMP`, verified with the real id shapes of `test_recurrence_edit_specific_event` (test_sync_google2odoo.py:2113) and the backward-compatibility payload. |
| `cancelled` | `:153-154` | `filterCancelledEvents` | **Ported**. |
| `exists` | `:156-162` | none | **Out of scope**: database lookups. |
| `_is_type_ambiguous` | `:164-168` | `isTypeAmbiguous` | **Ported**: cancelled without a recurrence key. |
| `_get_model` | `:170-175` | none | **Out of scope**: ORM model selection. |
| `get_meeting_url` | `:177-181` | `getMeetingUrl` | **Ported**: the first video entry point URI. |
| `is_available` | `:183-184` | `isAvailable` | **Ported**: transparent means free. |
| `get_odoo_event` | `:186-190` | none | **Out of scope**: browse. |

### `utils/google_calendar.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_model`, `exists` | `:17-22` | none | **Out of scope**: ORM model and database lookups. |
| `get_deleted` | `:24-25` | `getDeletedCalendars` | **Ported**. |
| `get_primary` | `:27-28` | `getPrimaryCalendars` | **Ported**. |

### `models/calendar_event.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `MEET_ROUTE`, `guests_readonly`, `videocall_source` (`google_meet` selection) | `:19-25` | `MEET_ROUTE`, `computeVideocallSource`, values inputs | **Ported** for the constant and the source decision; the field definitions are schema and out of scope. |
| `_get_calendar_id_domain` | `:27-30` | none | **Gap**: the base calendar-id domain plus `is_import_pending = False` is not ported; the base domain has no port either. |
| `_compute_google_id` | `:32-43` | `computeEventGoogleId` | **Ported**: an existing id is never overridden, a missing one comes from the recurrence or stays null. |
| `_compute_videocall_source` | `:45-48` | `computeVideocallSource` | **Ported**: a Meet URL selects `google_meet`, otherwise the base compute applies (null). |
| `_compute_user_can_edit` | `:50-55` | `computeUserCanEdit` | **Ported**: reader and free/busy reader cannot edit. |
| `_get_google_synced_fields` | `:57-60` | `GOOGLE_SYNCED_FIELDS` | **Ported** as the exact field set. |
| `_restart_google_sync` | `:62-66` | none | **Out of scope**: search and write. |
| `create` | `:68-78` | none | **Gap** for the pure decisions inside the DML: recurrence creates get `need_sync=False`, and an `alarm_ids` create checks the sync limit. The create itself is out of scope. |
| `_check_values_to_sync` | `:80-85` | `checkValuesToSync` | **Ported**. |
| `_get_update_future_events_values` | `:87-91` | `computeUpdateFutureEventsValues` | **Ported**. |
| `_get_remove_sync_id_values` | `:93-97` | `computeRemoveSyncIdValues` | **Ported**. |
| `_get_archive_values` | `:99-102` | `computeArchiveValues` | **Ported**. |
| `write` | `:104-119` | helpers only | **Out of scope**: the write. Its pure pieces are ported separately (`computeNeedSyncWrite`, `planModifyEventPermission`, the alarm limit decision, the recurrence need_sync decision is a **Gap**). |
| `_check_alarm_ids_sync_limit` | `:121-129` | `shouldWarnAlarmIdsSyncLimit`, `ALARM_IDS_SYNC_LIMIT_MESSAGE` | **Ported** decision and message; the chatter log is the caller's. Replayed from test_sync_odoo2google_mail.py:27. |
| `_check_modify_event_permission` | `:131-147` | `planModifyEventPermission` | **Ported**: the sync-restart, skip-context, non-synchronizable and archiving bypasses, then the guests-readonly organizer check with the exact error message. Replayed from test_event_guest_modify_permission (test_sync_google2odoo.py:2307). |
| `_skip_send_mail_status_update` | `:149-154` | `skipSendMailStatusUpdate` | **Ported**. |
| `_get_sync_domain` | `:156-172` | `computeEventSyncDomain` | **Ported**: attended or writable-calendar events, organized, inside the +/- day range, without followed recurrence instances. Odoo passes the user id to `in`; the port uses the one-element list it means. |
| `_odoo_values` | `:174-253` | `computeGoogleEventTimes`, `computeOdooEventValues` | **Ported**: cancelled events only archive; time parsing (UTC dateTime, all-day 08:00/18:00 with the inclusive-end fallback); name fallback `summary` → related name → `(No title)`; sanitized description (sanitizer input); location, privacy, recurrence, meeting URL, free/busy, guests readonly; user assignment (Google owner, secondary calendar owner, explicit unset for new non-recurrent events); calendar assignment for non-primary or own events; google id for non-recurrences; follow flag for instances; start/stop only when changed. Replayed from `test_new_google_event` and `test_new_google_allday_event` (test_sync_google2odoo.py:133-198). |
| `_odoo_attendee_commands` | `:255-294` | `planAttendeeCommands` | **Ported**: update by raw-email match, create for self/known partners, link partners, fill empty partner names, unlink removed attendees except the current user. The raw-vs-normalized quirks are preserved (email normalization is supplied by the caller). Replayed from `test_attendee_state` (:1458) and `test_partner_order` (:2028). |
| `_odoo_reminders_commands` | `:296-346` | `planReminderCommands`, `selectReminderOverrides` | **Ported**: overrides, Google defaults or none; link an alarm with the same type and delay or plan its creation with the largest-unit name and Python's float formatting. The alarm search/create is the caller's. |
| `action_mass_archive` | `:348-358` | none | **Gap** for the archive-future-events decision (delete the whole recurrence when the base event is archived). The Google delete call is out of scope. |
| `_google_values` | `:360-441` | `computeGoogleEventValues` | **Ported**: all-day dates with an exclusive end, timed UTC dateTime with offset, first five alarms, sorted attendees with `needsAction` fallback, shared Odoo id, conference create/clear rules, visibility, transparency, cancelled status, foreign owner id and the no-organizer minimal private payload. Replayed from `test_event_creation`, `test_event_without_attendee_state`, `test_event_allday_creation`, `test_inactive_event`, `test_event_without_user`, `test_event_available_privacy`, `test_event_busy_privacy` (test_sync_odoo2google.py:47-820) and `test_videocall_location_generation` (:1152). |
| `_cancel` | `:443-450` | `planEventCancel` | **Ported** as the plan: the owner cancels, otherwise the current partner's attendee is declined. The writes are the caller's. |
| `_get_event_user` | `:452-456` | `getEventUser` | **Ported**: the organizer when they have a token, else the current user. |
| `_is_draft` | `:458-459` | input `isDraft` | **Input**: the stored draft flag is supplied. |
| `_get_event_owner` | `:461-463` | `getEventOwner` | **Ported**: the calendar owner when there is a calendar (possibly empty), else the organizer. |
| `_should_be_synced` | `:465-476` | `shouldBeSynced` | **Ported**. |
| `_check_private_event_conditions` | `:478-483` | `isPrivateEventBlockedForReader` | **Ported** for the Google branch (members-only hidden from readers); the base privacy decision is in addon-calendar. Replayed from test_google_access_roles.py. |
| `_before_calendar_cascade_unlink` | `:485-490` | `computeRemoveSyncIdValues` | **Out of scope**: the write. The values (`google_id: False`) are the ported helper. |
| `_creation_message` | `:492-494` | none | **Out of scope**: a translated message; addon-calendar already ports the base `computeCreationMessage` with the sync context. |

### `models/google_event_sync.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| fields `last_google_calendar_sync_path`, `active` | `:30-32` | `CalendarChangeInput.lastGoogleCalendarSyncPath`, inputs | **Out of scope** as schema; the path is an input of the calendar-change plan. |
| `write` | `:34-75` | `computeNeedSyncWrite`, `planCalendarChange` | **Partly ported**: the need_sync marking and the calendar-change decision. The API calls after the write are out of scope. |
| `unlink` | `:77-94` | none | **Out of scope**: archive instead of unlink. |
| `_handle_calendar_change` | `:96-113` | `planCalendarChange` | **Ported**: remember the source calendar when moving inside the owner's synced calendars, else delete on Google and re-sync under the new owner while sync is active. |
| `create` | `:115-140` | none | **Gap** for the pure value filtering (a new record for a user whose sync is stopped gets `need_sync=False`) and the insert dispatch. The all-day edge case is ported below. |
| `_handle_allday_recurrences_edge_case` | `:142-152` | `planAlldayRecurrencesEdgeCase` | **Ported**: returns the ids to desync. Replayed from `test_allday_duplicated_first_event_in_recurrence` (test_sync_odoo2google.py:880). |
| `_get_post_sync_values` | `:154-160` | `getPostSyncValues` | **Ported**. |
| `_sync_odoo2google` | `:162-195` | `classifyOdoo2Google` | **Ported** as the classification (archived pending records deleted, linked updated, unlinked non-draft inserted); the API calls are out of scope. Replayed from `test_inactive_event` and `test_synced_inactive_event` (test_sync_odoo2google.py:220-247). |
| `_cancel` | `:196-199` | none | **Out of scope**: write and unlink. |
| `_sync_google2odoo` | `:201-257` | `shouldApplyGoogleUpdate` | **Partly ported**: the last-updated-wins comparison. The create/update split and the rescheduled-event cleanup are ORM behavior. |
| `_pre_process_google_events` | `:259-261` | none | **Out of scope**: extension hook. |
| `_get_skipped_google_events` | `:263-265` | none | **Out of scope**: extension hook. |
| `_google_error_handling` | `:267-315` | `isHandledGoogleError`, `computeGoogleSyncErrorReason` | **Partly ported**: the handled statuses and the reason message (the forbidden-non-organizer case and Google's explanation, with Python's None rendering). Logging and chatter are the caller's. |
| `_google_delete` | `:317-332` | none | **Out of scope**: API call and post-commit write. |
| `_google_patch` | `:334-348` | none | **Out of scope**: API call. Its `send_updates` and error handling decisions are covered by `shouldSyncRecurrence`-style inputs, the error reason port and the caller. |
| `_google_move` | `:350-380` | none | **Out of scope**: API call; the 404 fallback deletes the event from Google. |
| `_need_video_call` | `:382-388` | none | **Out of scope**: always true by default, overridden elsewhere. |
| `_google_insert` | `:390-403` | none | **Out of scope**: API call. The `send_updates` and post-sync write decisions are inputs of the ported value functions. |
| `_get_records_to_sync` | `:405-434` | `computeRecordsToSyncDomain` | **Ported**: access guard, primary vs secondary calendar, pending clause for incremental syncs, 200 limit is the caller's. |
| `_check_any_records_to_sync` | `:436-441` | `computeAnyRecordsToSyncDomain` | **Ported**. |
| `_write_from_google` | `:443-445` | none | **Out of scope**: write. |
| `_create_from_google` | `:447-449` | none | **Out of scope**: create with context. |
| `_get_sync_partner` | `:451-459` | none | **Gap**: email normalization and `_partner_find_from_emails_single` belong to the mail layer; the ordering by the Google email order is not ported. |
| `_odoo_values` (abstract) | `:461-466` | `computeOdooEventValues` | **Ported** in the concrete calendar event. |
| `_get_event_user` (abstract) | `:468-474` | `getEventUser` | **Ported** in the concrete calendar event. |
| `_get_event_owner` (abstract) | `:476-481` | `getEventOwner` | **Ported** in the concrete calendar event. |
| `_should_be_synced` (abstract) | `:483-485` | `shouldBeSynced` | **Ported** in the concrete calendar event. |
| `_get_google_calendar_path` | `:487-491` | `getGoogleCalendarPath` | **Ported**: the calendar path (possibly null) or 'primary'. |
| `_is_draft` | `:493-495` | input `isDraft` | **Input**; the recurrence override is ORM. |

### `models/calendar_recurrence_rule.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_apply_recurrence` | `:20-50` | none | **Out of scope**: ORM copy/create, Google delete and event creation. The google-id invalidation is part of the DML plan. |
| `_get_event_google_id` | `:52-65` | `getEventGoogleId` | **Ported**: compact UTC timestamp for timed instances, date for all-day ones. Replayed from `test_recurrence_write_with_outliers` (test_sync_google2odoo.py:809) and `test_recurrence_name_updated` (:765). |
| `_write_events` | `:67-71` | `computeRecurrenceWriteValues` | **Ported** as the values decision: google id dropped, need_sync false. |
| `_cancel` | `:73-75` | none | **Out of scope**: cascade cancel. |
| `_get_google_synced_fields` | `:77-79` | `RECURRENCE_GOOGLE_SYNCED_FIELDS` | **Ported**. |
| `_restart_google_sync` | `:81-84` | none | **Out of scope**: search and write. |
| `_write_from_google` | `:86-172` | `planRecurrenceWrite`, `planRecurrenceAttendeeUpdates` | **Partly ported**: the attendee state/create/remove plan, the time-change recreate decision and the non-time write values with the RRULE reapply flag. The archive/unlink/base-event rewrite and the `_apply_recurrence` calls are out of scope. |
| `_create_from_google` | `:174-202` | none | **Out of scope**: ORM create and recurrence application. |
| `_get_sync_domain` | `:204-210` | `computeRecurrenceSyncDomain` | **Ported**. |
| `_odoo_values` | `:212-217` | `computeRecurrenceOdooValues` | **Ported**. |
| `_google_values` | `:219-244` | `computeRecurrenceGoogleValues`, `transformRruleForGoogle` | **Ported**: DTSTART removal, single Z on UNTIL, RRULE prefix, timezone on timed recurrences, extended properties shared/private. Replayed from `test_recurrence_until_utc_boundary_negative_timezone` (test_sync_google2odoo.py:2690) and `test_event_until_utc` (test_sync_odoo2google.py:491). The empty first event returns an empty payload in the caller. |
| `_get_event_user` | `:246-251` | none | **Out of scope**: first-event recordset. |
| `_get_event_owner` | `:253-258` | none | **Out of scope**: first-event recordset. |
| `_should_be_synced` | `:260-269` | `shouldSyncRecurrence` | **Ported**. |
| `_before_calendar_cascade_unlink` | `:271-276` | none | **Out of scope**: write. |

### `models/calendar_calendar.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `GOOGLE_TO_ODOO_ACCESS_ROLE` | `:16-23` | `GOOGLE_TO_ODOO_ACCESS_ROLE` | **Ported**. |
| `_get_default_calendar_user_values` | `:29-32` | `computeDefaultCalendarUserValues` | **Ported**: sync enabled with a token. |
| `_google_values` | `:47-52` | `computeCalendarGoogleValues` | **Ported**: the name → summary map. |
| `_google_patch_values` | `:54-55` | `computeCalendarGooglePatchValues` | **Ported**: display name as summaryOverride. |
| `write` | `:57-70` | `computeNeedSyncWrite` | **Partly ported**: the need_sync marking is the generic helper; the patch call is out of scope. |
| `unlink` | `:72-76` | none | **Out of scope**: write and unlink. |
| `create` | `:78-85` | `computeCalendarSyncAction` | **Partly ported**: the insert decision; the create and API call are out of scope. |
| `_sync_calendars_google2odoo` | `:87-123` | `classifyCalendarsGoogle2Odoo` | **Ported** as the sets (primary, new, updated, deleted). The creates/writes/unlinks are out of scope. |
| `_sync_calendars_odoo2google` | `:125-137` | `computeCalendarSyncAction` | **Ported** as the action decision (insert by owner, patch, never delete). The API calls are out of scope. |
| `_odoo_values` | `:139-170` | `computeCalendarOdooValues` | **Ported**: access role with second-owner demotion, membership update/create values, name, google id, members-only default privacy and the import-pending flag. |
| `_get_odoo_access_role` | `:172-190` | `getOdooAccessRole` | **Ported**: primary or data owner is owner, else the mapping. Replayed from test_google_access_roles.py. |
| `_google_calendar_patch` | `:192-211` | none | **Out of scope**: API call. The owner/calendar-list branch is a transport choice. |
| `_google_calendar_insert` | `:213-226` | none | **Out of scope**: API call and write. |
| `_google_error_handling` | `:228-234` | none | **Out of scope**: logging. |
| `_get_sync_domain` | `:236-238` | `computeCalendarSyncDomain` | **Ported**. |
| `_restart_google_sync` | `:240-242` | none | **Out of scope**: search and write. |
| `get_google_path` | `:244-250` | `getGooglePath`, `quoteGoogleCalendarId` | **Ported**: primary, Python-quoted google id, or null. Replayed from test_multi_calendar_sync.py:16-33. |
| `_get_public_writable_fields` | `:252-256` | `getPublicWritableFields` | **Ported**. |

### `models/calendar_user.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| access role selection, sync fields, filter fields | `:8-17` | inputs | **Out of scope** as schema; the roles are inputs of the access decisions. |
| `create` | `:20-24` | `computeCalendarUserCreateValues` | **Ported** as the values decision (primary defaults sync on). |
| `write` | `:26-33` | `planCalendarUserWrite` | **Ported** as the decision (enabling sync clears pending import); the write is out of scope. |
| `_get_writeable_fields` | `:35-37` | `getCalendarUserWritableFields` | **Ported**. |
| `_compute_filters` | `:39-45` | `computeCalendarUserFilters` | **Ported**: enabling sync shows and checks the filter. |

### `models/calendar_attendee.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `do_tentative`, `do_accept`, `do_decline` | `:11-27` | none | **Partly ported**: the response state and message are in addon-calendar; the Google sync after the response is `planAttendeeEventSync`. |
| `_sync_event` | `:30-37` | `planAttendeeEventSync` | **Ported** as the dispatch plan: linked events grouped by foreign organizer, the rest synced by the current user. The API calls and `with_user` are the caller's. |

### `models/res_users.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| token-related fields | `:20-25` | inputs | **Out of scope** as schema; the values are inputs of the ported decisions. |
| `_compute_calendar_ids` | `:27-31` | `computeWritableCalendarIds` | **Ported**: pending imports are hidden from writable calendars. |
| `_get_google_calendar_token` | `:32-36` | `shouldRefreshGoogleToken` | **Partly ported**: the refresh decision; the token refresh itself is out of scope. |
| `_get_google_sync_status` | `:38-47` | `computeGoogleSyncStatus` | **Ported**: paused, active with token, stopped, default active. |
| `_check_pending_odoo_records` | `:49-55` | `checkPendingOdooRecords` | **Ported** as the gate; the two pending searches are inputs. |
| `_sync_calendars_request` | `:57-81` | none | **Out of scope**: API request, lock, token, sync token store. The status guard is covered by `computeGoogleSyncStatus`. |
| `_sync_google_calendars` | `:83-93` | `classifyCalendarsGoogle2Odoo`, `computeCalendarSyncAction` | **Partly ported**: both pure sets/actions; the orchestration is out of scope. |
| `_sync_google_events` | `:95-180` | none | **Gap**: the full orchestration. Its pure pieces are ported separately: the birthday filter, the recurrence/event split via `isRecurrence`, the fake-cancelled filtering (still active elsewhere), the last-updated-wins decision, the records-to-sync domains and the pause status. |
| `_sync_google_calendar_filter_remote_events` | `:182-186` | `filterRemoteEvents` | **Ported**: birthday events are ignored. |
| `_sync_request` | `:188-213` | none | **Out of scope**: API call, lock and sync token store. `full_sync = not sync_token` is reflected by the `fullSync` input. |
| `_sync_all_google_calendar` | `:215-229` | none | **Out of scope**: cron, commit and rollback. |
| `is_google_calendar_synced` | `:233-238` | `isGoogleCalendarSynced` | **Ported**. |
| `stop_google_synchronization` | `:240-252` | `planStopSynchronization` | **Partly ported**: the calendars to unlink; the token and sync-token writes are out of scope. Replayed from test_multi_calendar_sync.py:44. |
| `restart_google_synchronization` | `:254-258` | none | **Out of scope**: writes and restart hooks. |
| `unpause_google_synchronization`, `pause_google_synchronization` | `:260-265` | input `isPaused` | **Out of scope**: config parameter writes; the flag is an input. |
| `_has_setup_credentials` | `:267-273` | `computeCalendarCredentials` | **Ported**: a client id and secret. |
| `check_calendar_credentials` | `:275-279` | `computeCalendarCredentials` | **Ported** as the credential decision; the result dict is the caller's. |
| `get_calendar_sync_email` | `:281-282` | none | **Gap**: the Google account email fallback is trivial but not ported. |
| `check_synchronization_status` | `:284-293` | `computeGoogleCalendarSynchronizationStatus` | **Ported**: missing credentials, active without refresh token reported stopped. |
| `_has_any_active_synchronization` | `:295-307` | `hasAnyActiveSynchronization` | **Ported**. |

### `models/res_users_settings.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Google fields | `:19-24` | inputs | **Out of scope** as schema; the values are inputs and outputs of the ported decisions. |
| `_get_fields_blacklist` | `:27-37` | `computeSettingsFieldsBlacklist`, `GOOGLE_SETTINGS_FIELDS_BLACKLIST` | **Ported**. |
| `_set_google_auth_tokens` | `:39-45` | `computeGoogleAuthTokenValues` | **Ported** as the values: tokens, now + ttl validity, account email only with an access token. The account email lookup is a network call, supplied by the caller. |
| `_google_calendar_authenticated` | `:47-49` | `isGoogleCalendarAuthenticated` | **Ported**. |
| `_is_google_calendar_valid` | `:51-53` | `isGoogleCalendarValid` | **Ported**: valid at least one minute ahead. |
| `_refresh_google_calendar_token` | `:55-74` | none | **Out of scope**: network refresh, rollback/commit and the UserError message. |
| `_get_email_from_google` | `:76-86` | none | **Out of scope**: HTTP request. |

### Other model and utility files

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `google_sync.after_commit` | `google_sync.py:24-51` | none | **Out of scope**: transaction post-commit hook. |
| `google_calendar_token` | `google_sync.py:54-56` | none | **Out of scope**: token context manager. |
| `GoogleSync` fields and abstract methods | `google_sync.py:59-95` | none | **Out of scope** as schema/contracts; the concrete decisions are ported on the event models. |
| `GoogleSync._from_google_ids` | `google_sync.py:39-43` | `computeFromGoogleIdsDomain` | **Ported** as the domain; an empty list browses nothing. |
| `AlarmManager._get_notify_alert_extra_conditions` | `calendar_alarm_manager.py:9-14` | none | **Out of scope**: SQL condition (skip email alarms for events with a Google id). |
| `res.config.settings` Google fields | `res_config_settings.py:8-14` | inputs | **Out of scope**: settings storage. The parameter keys are inputs of the ported functions (`dayRange`, `isPaused`, `disableAutoVideocallLink`, credentials). |
| `requires_auth_token` | `google_calendar_service.py:17-23` | none | **Out of scope**: transport guard. |
| `InvalidSyncToken`, `CalendarNotFound` | `google_calendar_service.py:25-30` | none | **Out of scope**: transport exceptions; the 410 decision is a gap below. |
| `get_calendars`, `insert_calendar`, `patch_calendar`, `patch_calendar_list_entry` | `google_calendar_service.py:39-79` | none | **Out of scope**: API calls and URL building. |
| `get_events` | `google_calendar_service.py:82-127` | `computeFullSyncTimeRange` | **Partly ported**: the full-sync time range. The URL, pagination and API call are out of scope. |
| `_do_request_with_error_handling` | `google_calendar_service.py:129-136` | none | **Gap**: the 410 `fullSyncRequired` to `InvalidSyncToken` decision is not ported (the exception type belongs to the transport). |
| `_fetch_paginated_items` | `google_calendar_service.py:138-152` | none | **Out of scope**: HTTP pagination. |
| `insert`, `patch`, `move`, `delete` | `google_calendar_service.py:154-201` | none | **Out of scope**: API calls. The send-updates/conference URL parameters and the 410/403 delete tolerance are transport decisions. |
| `is_authorized` | `google_calendar_service.py:205-206` | `isGoogleServiceAuthorized` | **Ported**. |
| `_get_calendar_scope` | `google_calendar_service.py:208-210` | `getCalendarScope` | **Ported** for read-write and read-only. |
| `_google_authentication_url` | `google_calendar_service.py:212-227` | `computeGoogleAuthState` | **Ported** for the state payload; the authorize URL is transport. |
| `_can_authorize_google` | `google_calendar_service.py:229-230` | none | **Out of scope**: access group check, an input. |
| `google_calendar_sync_data` | `controllers/main.py:17-73` | `computeSyncDataStatus` | **Partly ported**: the status decision. The HTTP route, URLs and action ids are out of scope. |
| `GoogleCalendarAuth._post_google_auth_success_hook` | `controllers/google_auth.py:8-11` | none | **Out of scope**: request environment write. |
| `google.calendar.account.reset.reset_account` | `wizard/reset_account.py:15-35` | `computeResetAccountEventDomain`, `computeResetAccountRecurrenceDomain` | **Partly ported**: both search domains. The detach/unlink plan and the synchronization stop are out of scope. |
| data, security, views, static assets, i18n | `data/`, `security/`, `views/`, `static/`, `i18n/` | none | **Out of scope**: XML data, ACLs, views, frontend and translations. |

## Verified versus unknown

**Verified** by `packages/addon-google-calendar/tests/` (172 tests across 15
files): Google event value semantics (RRULE extraction, ambiguity resolution,
recurrence/follower flags, full recurring ids, meeting URL, availability,
metadata ids, owner resolution); event google ids for timed and all-day
instances; Google event to Odoo values (time conversion, name fallback,
sanitizer, owner/calendar assignment, follow flag, changed start/stop);
attendee and reminder command planning with the preserved raw-vs-normalized
quirks and Python float names; Odoo event to Google payload (timed/all-day
shapes, five alarms, sorted attendees, visibility/transparency/status,
conference rules, owner property and the pruned no-organizer payload);
synchronization decisions (need_sync marking, calendar change plan, all-day
recurrence edge case, Odoo→Google classification, last-updated-wins);
permission and cancellation plans; recurrence payload transforms, write and
attendee plans; synchronization search domains; calendar access roles,
import values and paths; calendar user values; user sync status, token
validity, stop plan and remote filters; the sync-data status and OAuth scope.
Expected values are transcribed from the Odoo source and the cited Odoo
tests; no differential run against a live Odoo or Google Calendar is included.

**Unknown**: the exact `tools.email_normalize` behavior (the caller supplies
normalized emails), `tools.html_sanitize` (the caller supplies the
sanitizer), the `_get_sync_partner` partner search, Odoo datetime
microseconds (the port keeps milliseconds), recordset ordering in the
multi-record Odoo loops (the port takes single values or preserves input
order), the RRULE object equality used to decide a recurrence rewrite (the
caller compares the rules), Google API pagination and sync tokens, the OAuth
flow, mail/chatter effects, and access groups.

## Intentional differences

- Odoo's `False` is `null` (dates, datetimes, strings, selection values,
  emails); ids are plain numbers.
- Recordsets are single values or arrays: the caller loops, and set operations
  keep the input order.
- Odoo command tuples are typed objects (`{op: 'update', ...}`) with the same
  order and the same duplicate behavior.
- Email normalization and HTML sanitization are caller-supplied functions;
  the port uses the raw and normalized values it is given.
- `computeEventSyncDomain` passes the user id as a one-element list where
  Odoo passes the integer to `in`.
- Prefix domains are flattened but semantically identical to Odoo's
  `Domain` composition.
- Python number formatting for generated alarm names is reproduced (`1.0
  Hours`), while the stored integer duration is the numeric value.

Evidence: `odoo-old/addons/google_calendar/` (the files cited per row),
`odoo-old/addons/google_calendar/tests/` (`test_sync_common.py`,
`test_sync_google2odoo.py`, `test_sync_odoo2google.py`,
`test_sync_odoo2google_mail.py`, `test_multi_calendar_sync.py`,
`test_sync_calendars_google2odoo.py`, `test_sync_calendars_odoo2google.py`,
`test_google_access_roles.py`) and the tests under
`packages/addon-google-calendar/tests/`.