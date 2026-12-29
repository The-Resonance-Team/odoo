# Website event exhibitors

## Scope

Odoo 20's `website_event_exhibitor` addon manages event sponsors and
exhibitors: the sponsor and sponsor-type models, the exhibitor website menu on
events, and the exhibitor list and detail pages. This slice ports the pure,
database-free behavior into `packages/addon-website-event-exhibitor`, a deep
module with two public entry points:

- `packages/addon-website-event-exhibitor/index.ts`: model computes, defaults,
  selections, JSON-LD, breadcrumbs, search detail and read marshalling.
- `packages/addon-website-event-exhibitor/frontend.ts`: the exhibitors
  controller decisions and the exhibitor connect interaction.

Its `lib/` is private; tests import the entry point they exercise.

The package sits in **tier 4** of `.dependency-cruiser.cjs`, above
`addon-event` (tier 3), which its tests use for the `event.is_ongoing`
precondition of the opening-hours table. No other addon is imported.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_event_exhibitor/`). Line numbers are that
checkout's. The Odoo test reference is
`addons/website_event_exhibitor/tests/test_sponsor_internals.py`, with the
shared event fixture from `addons/website_event/tests/common.py`.

"Ported" means the pure body is in this package and unit-tested; it does not
mean the ORM wiring, searches, writes, HTTP controllers, rendering, assets or
translations around it are ported. The repo convention applies throughout:
Odoo naive datetimes are `Date` values whose UTC fields carry the wall clock,
Odoo `False` is `null`, and a calendar date is a `'YYYY-MM-DD'` string.

## Method mapping

### `event.sponsor` (`models/event_sponsor.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `exhibitor_type` selection and default | `38-40` | `EXHIBITOR_TYPES`, `DEFAULT_EXHIBITOR_TYPE` | **Ported**: the three labels and the `sponsor` default. Evidence: `tests/event-sponsor.test.ts`. |
| `_default_sponsor_type_id` | `26-27` | `pickDefaultSponsorTypeId` | **Partially ported**: the highest-sequence choice of Odoo's `order="sequence desc", limit=1` search; ties and the search are the caller's. Evidence: `tests/event-sponsor.test.ts`. |
| `_compute_url` | `78-82` | `computeSponsorUrl` | **Ported**: the partner website wins, or fills an empty url. Evidence: `tests/event-sponsor.test.ts`. |
| `_compute_name`, `_compute_email`, `_compute_phone`, `_compute_image_512` | `84-98` | `synchronizeWithPartner` | **Ported** as the shared decision: keep a set sponsor value, else take the partner's. The ORM field write is the caller's. Evidence: `tests/event-sponsor.test.ts`. |
| `_compute_website_image_url` | `100-109` | `computeWebsiteImageSource`, `DEFAULT_SPONSOR_IMAGE_URL` | **Partially ported**: the sponsor, partner or default image choice and the default asset path; `website.image_url` is the website mixin's. Evidence: `tests/event-sponsor.test.ts`. |
| `_synchronize_with_partner` | `111-116` | `synchronizeWithPartner` | **Ported**: no write back to the partner. Evidence: `tests/event-sponsor.test.ts`. |
| `_compute_website_description` | `119-123` | `computeWebsiteDescription`, `isHtmlEmpty` | **Ported** for the empty-HTML fallback to the partner description. `is_html_empty` is ported from `odoo/tools/mail.py:532-545` because the compute depends on it. Evidence: `tests/event-sponsor.test.ts`. |
| `_compute_is_in_opening_hours` | `125-152` | `computeIsInOpeningHours`, `floatToTime` (`lib/opening-hours.ts`) | **Ported, verified**: not ongoing is closed, missing hours are all day, otherwise now must fall in the intersection of the event dates and today's opening window read in the event timezone, with `hour_to == 0` closing at midnight the next day. `float_to_time` is ported from `odoo/tools/date_utils.py:77-90`. Evidence: `tests/opening-hours.test.ts` replays every assertion of `test_event_date_computation` (test_sponsor_internals.py:14-55) with the same frozen times and the `event.is_ongoing` compute from `addon-event`. |
| `_compute_country_flag_url` | `154-160` | `computeCountryFlagUrl` | **Ported**: the country image url or `False`/`null`. Evidence: `tests/event-sponsor.test.ts`. |
| `_compute_website_url` | `166-171` | `computeSponsorWebsiteUrl` | **Ported** for the path given slugs: only a saved sponsor gets one. `ir.http._slug` is the caller's. Evidence: `tests/event-sponsor.test.ts`. |
| `_compute_website_absolute_url` | `173-175` | none | **Out of scope**: only calls `super`; the base url is the website published mixin's. |
| `_search_get_detail` | `177-194` | `getSponsorSearchDetail` | **Ported** for the mapping, base domain, search/fetch fields, icon and order. `_unslug` and the translated group name are inputs. Evidence: `tests/event-sponsor-search.test.ts`. |
| `get_backend_menu_id` | `200-201` | none | **Out of scope**: returns an xmlid reference. |
| `get_base_url` | `207-209` | none | **Out of scope**: delegates to the event's website base url. |
| `_prepare_jsonld_vals` | `211-232` | `prepareJsonldVals` | **Ported**: Organization or Person, the `@id` fragment, the optional description, telephone, email, url and the base-url-prefixed image. `_get_localized_absolute_url` is an input. Evidence: `tests/event-sponsor-search.test.ts`. |
| `_get_breadcrumb_items` | `234-247` | `getBreadcrumbItems` | **Ported** given the base items, event name/url/slug and the sponsor name/url: Events is always appended, then the event and exhibitors list, and the sponsor on a detail page. Evidence: `tests/event-sponsor-search.test.ts`. |
| `_build_profilepage_jsonld_vals` | `249-255` | `buildProfilePageJsonldVals` | **Ported**. Evidence: `tests/event-sponsor-search.test.ts`. |
| `_get_jsonld_dict` | `257-268` | `planSponsorJsonld` | **Partially ported**: the plan for a saved sponsor (profile page values on detail, collection page title/url on list) or nothing without a record. The collection page values are the website structured-data mixin's. Evidence: `tests/event-sponsor-search.test.ts`. |
| `event_sponsor_read` marshalling | `controllers/exhibitor.py:183-213` | `SPONSOR_READ_FIELDS`, `buildSponsorReadValues` (`lib/event-sponsor-search.ts`) | **Partially ported**: the read field list, the country name/id fallbacks, the sponsor-type values, the event flags and the hour strings. The read, sudo, RPC and `format_duration` are the caller's. Evidence: `tests/event-sponsor-search.test.ts`. |

