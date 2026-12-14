# Event core

## Scope

Odoo 20 `event` is a large addon: events, registrations, mail scheduling,
slots, tickets, questions and the front-end. The rewrite's storage already
exists (`packages/pkg-db`); storage is not behavior. This slice adds the pure
behavior of seven model files in `packages/addon-event`, which has three
public entry points with `lib/` private: `packages/addon-event/index.ts` for
the event core, `registration.ts` for registrations and questions, and
`mail.ts` for mail, tickets and slots. Tests import the entry point they
exercise.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-event` sits in tier 3, above `addon-mail` (tier 2), matching the
`event` manifest dependency on `mail`. The package imports `@odoo/addon-mail`
for the shared `Domain` and `DomainLeaf` types (`lib/domain.ts`,
`lib/registration-dates.ts`); no runtime mail helper is needed by these pure
functions.

Out of scope: views, assets, the frontend, controllers, the portal and
ORM/DML, and the models `event.registration`, `event.mail`, `event.slot`,
`event.ticket`, `event.question`, `event.mail.template` and the report models.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; `addons/event/models/` unless stated otherwise.

"Ported" means the pure body is in `addon-event` and unit-tested; it does not
mean the ORM wiring is ported. A recordset is one value in the port: the
caller loops.

## Method mapping

### `event_event.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `default_get` | `event_event.py:41-50` | `defaultEventDates` | **Ported**: start rounded up to the next half hour with seconds dropped, end one day later. Evidence: `tests/test_event_internals.py:450-468` (`test_event_date_timezone`) expects `date_begin == reference_now` and `date_end == reference_now + 1 day`. The caller decides which fields were requested. |
| `_compute_event_share_url` | `event_event.py:216-219` | `computeEventShareUrl` | **Ported**: the share URL is the event URL. No Odoo test. |
| `_compute_seats` | `event_event.py:253-285` | `computeSeats` | **Ported**: open registrations are reserved, done ones used, taken is their sum, the maximum is per slot for multi-slot events and a non-positive maximum leaves available at zero. Evidence: `tests/test_event_internals.py:685-785` (`test_event_seats`: 5 open + 1 done of 30 => 24 available, then archiving) and `:584-653` (multi-slot maximum). The SQL grouping is the caller's. |
| `_compute_event_registrations_started` | `event_event.py:287-296` | `computeRegistrationsStarted` | **Ported**: started once `start_sale_datetime` has passed, true without one. No direct Odoo test; `test_event_ticket_fields` (`:1062-1130`) exercises ticket sale dates. |
| `_compute_event_registrations_open` | `event_event.py:298-336` | `computeRegistrationsOpen` | **Ported**: not cancelled, started, not ended, seats available and a sellable ticket (or an available slot/ticket pair for multi-slot events). Evidence: `tests/test_event_internals.py:532-583` (`test_event_registrable`) and `:584-653` (`test_event_multi_slots_registrable`). |
| `_compute_start_sale_date` | `event_event.py:338-344` | `computeStartSaleDate` | **Ported**: the earliest start among non-expired tickets, only when every one has a start. Evidence: `tests/test_event_internals.py:1062-1130` sets and clears ticket sale dates. |
| `_compute_event_registrations_sold_out` | `event_event.py:346-370` | `computeRegistrationsSoldOut` | **Ported**: sold out when the event limit is exhausted or every ticket (every slot/ticket pair for multi-slot) is sold out. Evidence: the seat and multi-slot scenarios of `test_event_internals.py:584-785`; the explicit sold-out flag has no direct test. |
| `_compute_is_ongoing` | `event_event.py:372-376` | `computeIsOngoing` | **Ported**: `begin <= now < end`. Evidence: `tests/test_event_internals.py:655-683` (`test_event_ongoing`). |
| `_search_is_ongoing` | `event_event.py:378-382` | `searchIsOngoing` | **Ported** as the domain, null where Odoo returns NotImplemented (only `in` is supported). Evidence: the searches of `:655-683`. |
| `_compute_field_is_one_day` | `event_event.py:384-392` | `computeIsOneDay` | **Ported**: both datetimes read in the event timezone. Evidence: `tests/test_event_internals.py:450-468`: 2020-01-31 14:30 to 2020-02-01 02:00 is one day in Mexico but two in Brussels. |
| `_compute_is_finished` | `event_event.py:394-403` | `computeIsFinished` | **Ported**: end <= now, false without an end. No direct Odoo test. |
| `_search_is_finished` | `event_event.py:405-408` | `searchIsFinished` | **Ported** as the domain, null for unsupported operators. No direct Odoo test. |
| `_compute_date_tz` | `event_event.py:410-416` | `computeDateTz` | **Ported**: type timezone, then current value, then user timezone, then UTC. Evidence: `tests/test_event_internals.py:113-176` (Europe/Paris from the type) and `:450-468` (user timezone). |
| `_compute_seats_max` | `event_event.py:453-463` | `computeSeatsMax` | **Ported**: from the event type, else the current value or zero. Evidence: `tests/test_event_internals.py:113-176`. |
| `_compute_seats_limited` | `event_event.py:465-475` | `computeSeatsLimited` | **Ported**: the type flag wins, a false result stays false. Evidence: `tests/test_event_internals.py:113-176`. Odoo's depends only on `event_type_id`, not its subfields; that recompute trigger is the caller's. |
| `_compute_tag_ids` | `event_event.py:510-518` | `computeTagIds` | **Ported**: an event without tags takes the type's tags. No Odoo test. |
| `_compute_note` | `event_event.py:552-556` | `computeNote` | **Ported**: a non-empty type note replaces the event note. Evidence: `tests/test_event_internals.py:253-273` (`test_event_configuration_note_from_type`). |
| `_compute_kanban_state` | `event_event.py:558-562` | `computeKanbanState` | **Ported**: a stage change resets to normal unless cancelled. No Odoo test. |
| `_compute_ticket_instructions` | `event_event.py:564-569` | `computeTicketInstructions` | **Ported**: an empty event instruction takes the non-empty type one. No Odoo test. |
| `_compute_event_url` | `event_event.py:571-574` | `computeEventUrl` | **Ported**: a physical location clears the online URL. No Odoo test. |
| `_check_slots_dates` | `event_event.py:576-598` | `checkSlotsDates` | **Ported** as the error message: every slot inside the event range, multi-slot events only. Evidence: `tests/test_event_slot.py:16-52` creates slots inside the reference range. Odoo checks a recordset; the port takes one event. |
| `_check_closing_date` | `event_event.py:600-604` | `checkClosingDate` | **Ported** as the error message: the end cannot precede the start. No Odoo test. |
| `_check_event_url` | `event_event.py:606-611` | `checkEventUrl` | **Ported** as the error message: a set URL needs a scheme and a host. No Odoo test. |
| `_onchange_event_url` | `event_event.py:613-619` | `onchangeEventUrl` | **Ported**: a scheme that is not http or https is prefixed with `https://`. No Odoo test. |
| `_onchange_seats_max` | `event_event.py:621-632` | `onchangeSeatsMax` | **Ported** as the warning dict: warns when the limit is at or below the registrations (with slots for multi-slot events). No Odoo test. |
| `_compute_display_name` | `event_event.py:679-697` | `computeDisplayName` | **Ported** for the `name_with_seats_availability` context: sold-out marker or remaining seats. No Odoo test. `formatLang` is en_US. |
| `_get_seats_availability` | `event_event.py:711-746` | `getSeatsAvailability` | **Ported**: event limit per slot, then ticket limit, null when unconstrained. Evidence: `tests/test_event_slot.py:166-232` (`test_seats_slots_notickets`) and `:234-320` (`test_seats_slots_tickets`, expected `[2, 2, 1, 4, 2, 1]`). The registration grouping is the caller's. |
| `_verify_seats_availability` | `event_event.py:748-791` | `verifySeatsAvailability` | **Ported**: checks each count against the remaining seats and raises the aggregated message. Evidence: `tests/test_event_slot.py:166-232` (2 and 4 pass, 3 and 5 raise). Odoo raises ValidationError; the port throws `SeatsAvailabilityError`. |
| `_get_date_range_str` | `event_event.py:828-844` | `getDateRangeStr` | **Ported**: today, tomorrow, in N days, next week, next month or a medium date, with both days read in the event timezone. Evidence: `tests/test_event_internals.py:387-448` (`test_event_date_computation`, including the 6-day timezone cases). Translations are not ported. |
| `_compute_use_barcode`, `_compute_event_slot_count`, `_compute_address_search`, `_search_address_search` | `event_event.py:211-214, 418-451` | — | **Gap**: a config parameter, a read_group, and Domain/Query construction; pure enough to port later. |
| `_compute_question_ids`, `_compute_event_mail_ids`, `_compute_event_ticket_ids`, `_sync_event_ticket_translations_from_type` | `event_event.py:221-251, 477-549, 656-677` | — | **Out of scope**: they diff and write one2many commands over other models. |
| `create`, `write`, `_search`, `_set_tz_context`, `_mail_get_operation_for_mail_message_operation` | `event_event.py:634-654, 699-709` | — | **Out of scope**: ORM/DML, context and access rules. |
| `action_open_slot_calendar`, `action_set_done`, `_get_ics_description`, `_get_external_description_url_encoded`, `_get_ics_file`, `_get_tickets_access_hash`, `_gc_mark_events_done` | `event_event.py:793-914` | — | **Out of scope**: actions, iCal/vobject serialization, HMAC access and the autovacuum cron. |

