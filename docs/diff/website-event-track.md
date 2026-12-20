# Website event track

## Scope

Odoo 20 `website_event_track` ("Advanced Events") extends the website event with
tracks (talks), speakers, an agenda, a proposal form, a location display and a
PWA. The rewrite adds `packages/addon-website-event-track`: one root entry
point, `packages/addon-website-event-track/index.ts`, with `lib/` private.
Tests import only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-website-event-track` sits in tier 4, above `addon-event` (tier 3), whose
`EventDomain` leaf type it reuses for its domain builders. The Odoo manifest
depends on `website_event`; that package is not in this checkout, so the
website-event helpers it would supply are caller-supplied here.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_event_track/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-website-event-track` and unit-tested;
it does not mean the ORM wiring, views, data, controllers or DML around it are
ported. A recordset is one value in the port: the caller loops. Searches,
writes, subqueries, mail sending and HTTP rendering stay with the caller, and
the ledger says so per row.

Out of scope: the manifest, views, data, security, i18n, static assets and
tours, the HTTP routes, the website page editor, the `vobject` serializer and
image processing.

## Method mapping

### `event.track` (`models/event_track.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and related fields | `47-176` | none | **Out of scope**: storage and related-field plumbing. |
| `_get_default_stage_id` | `42-45` | `defaultStageId` | **Ported**: the first stage of the model order, false without one. Evidence: `tests/track-stage.test.ts`. |
| `_compute_website_url` | `178-183` | `computeTrackWebsiteUrl` | **Ported** for the override: a saved track is `/event/<event slug>/track/<track slug>`; the super mixin value is the `current` input. Evidence: `tests/track-urls.test.ts`. |
| `_compute_kanban_state_label` | `187-196` | `computeKanbanStateLabel` | **Ported**: normal/blocked/else legend. Evidence: `tests/track-stage.test.ts`. |
| `_compute_partner_name`, `_compute_partner_email`, `_compute_partner_phone`, `_compute_partner_function` | `199-230` | `computePartnerName`, `computePartnerEmail`, `computePartnerPhone`, `computePartnerFunction` | **Ported**: the partner value fills an empty field, a user value wins. Evidence: `tests/speaker.test.ts` mirrors `tests/test_track_internals.py` `test_track_partner_sync`. |
| `_compute_partner_biography` | `217-224` | `computePartnerBiography` | **Ported**: an empty biography takes the partner website description, and a void-HTML one is replaced when the partner has content. Evidence: `tests/speaker.test.ts`. |
| `_compute_partner_company_name` | `232-237` | `computePartnerCompanyName` | **Ported**: company name for a company, else the parent company when empty. Evidence: `tests/speaker.test.ts`. |
| `_compute_partner_tag_line` | `240-262` | `computePartnerTagLine` | **Ported**: the four English msgid combinations. Translations are not ported. Evidence: `tests/speaker.test.ts`. |
| `_compute_partner_image` | `264-270` | `computePartnerImage` | **Ported**: `image_256` when empty. Evidence: `tests/speaker.test.ts`. |
| `_compute_contact_email`, `_compute_contact_phone` | `272-283` | `computeContactEmail`, `computeContactPhone` | **Ported**: unlike the speaker fields these always follow the partner when set. Evidence: `tests/speaker.test.ts`. |
| `_compute_date` | `286-293` | `computeTrackDate` | **Ported**: end minus duration hours, false without end. Evidence: `tests/track-time.test.ts`. |
| `_inverse_date` | `295-298` | `inverseTrackDate` | **Ported**: duration in hours when both dates exist. Evidence: `tests/track-time.test.ts`. |
| `_compute_end_date` | `300-307` | `computeTrackEndDate` | **Ported**: start plus duration hours. Evidence: `tests/track-time.test.ts`. |
| `_inverse_end_date` | `309-313` | `inverseTrackEndDate` | **Ported**. Evidence: `tests/track-time.test.ts`. |
| the create-time resolution of `date`/`date_end`/`duration` | `455-476` (test) | `planTrackDateValues` | **Ported** as the resolution Odoo's `test_track_duration` observes: explicit start and end win and recompute duration, otherwise the missing date is computed with the duration default 0.5 (False is 0). ORM compute scheduling is the caller's. Evidence: `tests/track-time.test.ts` transcribes the whole table of `tests/test_track_internals.py:23-93`. |
| `_compute_website_image_url` | `316-321` | `computeWebsiteImageUrl` | **Ported**: the website image url when set, else the parity default; `website.image_url` is the caller's. Evidence: `tests/track-urls.test.ts`. |
| `_compute_is_reminder_on` | `326-364` | `computeIsReminderOn` | **Ported** for the decision: public without visitor keeps defaults; otherwise a matching track visitor row makes a manual wishlist win and a blacklist cancel a default one; the last row of a track wins. The `search_read` is the caller's. Evidence: `tests/track-wishlist.test.ts`. |
| `_compute_wishlist_visitor_ids` | `366-381` | `computeWishlistVisitorIds` | **Ported**: distinct visitors per track and the row count from the read group. Evidence: `tests/track-wishlist.test.ts`. |
| `_search_wishlist_visitor_ids` | `383-393` | `searchWishlistVisitorIds` | **Ported** as a plan; `not in`/`not any` raise the UserError message, otherwise the domain on track visitors and the selected field are returned. The subselect is the caller's. Evidence: `tests/track-wishlist.test.ts`. |
| `_compute_track_time_data` | `395-417` | `computeTrackTimeData` | **Ported**: live, soon (<30 min strictly), today, upcoming, done, relative and remaining seconds; everything false and zero without dates. Evidence: `tests/track-time.test.ts` mirrors `tests/test_website_event_track.py` `test_compute_track_time_data`. |
| `_compute_cta_time_data` | `419-436` | `computeCtaTimeData` | **Ported**: without a CTA both are false; live from start+delay to the end inclusive, remaining seconds until it opens then zero. Evidence: `tests/track-time.test.ts`. |
| `_compute_field_is_one_day` | `438-452` | `computeTrackIsOneDay` | **Ported**: both datetimes read in the event timezone; false without both. Evidence: `tests/track-time.test.ts` uses the Mexico/Brussels instants of `test_event_internals.py` `test_event_date_timezone`. |
| `create` | `455-476` | none (pure pieces ported) | **Out of scope**: ORM create, `message_post_with_source`, and `_clean_website` on the CTA url. `_synchronize_with_stage` is ported below. |
| `write` | `478-487` | `resetKanbanStateOnStageChange` | **Partially ported**: a stage change without an explicit kanban state resets it to `normal`; the CTA url clean and the stage synchronization are the caller's (below). Evidence: `tests/track-stage.test.ts`. |
| `_synchronize_with_stage` | `489-495` | `synchronizeWithStage` | **Ported**: fully accessible publishes, cancelled unpublishes, otherwise no assignment (`undefined`). Evidence: `tests/track-stage.test.ts`. |
| `get_base_url` | `499-500` | none | **Out of scope**: event/website url helper. |
| `_search_get_detail` | `502-531` | `searchGetDetail` | **Ported**: the agenda base domain, search/fetch fields, mapping, icon, order and group name. Evidence: `tests/track-search.test.ts`. |
| `_mail_get_timezone` | `533-534` | none | **Out of scope**: mail timezone wiring. |
| `_message_add_default_recipients` | `536-541` | none | **Out of scope**: mail recipient wiring (email normalization is a mail package concern). |
| `_message_post_after_hook` | `543-564` | none | **Out of scope**: chatter hook, partner creation and writes. |
| `_track_template_parameters` | `566-575` | none | **Out of scope**: mail template parameters. |
| `_track_log_get_default_subtype` | `577-587` | none | **Out of scope**: mail subtype xmlids. |
| `open_track_speakers_list` | `589-597` | none | **Out of scope**: window action. |
| `get_backend_menu_id` | `599-604` | none | **Out of scope**: menu xmlid. |
| `_get_event_track_visitors` | `606-636` | `planEventTrackVisitors`, `trackVisitorDomain` | **Ported** as a plan: the domain, the matched rows, the missing tracks and the rows to create (partner only for non-public users). The search, update of the last visit and create are the caller's. Evidence: `tests/track-visitors.test.ts`. |
| `_get_ics_file` | `638-660` | `getIcsTrackValues` | **Partially ported**: the VEVENT values (reminder dates, summary, description, location) are ported; `vobject` serialization (UID, calendar wrapper, line folding, bytes) is a **Gap**. Evidence: `tests/track-calendar.test.ts`. |
| `_get_track_suggestions` | `662-711` | `trackSuggestionDomain`, `rankTrackSuggestions`, `trackSuggestionSortKey`, `compareTrackSuggestions` | **Ported** for the domain and ranking: the descending key (published, just started and not done, future, nearest, reminder, not default, common tags, same location, random). The search, wishlist computes and random source are the caller's. Evidence: `tests/track-suggestions.test.ts` mirrors `tests/test_track_internals.py` `TestTrackSuggestions.test_track_suggestion` with a fixed random tie-break. |
| `_get_track_calendar_description` | `713-720` | `getTrackCalendarDescription` | **Ported**: track link, inner description shortened to 1900 and the times warning, with markupsafe escaping. Evidence: `tests/track-calendar.test.ts`. |
| `_get_track_calendar_reminder_dates` | `722-730` | `getTrackCalendarReminderDates` | **Ported**: track dates falling back to event dates. Evidence: `tests/track-calendar.test.ts`. |
| `_get_track_calendar_reminder_times_warning` | `732-741` | `getTrackCalendarReminderTimesWarning` | **Ported**: empty with a track date, English warning otherwise. Evidence: `tests/track-calendar.test.ts`. |
| `_get_track_calendar_urls` | `743-766` | `getTrackCalendarUrls`, `formatCalendarParam` | **Ported**: Google template parameters in insertion order and the iCal url; location only when the address or the track location is set. Evidence: `tests/track-calendar.test.ts`. |

