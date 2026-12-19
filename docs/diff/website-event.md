# Website event

## Scope

Odoo 20 `website_event` is the website layer of the `event` addon: it extends
`event.event`, `event.registration`, `event.slot`, `event.tag`,
`event.tag.category`, `event.type`, `website`, `website.menu`,
`website.event.menu`, `website.visitor`, `website.snippet.filter` and
`website.track`. This slice ports the pure, DB-free behavior of those model
files into `packages/addon-website-event`, a tier 4 addon above
`addon-event` (tier 3) in `.dependency-cruiser.cjs`.

The package has one public entry point, `index.ts`; its `lib/` is private and
its tests import `../index`. The only package dependency is
`@odoo/addon-event`, for the seats availability reused by the open slot
filter. `addon-website` is not a package in this tree yet, so the website
values it provides (base URL, localized URL, website domain, view search,
cover properties, JSON-LD helpers) are modelled as plain inputs.

Out of scope: the controllers (`controllers/main.py`, `community.py`), views,
data, security, i18n and static assets, the frontend JS and the website
editor, mail and the portal, and all ORM/DML (searches, creates, writes,
unlinks, copies, commits).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`, `addons/website_event/` unless stated otherwise. Odoo tests
are `addons/website_event/tests/`.

"Ported" means the pure body is in `addon-website-event` and unit-tested; it
does not mean the ORM wiring is ported. A recordset is one value in the port:
the caller loops. Odoo `False` is `null`, ids are `bigint` and a calendar date
is a `'YYYY-MM-DD'` string.

## Method mapping

### `event_event.py` (website event extensions)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_default_cover_properties` | `36-44` | `defaultCoverProperties`, `DEFAULT_EVENT_COVER_PROPERTIES` | **Ported**: the event cover merged over the parent properties. No Odoo test. |
| `_compute_event_share_url` | `106-110` | `computeEventShareUrl` | **Ported**: the event URL, else the website URL joined to the base. No Odoo test. |
| `_compute_is_participating` | `112-117` | `computeIsParticipating` | **Ported** given the registration grouping: the flag per event. The search and write are the caller's. Evidence: the visibility tests of `test_event_internals.py`. |
| `_search_is_participating` | `119-123` | `searchIsParticipating` | **Ported** as the domain, `null` where Odoo returns NotImplemented (only `in`). |
| `_fetch_is_participating_events` | `125-159` | `buildParticipationDomain` | **Partially ported**: the public/visitor early return, the open/done state filter, the event scope and the visitor-or-partner domain, including Odoo's `Domain.TRUE | X == TRUE` algebra. The visitor resolution and `_read_group` are the caller's. Evidence: `test_event_internals.py` registers a visitor on a link-only event and expects it visible. |
| `_compute_is_visible_on_website` | `161-173` | `computeIsVisibleOnWebsite` | **Ported**: public, participating, or logged users for a non-public user. Evidence: `test_event_internals.py` (`test_website_visibility_internal_user`, `..._portal_user`, `..._public_user`). |
| `_search_is_visible_on_website` | `175-183` | `searchIsVisibleOnWebsite` | **Ported** as the domain; `null` for unsupported operators. Evidence: the same tests search `is_visible_on_website`. |
| `_compute_event_register_url` | `185-188` | `computeEventRegisterUrl` | **Ported**: the website URL plus `/register`, joined to the base. |
| `_compute_website_menu` | `190-198` | `computeWebsiteMenu` | **Ported**: a type change copies the type flag, otherwise the current value is kept. Evidence: `test_event_menus.py`. |
| `_compute_community_menu` | `200-205` | `computeCommunityMenu` | **Ported**: always false in this module. Evidence: `test_event_menus.py` (`community_menu` is false by default). |
| `_compute_website_menu_data` | `207-213` | `computeWebsiteMenuData` | **Ported**: introduction and register menus follow `website_menu`. Evidence: `test_event_menus.py`. |
| `_compute_time_data` | `215-230` | `computeTimeData` | **Ported**: ongoing includes both bounds, done past the end, start today by UTC day, remaining minutes truncated. No direct Odoo test. |
| `_compute_website_url` | `232-241` | `computeWebsiteUrl`, `recordSlug`, `slugifyOne` | **Ported** for the path composition and the slug: `/event/<slug>` for a saved event, `#` otherwise. `ir.http._slug` tries `seo_name` then `display_name` and Odoo's fallback slugify (the pinned checkout has no python-slugify dependency). Evidence: `test_website_event.py` `test_sitemap` expects `/event/event-0`. |
| `_check_website_id` | `243-250` | `checkWebsiteId` | **Ported** as the ValidationError message, `null` when valid. |
| `copy`, `copy_event_menus` | `252-264` | — | **Out of scope**: ORM copy of menus and views. |
| `create`, `write`, `toggle_website_menu` | `266-284` | — | **Out of scope**: ORM/DML. |
| `_get_menu_update_fields` | `286-294` | `MENU_UPDATE_FIELDS` | **Ported**: the three menu fields. |
| `_get_menu_type_field_matching` | `296-301` | `MENU_TYPE_FIELD_MATCHING` | **Ported**: the menu type to field map in Odoo's order. |
| `_split_menus_state_by_field` | `303-319` | `splitMenusStateByField` | **Ported**: activated and deactivated event ids per field, in id order like a recordset. |
| `_get_menus_update_by_field` | `321-343` | `getMenusUpdateByField` | **Ported**: events whose flag changed between the pre-write split and the post-write values, every event for a forced field. |
| `_get_website_menu_entries` | `345-365` | `getWebsiteMenuEntries` | **Ported**: Home (intro template), Practical (`/register`) and Rooms (`/community`) entries with sequence and type. Evidence: `test_event_menus.py` `_get_menus`. |
| `_update_website_menus`, `_update_website_menu_entry` | `367-411` | `planMenuUnlink` for the menu side | **Out of scope** for the ORM creates/unlinks; the entries they create are ported in `getWebsiteMenuEntries` and the unlink plan. |
| `_create_menu` | `413-467` | `getWebsiteMenuEntries`, `computeEventPageViewKey` | **Partially ported**: the entry values and generated view key. The page/view/menu creates and the arch rewrite are the caller's. Evidence: `test_event_menus.py` `test_submenu_url` and `..._uniqueness`. |
| `google_map_link`, `_google_map_link` | `469-477` | — | **Out of scope**: delegates to the address partner's Google Maps URL; address formatting and the static map helpers live in `addon-event`. |
| `_track_log_get_default_subtype` | `479-489` | `selectTrackingSubtype` | **Ported** as the subtype xmlid decision (`null` is the parent subtype); the `env.ref` resolution is the caller's. Evidence: `test_event_mail.py` `test_website_publish_notification`. |
| `_get_event_resource_urls` | `491-515` | `getEventResourceUrls`, `urlEncode`, `quotePlus` | **Ported**: slot or event dates formatted in the event timezone, Google template parameters in insertion order, location when set, and the `/event/<id>/ics[?slot_id=]` URL. Evidence: `test_event_ics.py` `test_ics_event_timestamps`. |
| `_get_ics_description` | `517-528` | `getIcsDescription`, `shorten` | **Ported**: the share link line then the subtitle shortened to 1900. Evidence: `test_event_internals.py` `test_ics_file_html_description`. |
| `_default_website_meta` | `530-539` | `defaultWebsiteMeta`, `coverImageFromProperties` | **Ported**: cover image, name and subtitle in OpenGraph, a summary Twitter card and the subtitle description. Evidence: `test_website_event.py` `test_website_event_social_image`. |
| `get_backend_menu_id` | `541-542` | — | **Out of scope**: `env.ref`. |
| `_search_build_dates` | `544-579` | `searchBuildDates` | **Ported**: scheduled, today, month, past and all filters with their domains. The month label formatting and translations are inputs. No direct Odoo test. |
| `_search_get_detail` | `581-666` | `searchGetDetail`, `resolveSearchTagIds` | **Ported** for the visible-event domain narrowed by type, tag groups, country and date, and the search metadata (fields, mapping, icon, dates, current date, group, sequence). The tag and address searches are callbacks. Evidence: `test_event_internals.py` `test_check_search_in_address`. |
| `_search_render_results` | `668-673` | `renderSearchResults` | **Ported** given the tag read values and the image URL. |
| `_prepare_jsonld_vals` | `675-732` | `prepareJsonldVals`, `buildPostalAddressJsonldVals`, `toIsoDatetime`, `textFromHtml` | **Ported**: empty for done or non-public events, Place or VirtualLocation, postal address with the company country fallback, description, cancelled status, image, organizer reference and offers. The localized record URL, base URL and organizer comparison are inputs. No direct Odoo test. |
| `_get_ticket_offer_jsonlds` | `734-739` | `getTicketOfferJsonlds` | **Ported**: one offer per non-expired ticket. |
| `_build_offer_jsonld_vals` | `741-770` | `buildOfferJsonldVals` | **Ported**: availability, inventory under a seat limit, sale window, and the registration URL localized on the visited website. Evidence: `test_event_internals.py` `test_jsonld_offer_url_on_other_website` expects `https://site2.example/fr<website_url>/register`. |
| `_get_breadcrumb_items` | `772-777` | `getBreadcrumbItems` | **Ported**: Home, Events and the event on a detail page. |
| `_get_jsonld_dict` | `779-787` | `getJsonldDict` | **Ported**: the website schema then the event schema or the collection page. |