### `event_type.py`, `event_stage.py`, `event_tag.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_default_event_mail_type_ids` | `event_type.py:10-28` | `defaultEventMailTypeIds` | **Ported**: subscription immediately after registration, reminder 1 hour and 3 days before. Evidence: `tests/test_event_internals.py:471-498` (`test_event_mail_default_config`). The template records are caller ids. |
| `_compute_seats_max` | `event_type.py:58-62` | `computeEventTypeSeatsMax` | **Ported**: without the limitation the maximum is reset to zero. Evidence: `tests/test_event_internals.py:1236-1254` (`test_event_type_fields`). |
| field defaults | `event_stage.py:14-18` | `EVENT_STAGE_DEFAULTS` | **Ported**: sequence 1, not folded, not an end stage. The model has no computes or checks; no Odoo test covers the defaults. |
| `_default_sequence` | `event_tag.py:14-21` | `defaultTagCategorySequence` | **Ported**: one after the highest category sequence. The search is the caller's. No Odoo test. |
| `_default_color` | `event_tag.py:32-33` | `defaultTagColor` | **Ported**: `randint(1, 11)` from an injected random source. No Odoo test. |
| `_default_question_ids`, field definitions and `_order` | `event_type.py:30-55`, `event_tag.py:6-40` | — | **Out of scope**: searches, field storage and ordering. |