### `event.event` (`models/event_event.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields | `10-30` | none | **Out of scope**: storage. |
| `_compute_track_count` | `32-36` | `computeTrackCount` | **Ported**: non-cancelled tracks per requested event, zero default. Evidence: `tests/event-config.test.ts`. |
| `_compute_website_track` | `38-48` | `computeWebsiteTrack` | **Ported**: type change wins, an enabled menu turns it on when changed or off, a disabled menu turns it off, otherwise no assignment. Evidence: `tests/event-config.test.ts`. |
| `_compute_website_track_proposal` | `50-58` | `computeWebsiteTrackProposal` | **Ported**: type change wins, otherwise follows the track flag when it changed, is off, or proposals are off. Evidence: `tests/event-config.test.ts`. |
| `_compute_tracks_tag_ids` | `60-66` | `computeTracksTagIds` | **Ported**: distinct track tags, colorless ones dropped. Evidence: `tests/event-config.test.ts`. |
| `action_view_track_locations` | `69-76` | none | **Out of scope**: window action. |
| `_has_published_track` | `78-80` | `hasPublishedTrack` | **Ported**. Evidence: `tests/event-config.test.ts`. |
| `_prepare_jsonld_vals` | `82-102` | `prepareJsonldPerformers` | **Partially ported**: the performer list (published named speakers, deduplicated by name, organization for company partners); the super JSON-LD payload is out of scope. Evidence: `tests/event-config.test.ts`. |
| `toggle_website_track`, `toggle_website_track_proposal` | `104-108` | none | **Out of scope**: trivial setters. |
| `copy_event_menus` | `110-113` | `planCopiedEventMenus` | **Ported** as the parent reassignment plan; the write is the caller's. Evidence: `tests/event-menu.test.ts`. |
| `_get_menu_update_fields` | `115-116` | `getMenuUpdateFields` | **Ported**. Evidence: `tests/event-menu.test.ts`. |
| `_update_website_menus` | `118-124` | `planWebsiteMenuUpdates` | **Ported** as the update plan (menu required, per-field event filter); creating menus is the caller's. Evidence: `tests/event-menu.test.ts`. |
| `_get_menu_type_field_matching` | `126-129` | `getMenuTypeFieldMatching` | **Ported**. Evidence: `tests/event-menu.test.ts`. |
| `_get_website_menu_entries` | `131-139` | `getWebsiteMenuEntries` | **Ported**: the four track entries appended to the base entries. English names; translations are not ported. Evidence: `tests/event-menu.test.ts`. |