### `event.sponsor.type` (`models/event_sponsor_type.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_default_sequence` | `12-13` | `defaultSponsorTypeSequence` | **Ported** given the highest sequence: highest plus one, 1 when empty. The search is the caller's. Evidence: `tests/event-sponsor.test.ts`. |
| `display_ribbon_style` selection and default | `17-21` | `SPONSOR_RIBBON_STYLES`, `DEFAULT_SPONSOR_RIBBON_STYLE` | **Ported**: the four labels and the `no_ribbon` default. Evidence: `tests/event-sponsor.test.ts`. |

### `event.event` (`models/event_event.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_sponsor_count` | `21-25` | `computeSponsorCount` | **Ported** given the `_read_group` counts: the count of the event or 0. The grouping is the caller's. Evidence: `tests/event-event.test.ts`. |
| `_compute_exhibitor_menu` | `27-35` | `computeExhibitorMenu` | **Ported**: a changed event type wins, then a changed website menu or a false exhibitor menu turns it on, no website menu turns it off, otherwise unchanged. Evidence: `tests/event-event.test.ts`. |
| `toggle_exhibitor_menu` | `41-42` | none | **Out of scope**: a field write. |
| `copy_event_menus` | `44-47` | none | **Out of scope**: record copy and menu reparenting. |
| `_get_menu_update_fields` | `49-50` | `addExhibitorMenuField` | **Ported**: the inherited fields plus `exhibitor_menu`. Evidence: `tests/event-event.test.ts`. |
| `_update_website_menus` | `52-56` | `shouldUpdateExhibitorMenuEntry` | **Partially ported**: the menu/field filter guard. Creating or writing the menu entry is the caller's. Evidence: `tests/event-event.test.ts`. |
| `_get_menu_type_field_matching` | `58-61` | `addExhibitorMenuTypeField` | **Ported**: `exhibitor` maps to `exhibitor_menu`. Evidence: `tests/event-event.test.ts`. |
| `_get_website_menu_entries` | `63-66` | `exhibitorMenuEntry` | **Partially ported**: the appended tuple (translated label, `/event/<slug>/exhibitors`, hidden, sequence 60, type exhibitor). The slug and translation are the caller's. Evidence: `tests/event-event.test.ts`. |

### `event.type` and `website.event.menu`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `event.type._compute_exhibitor_menu` | `models/event_type.py:15-18` | `computeEventTypeExhibitorMenu` | **Ported**: mirrors `website_menu`. Evidence: `tests/event-event.test.ts`. |
| `website.event.menu.menu_type` selection add | `models/website_event_menu.py:10-13` | `MENU_TYPE_EXHIBITOR`, `MENU_TYPE_EXHIBITOR_LABEL`, `MENU_TYPE_EXHIBITOR_ONDELETE` | **Ported** as the selection value, label and ondelete constant; the schema is storage. Evidence: `tests/event-event.test.ts`. |

### `website` (`models/website.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_search_get_details` | `7-11` | `appendSponsorSearchDetail` | **Ported**: a `sponsor` search type appends the sponsor detail, others keep the inherited list. Evidence: `tests/event-sponsor-search.test.ts`. |