### `digest.py`, `res_partner.py`, `res_config_settings.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_kpi_custom_settings` | `digest.py:18-22` | `extendKpiCustomSettings` | **Ported**: adds `event.action_registration` at KPI sequence 10500 to the parent maps. The parent map and its type are `addon-digest`'s `getKpiCustomSettings`/`DigestKpiSettings` (Odoo's event depends on digest). Odoo mutates the parent result; the port returns a new object. No Odoo test. |
| `_compute_static_map_url` | `res_partner.py:27-30` | `computeStaticMapUrl` | **Ported**: the signed image at zoom 13, 598 by 200. No Odoo test. |
| `_google_map_signed_img` | `res_partner.py:63-87` | `googleMapSignedImg` | **Ported**: the address string, the ordered parameters, quote_plus encoding, the url-decoded secret, HMAC-SHA1 and the padded base64url signature. No Odoo test; the expected URL is computed with the same algorithm in Python. |
| `_default_use_google_maps_static_api` | `res_config_settings.py:13-17` | `defaultUseGoogleMapsStaticApi` | **Ported**: enabled only when both key and secret are set. No Odoo test. |
| `_compute_maps_static_api_key` | `res_config_settings.py:34-39` | `computeMapsStaticApiKey` | **Ported**: disabling clears the key. No Odoo test. |
| `_compute_maps_static_api_secret` | `res_config_settings.py:41-46` | `computeMapsStaticApiSecret` | **Ported**: disabling clears the secret. No Odoo test. |
| `_onchange_module_website_event_track` | `res_config_settings.py:48-56` | `onchangeModuleWebsiteEventTrack` | **Ported**: disabling tracks disables live and quiz. No Odoo test. |
| `_check_google_maps_static_api_secret` | `res_config_settings.py:58-64` | `checkGoogleMapsStaticApiSecret` | **Ported** as the error message: the secret must decode as base64url. Odoo raises UserError; the port returns the message or null. No Odoo test. |
| `_compute_kpi_nbr_of_registrations_value` | `digest.py:12-16` | — | **Out of scope**: an access check and a generic KPI SQL calculation. |
| `_compute_event_count`, `_compute_static_map_url_is_valid`, `action_event_view` | `res_partner.py:22-25, 32-61` | — | **Out of scope**: a search count, an HTTP request to validate the URL, and an action with a domain. |
| `create`, `write` | `res_config_settings.py:66-76` | — | **Out of scope**: ORM writes that call the secret check. |