### Other models

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `event.track.stage` defaults | `event_track_stage.py:13, 21-23` | `EVENT_TRACK_STAGE_DEFAULTS` | **Ported**: sequence 1 and the three English legends. Evidence: `tests/track-stage.test.ts`. |
| `_compute_is_visible_in_agenda` | `event_track_stage.py:36-42` | `computeIsVisibleInAgenda` | **Ported**: cancelled is hidden, fully accessible is visible, otherwise the current value is kept. Evidence: `tests/track-stage.test.ts`. |
| `_compute_is_fully_accessible` | `event_track_stage.py:44-48` | `computeIsFullyAccessible` | **Ported**: cancelled or hidden is false, otherwise the current value is kept. Evidence: `tests/track-stage.test.ts`. |
| `event.track.tag._default_color` | `event_track_tag.py:14-15` | `defaultTrackTagColor` | **Ported**: a random index from 1 to 11, random source supplied. Evidence: `tests/event-config.test.ts`. |
| `event.track.tag` unique name | `event_track_tag.py:25-28` | none | **Out of scope**: database constraint. |
| `event.track.tag.category` | `event_track_tag_category.py:12-14` | none | **Out of scope**: storage. |
| `_compute_location_display_url` | `event_track_location.py:13-27` | `computeLocationDisplayUrl` | **Ported**: only in an `event.event` context with an active id and a saved location; otherwise null. Evidence: `tests/track-urls.test.ts`. |
| `_compute_partner_id` | `event_track_visitor.py:26-32` | `computeTrackVisitorPartnerId` | **Ported**: an empty partner takes the visitor's partner and stays null when both are empty. Evidence: `tests/track-visitors.test.ts`. |
| `_compute_website_track_menu_data` | `event_type.py:17-22` | `computeWebsiteTrackMenuData` | **Ported**: both flags follow `website_menu`. Evidence: `tests/event-config.test.ts`. |
| `website_event_menu.menu_type` selection | `website_event_menu.py:10-13` | none | **Out of scope**: schema/selection. |
| `website.menu.unlink` | `website_menu.py:10-31` | `planMenuUnlink` | **Ported** as a plan: a removed `track` menu whose url contains `/track` disables `website_track`; proposals are not touched. The unlink and writes are the caller's. Evidence: `tests/event-menu.test.ts`. |
| `_compute_events_app_name` | `website.py:26-30` | `computeEventsAppName` | **Ported**: a set name wins, else `<name> Events`. Evidence: `tests/website.test.ts` mirrors `tests/test_website_event.py` `test_event_app_name`. |
| `_check_events_app_name` | `website.py:32-36` | `checkEventsAppName` | **Ported**: throws `EventsAppNameError` with the English msgid when empty. Evidence: `tests/website.test.ts`. |
| `_compute_app_icon` | `website.py:38-56` | none | **Out of scope**: image processing (crop, resize, PNG encoding). |
| `_search_get_details` | `website.py:58-62` | `appendTrackSearchDetail` | **Ported**: the track detail is appended only for the `track` search type. Evidence: `tests/website.test.ts`. |
| `_compute_event_track_wishlisted_ids` | `website_visitor.py:24-34` | `computeEventTrackWishlistedIds` | **Ported**: distinct wishlisted tracks per visitor and their count. Evidence: `tests/website-visitor.test.ts`. |
| `_search_event_track_wishlisted_ids` | `website_visitor.py:36-47` | `searchEventTrackWishlistedIds` | **Ported** as a plan; `not in`/`not any` raise the UserError message. Evidence: `tests/website-visitor.test.ts`. |
| `_inactive_visitors_domain` | `website_visitor.py:49-52` | `inactiveVisitorsDomain` | **Ported**: the super domain ANDed with no track visitor rows. Evidence: `tests/website-visitor.test.ts`. |
| `_merge_visitor` | `website_visitor.py:54-60` | `planVisitorMerge` | **Ported** as a plan: reassign rows to the target and give partnerless rows its partner. The merge is the caller's. Evidence: `tests/website-visitor.test.ts`. |
| `events_app_name` related field | `res_config_settings.py:10` | none | **Out of scope**: storage. |