### Exhibitors controller (`controllers/exhibitor.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_event_sponsors_base_domain` | `17-24` | `getEventSponsorsBaseDomain` (`frontend.ts`) | **Ported**: the event's exhibitor/online sponsors, restricted to published ones for non event users. Evidence: `tests/frontend.test.ts`. |
| `event_exhibitors` route | `30-40` | none | **Out of scope**: HTTP route, model converter and rendering. |
| `_event_exhibitors_get_values` search defaults and domain | `42-71` | `defaultExhibitorSearches`, `buildExhibitorsSearchDomain` | **Partially ported**: the three defaulted search keys and the domain composition (name-or-description, country ids, sponsor type ids). The searches are the caller's. Evidence: `tests/frontend.test.ts`. |
| `_event_exhibitors_get_values` category grouping | `73-101` | `compareSponsorsForCategory`, `categorizeSponsors`, `collectSponsorFilterValues` | **Partially ported**: the sort key, grouping by sponsor type in first-seen order, published-first shuffling for event users, whole-group shuffling otherwise (shuffle injected because `random.sample` is impure), and the unique sponsor types and name-sorted countries of all sponsors. Sudo searches and rendering values are the caller's. Evidence: `tests/frontend.test.ts`. |
| `event_exhibitor` route | `128-138` | none | **Out of scope**: HTTP route, access check and rendering. |
| `_event_exhibitor_get_values` | `140-177` | `buildOtherSponsorsDomain`, `compareOtherSponsors`, `parseWidescreenOption`, `OTHER_SPONSORS_LIMIT` | **Partially ported**: the other-sponsors domain, the reverse sort key (published, opening hours, same country, sponsor type sequence, random), the widescreen option parsing and the 30-sponsor slice. Searches, `randint` and rendering are the caller's. Evidence: `tests/frontend.test.ts`. |
| `_get_search_countries` | `219-227` | `collectSearchIds`, `parseLiteralIdList` | **Partially ported**: the posted form ids merged with the `literal_eval` search ids, deduplicated; the `res.country` search that filters and orders them is the caller's. Malformed or non-id literals are ignored like Odoo's `except Exception`. Evidence: `tests/frontend.test.ts`. |
| `_get_search_sponsorships` | `229-237` | `collectSearchIds`, `parseLiteralIdList` | **Partially ported**: same id merge for `event.sponsor.type`; the search is the caller's. Evidence: `tests/frontend.test.ts`. |

### Exhibitor connect interaction (`static/src/interactions/exhibitor_connect.js`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `static selector` | `8` | `EXHIBITOR_CONNECT_SELECTOR` | **Ported** constant. Evidence: `tests/frontend.test.ts`. |
| `setup` decision | `15-20` | `shouldOpenExhibitorConnectDialog` | **Ported** with boolean flags: the closed dialog opens unless the user is an event manager or both the event and the sponsor are ongoing. The dataset string coercion is the caller's. Evidence: `tests/frontend.test.ts`. |
| `onClick` | `22-28` | none | **Out of scope**: redirects or opens the dialog service. |
| `openClosedDialog` | `30-33` | none | **Out of scope**: the dialog service. |
| Closed dialog `fetchSponsor` | `static/src/components/exhibitor_connect_closed_dialog/exhibitor_connect_closed_dialog.js:34-57` | none | **Out of scope**: RPC and date formatting. |

### Odoo tests

| Odoo test | Rewrite evidence | Status |
| --- | --- | --- |
| `test_sponsor_internals.py` `test_event_date_computation` (`:14-55`) | `tests/opening-hours.test.ts` | **Ported**: every frozen-time assertion for `sponsor.is_in_opening_hours` and `event.is_ongoing`, including `hour_from = 0` and `hour_to = 0`. |
| `tests/common.py` sponsor fixture | none | **Out of scope**: record creation. |

## Gaps

- The addon's models, tables, controllers, routes, views, reports, security, data and demo files, assets and translations are not ported. Only the pure decisions listed above are.
- ORM concerns stay with the caller everywhere: recordset iteration, searches, sudo, read/write/create/unlink, grouped reads, cache invalidation, commits and RPC.
- The `website` and `website_event` mixins are not ported: `website.image_url`, `_get_localized_absolute_url`, `_render_jsonld`, the collection page JSON-LD builder, `_slug`/`_unslug`, the published and searchable mixins and the website menu model.
- `event.is_ongoing` is an input, not recomputed: it is the event addon's own compute (`addon-event`), used by the test only.
- Timezone conversion uses `Intl` and follows zoneinfo's `fold=0` for ambiguous and non-existent wall times; exotic historical offsets are as accurate as the runtime's ICU data. The Odoo test's July Brussels times are exact.
- `literal_eval` is approximated for id lists: JSON lists, tuples, sets and lists with numeric strings are read; other Python literals are ignored. The subsequent recordset search and its ordering are the caller's.
- `random.sample` and `randint` are impure; the grouping takes an injected shuffle and the other-sponsors comparator takes the drawn number.
- `format_duration` (hour strings, event start remaining) is a caller format; `buildSponsorReadValues` receives the formatted strings.
- The browser interaction's dataset values are strings in OWL; `shouldOpenExhibitorConnectDialog` takes the booleans the caller derives.
- `hour_from`/`hour_to` negative or above 24 values are not validated by the addon; `floatToTime` keeps Odoo's arithmetic, including `time.max` for 24.0.