### `event_registration.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `visitor_id` field | `9` | — | **Out of scope**: storage. |
| `_get_website_registration_allowed_fields` | `11-12` | `WEBSITE_REGISTRATION_ALLOWED_FIELDS`, `getWebsiteRegistrationAllowedFields` | **Ported**: the seven allowed fields. Used by `_process_attendees_form`, a controller (out of scope). |
| `get_base_url` | `14-17` | `registrationBaseUrl` | **Ported**: the event base URL when set, the default otherwise. Evidence: `test_event_mail.py` `test_registration_mail_url_multi_company_multi_website` (the mail body is the caller's). |

### `event_slot.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_filter_open_slots` | `9-17` | `filterOpenSlots` | **Ported**: future slots with an unconstrained or positive availability for at least one slot/ticket pair, using `addon-event`'s `getSeatsAvailability`. The search and recordset filter are the caller's. Evidence: the seat scenarios of `test_event_slot.py` (`test_seats_slots_tickets` expects `[2, 2, 1, 4, 2, 1]`). |

### `event_tag.py`, `event_tag_category.py`, `event_type.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `event.tag.default_get` | `event_tag.py:10-15` | `defaultEventTagWebsiteId` | **Partially ported**: the context `default_website_id` override; the parent defaults are the caller's, and `null` means no override. |
| `event.tag.category._default_is_published` | `event_tag_category.py:11-12` | `defaultTagCategoryIsPublished` | **Ported**: true. |
| `website_menu`, `community_menu` fields | `event_type.py:9-13` | `computeEventTypeCommunityMenu` | **Ported** for the compute (the community menu follows the website menu); the field storage is out of scope. |

### `website.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `new_page` | `14-72` | `isEventPageTemplate`, `computeEventPageViewKey` | **Partially ported**: the event layout template choice and the unique view key. The menu search, page/view creation, arch rewrite and section move are the caller's. Evidence: `test_event_menus.py` `test_submenu_url_uniqueness` searches the views by key. |
| `get_suggested_controllers` | `74-77` | `getSuggestedControllers` | **Ported**: the parent list plus the Events controller. |
| `get_cta_data` | `79-84` | `getCtaData` | **Ported**: a sell-more event website points at `/event` with "Next Events". |
| `_get_search_scopes` | `86-90` | `getSearchScopes` | **Ported**: the parent scopes plus `events` pointing at `/events`. |
| `_search_get_details` | `92-96` | `appendEventSearchDetail` | **Ported**: the event detail joins for `events`, `event_event` and `all`. |

### `website_event_menu.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `copy` | `25-58` | `computeCopiedEventMenuValues` | **Partially ported**: the timestamped new view key, the new event page URL and the page-copy flag. View/page/menu searches and copies are the caller's. Evidence: `test_event_menus.py` `test_menu_copy` and `..._url_uniqueness`. |
| `_copy_children_views` | `60-75` | — | **Out of scope**: recursive view search and copy, including `website.get_unique_key`. |
| `unlink` | `77-80` | — | **Out of scope**: DML and the view cascade (planned by `planMenuUnlink` from the website menu side). |

### `website_menu.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `unlink` | `12-43` | `planMenuUnlink` | **Ported** as a plan: the event menus to unlink, the page menus they cascade, the remaining direct menus, and the event flags to reset. The searches, unlinks and writes are the caller's. Evidence: `test_event_menus.py` `test_menu_deletion`. |
| `save` | `45-120` | `groupNewMenusByParent`, `buildNewMenuPageUrl`, `planNewEventMenus` | **Ported** as a plan: new menus grouped by parent, the event page URL (timestamped for blank or `#`), and the menu URL writes plus `website.event.menu` values when the top parent belongs to an event. The parent walk, searches, creates and writes are callbacks/caller. Evidence: `test_event_menus.py` `test_submenu_url`. |

### `website_visitor.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `event_registration_ids`, `event_registration_count`, `event_registered_ids`, `visitor_event_count`, `event_ids` fields | `11-32` | — | **Out of scope**: storage and the `website_track_ids` grouping. |
| `_compute_event_statistics` | `34-39` | `computeEventStatistics` | **Ported** given the mapped ids and count; the statistics grouping is the caller's. |
| `_compute_display_name` | `41-48` | `computeVisitorDisplayName` | **Ported**: an anonymous visitor with registrations takes the name of its last registration (lowest id, since `event.registration` is ordered `id desc`). Evidence: `test_event_visitor.py` `test_visitor_display_name_with_no_partner`. |
| `_compute_event_registration_count` | `50-57` | `computeEventRegistrationCount` | **Ported** given the `read_group` counts; the grouping is the caller's. |
| `_compute_email_phone` | `59-68` | `computeEmailPhone` | **Ported**: a missing email or mobile comes from the first registration by (create date, id) that has one. |
| `_compute_event_registered_ids` | `70-76` | `computeEventRegisteredIds` | **Ported**: distinct event ids in id order. |
| `_search_event_registered_ids` | `78-93` | `searchEventRegisteredIds` | **Ported** as the domain and the UserError text; the registration search is the caller's. |
| `_inactive_visitors_domain` | `95-97` | `inactiveVisitorsDomain` | **Ported**: the parent domain AND no event registration. Evidence: `test_event_visitor.py` `test_clean_inactive_visitors_event`. |
| `_merge_visitor` | `99-106` | `planVisitorMerge` | **Ported** as a plan: relink the registrations to the target visitor and fill their missing partner. The writes and the parent merge are the caller's. Evidence: `test_event_visitor.py` `test_link_to_visitor_event`. |

### `website_snippet_filter.py`, `website_track.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_hardcoded_sample` | `website_snippet_filter.py:12-51` | `getHardcodedEventSamples` | **Ported** for `event.event`: six dated samples merged index by index over the parent samples. Translations are not ported (English names). |
| `default_get` | `website_snippet_filter.py:53-57` | `defaultSnippetFilterFieldNames` | **Ported**: `name,subtitle` for `event.event` when field names are in the defaults. |
| `event_id` field | `website_track.py:9-11` | — | **Out of scope**: storage. |

### Controllers, views and data

| Odoo 20 item | Source | Status |
| --- | --- | --- |
| `WebsiteEventController` (`events`, `event_page`, `event`, `event_register`, ticket and attendee form processing, registration confirm, sitemap) | `controllers/main.py` | **Out of scope** per the slice; the pure helpers they use (`_process_attendees_form`, `_process_tickets_form`, tag slug parsing) are not ported. |
| Community controller | `controllers/community.py` | **Out of scope**. |
| Views, templates, snippets, menus, security, demo data, i18n and assets | `views/`, `data/`, `security/`, `static/`, `i18n/` | **Out of scope**. |

## Verified versus unknown

**Verified** by `packages/addon-website-event/tests/` (127 tests across 13
files): URL joining and encoding; slugify and record slugs; the visibility
decision and search domain, the participation domain (including the TRUE
quirk), the participating flag and search; the menu computes and sub-menu
flags; time data; the website, register and share URLs; the website company
check; the tracking subtype; menu state split and update plans, menu entries,
the unlink and new-menu plans, page view keys and copied menu values; Google
and iCal URLs across timezones, the iCal description and shortening; cover
image extraction, website meta and cover defaults; search date filters,
tag resolution and the search detail domains; JSON-LD datetimes, postal
addresses, collection pages, text extraction, event and offer schemas,
breadcrumbs and the JSON-LD dict; visitor display name, email/phone, event
ids and count, search domain, inactive domain and merge plan; the open slot
filter; website controllers/CTA/scopes/search details/page template, tag and
type defaults, registration fields and base URL; and the snippet samples.
Expected values are transcribed from the Odoo source and the cited Odoo
tests; no differential run against a live Odoo is included.

**Unknown**: the exact python-slugify output (the pinned checkout declares no
slugify dependency, so the port follows Odoo's fallback), Unicode categories
beyond letters, digits and marks; URL parsing of malformed or unusual
authorities; malformed HTML in `textFromHtml` (lxml recover mode versus the
port's tag scanner); locale month names and translations (the caller passes
them); the exact `format_date` timezone conversion of the month label; the
`env.company` partner comparison behind the JSON-LD organizer; `ir.http` URL
rewrites (a callback); which website the request resolves to; the
server-local `datetime.now()` comparison in `filterOpenSlots`; `textwrap`
long-word handling; multi-record recordsets; and access rights.

## Intentional differences

- Odoo `False` is `null` (dates, strings, selection values); ids are
  `bigint`; one record at a time, the caller loops.
- `checkWebsiteId` returns the ValidationError message instead of raising.
- `searchEventRegisteredIds` throws `UnsupportedVisitorSearchError` instead
  of Odoo's `UserError`, keeping its message.
- `searchGetDetail` returns a flat `Domain` and typed metadata instead of a
  dict holding a nested domain list and a closure bound to the environment.
- `getHardcodedEventSamples` returns the event samples when the parent list
  is empty, where Odoo would raise `ZeroDivisionError` in the merge modulo.
- `planMenuUnlink`, `planNewEventMenus` and `planVisitorMerge` return plans
  instead of unlinking, creating or writing.
- `defaultEventTagWebsiteId` returns `null` when the context has no website,
  leaving the parent default to the caller.
- `textFromHtml` extracts text with a tag scanner rather than lxml.