### Controllers

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_event_tracks_agenda_domain` | `controllers/event_track.py:23-35` | `getEventTracksAgendaDomain` | **Ported**. Evidence: `tests/track-search.test.ts`. |
| `_get_event_tracks_domain` | `controllers/event_track.py:37-57` | `getEventTracksDomain` | **Ported**: published only without the registration-desk group. Evidence: `tests/track-search.test.ts`. |
| `_event_tracks_get_values` | `controllers/event_track.py:87-187` | `parseSearchTags`, `groupSearchTags`, `buildTagSearchDomain` (search part) | **Partially ported**: the tag search parse/grouping/domain. The template values, day grouping and wishlist post-filter are **Out of scope** (request/render assembly). Evidence: `tests/track-search.test.ts`. |
| `_prepare_calendar_values` | `controllers/event_track.py:205-288` | none | **Gap**: the 15-minute agenda grid algorithm is pure but not ported in this slice. |
| `_get_locale_time` | `controllers/event_track.py:290-297` | none | **Gap**: babel locale time formatting. |
| `time_slot_rounder` | `controllers/event_track.py:299-305` | none | **Gap**: part of the agenda grid. |
| `_split_track_by_days` | `controllers/event_track.py:307-334` | none | **Gap**: part of the agenda grid. |
| `_get_occupied_cells` | `controllers/event_track.py:336-360` | none | **Gap**: part of the agenda grid. |
| `event_track_page`, `_event_track_page_get_values` | `controllers/event_track.py:362-397` | none | **Out of scope**: HTTP rendering values. |
| `track_reminder_toggle` | `controllers/event_track.py:399-426` | `planTrackReminderToggle` | **Ported** as a plan: ignored no-ops, wishlist write for normal tracks, opposite blacklist write for key tracks. The fetch and writes are the caller's. Evidence: `tests/track-wishlist.test.ts`. |
| `send_email_reminder` | `controllers/event_track.py:428-459` | `validateReminderEmail` | **Partially ported**: the first failing check and its English message; sending is **Out of scope**. Evidence: `tests/track-wishlist.test.ts`. |
| proposal routes | `controllers/event_track.py:461-528` | none | **Out of scope**: HTTP, access, partner creation and the track create. |
| `website_event_track_fetch_tags` | `controllers/event_track.py:530-536` | none | **Out of scope**: JSON-RPC search_read. |
| `event_track_ics_file` | `controllers/event_track.py:538-551` | none | **Out of scope**: HTTP response; the values are ported on the model. |
| `_fetch_track` | `controllers/event_track.py:553-569` | none | **Out of scope**: access checks. |
| `_get_search_tags` | `controllers/event_track.py:571-580` | `parseSearchTags` | **Partially ported**: the literal parse and failure fallback; the existence search is the caller's. Python literals that are not JSON are a gap. Evidence: `tests/track-search.test.ts`. |
| `_get_dt_in_event_tz` | `controllers/event_track.py:582-587` | none | **Not applicable**: a JS Date is already an instant; Odoo converts naive datetimes to the event timezone. |
| `_get_event_time_data` | `controllers/location_display.py:12-24` | `getEventTimeData` | **Ported**: the event timezone and the UTC instants of local midnight today and tomorrow. Evidence: `tests/location-display.test.ts`. |
| `_get_location_display_schedule` | `controllers/location_display.py:26-59` | `getLocationDisplaySchedule` | **Ported**: today's published location tracks ordered by date then id; live, upcoming (event setting), next (today or later), status fallback and event-name fallback. The search is the caller's. Evidence: `tests/location-display.test.ts` mirrors `tests/test_location_display.py` `test_location_display_schedule`. |
| `_format_track_time` | `controllers/location_display.py:61-66` | none | **Gap**: localized short time formatting. |
| `_get_location_display_values` | `controllers/location_display.py:68-109` | `getEventTimeData`, `getLocationDisplaySchedule` (schedule part) | **Partially ported**: the schedule; the labels, background url and template values are the caller's. |
| location display routes | `controllers/location_display.py:111-124` | none | **Out of scope**: HTTP routes and template rendering. |
| `webmanifest` | `controllers/webmanifest.py:15-41` | `buildWebmanifest` | **Ported** for the payload: name/short name, company description, scope and start url, display and colors, two PNG icons from the app icon. The image url helper is the caller's. Evidence: `tests/website.test.ts`. |
| `service_worker` | `controllers/webmanifest.py:43-58` | none | **Out of scope**: reads and patches a static JS asset. |
| `offline` | `controllers/webmanifest.py:60-64` | none | **Out of scope**: template rendering. |
| `_get_registration_confirm_values` | `controllers/event.py:9-14` | none | **Out of scope**: website_event controller override. |

## Known gaps

- `vobject` iCalendar serialization (UID, VCALENDAR wrapper, folding, bytes) is not
  ported; the VEVENT values are.
- The agenda grid algorithm (`_prepare_calendar_values` and its helpers) and the
  babel locale formatting helpers are not ported.
- `html_to_inner_content` entity decoding covers numeric references and the
  common named entities, not the full HTML5 named set.
- `parseSearchTags` accepts JSON literals only; Python literals such as tuples
  or single-quoted strings fall back to no tags like malformed input.
- Translations are not ported: English msgids are used everywhere.

## Out of scope summary

The ORM and DML, HTTP controllers and routes, templates and views, data and
security files, i18n, static assets and tours, mail sending and subtypes, the
`vobject` serializer, image processing, the website page editor and the PWA
service worker.