## Verified versus unknown

**Verified** by `packages/addon-event/tests/` (58 tests across 9 files):
the half-hour default dates, ongoing and its search domain, one-day across
timezones, finished and its domain, the date timezone precedence and the
relative date labels including the Odoo 6-day timezone cases; seats and
per-slot maxima, sale-start dates, seats maximum and limitation, the seats
onchange warning; seat availability for slot-only, slot/ticket and
unconstrained combinations, the aggregated seat verification error,
registrations open for the time window, seats, tickets and multi-slot pairs,
and sold out by event limit, tickets or slot/ticket pairs; the tag, note,
kanban-state, ticket-instruction, event-URL and display-name computes; the
slot-range, closing-date and URL checks and the URL onchange; the event type
mail defaults and seats maximum; the stage and tag defaults; the digest KPI
settings; the Google Maps signed URL; and the Google Maps settings helpers.
Expected values are transcribed from the Odoo source and the cited Odoo
tests; no differential run against a live Odoo is included in this slice.

**Unknown**: the ORM compute/store/`depends` wiring and recompute triggers
(including `_compute_seats_limited` depending only on `event_type_id`);
multi-record recordsets; translations and locale-dependent output
(`formatLang` is en_US, the medium date is English); the user timezone
conversion of Odoo's `format_date` before the medium date in
`getDateRangeStr` (the port formats the naive UTC day); `is_html_empty` for
entities other than the common editor ones; the context timezone conversion
of Odoo's `context_timestamp` beyond comparing instants; the exact werkzeug
`url_encode` behavior for characters outside the tested address; HTTP
validation of the static map URL; the distribution of the random tag color;
concurrent category sequence assignment; base64 edge cases beyond Python's
documented leniency; and the shape of the parent digest settings.

## Intentional differences

- Odoo's `False` is `null` (dates, datetimes, strings, selection values);
  ids are `bigint`.
- One record at a time: Odoo loops over a recordset, the caller loops here.
- `_get_kpi_custom_settings` returns a new object instead of mutating the
  parent result.
- Constraint and check methods return the ValidationError message instead of
  raising; `verifySeatsAvailability` throws `SeatsAvailabilityError`.
- Address parts that Odoo interpolates as `False` become empty strings in the
  map URL.
