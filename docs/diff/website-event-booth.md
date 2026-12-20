# Website event booth

## Scope

Odoo 20 `website_event_booth` is the website layer of `event_booth`: it adds
a booth menu to the event website, an exhibitor registration flow (booth
selection, contact details, confirmation) and the JSON-RPC availability
endpoints. This slice ports the pure, DB-free behavior into
`packages/addon-website-event-booth`, a deep module with one public entry
point, `index.ts`, and a private `lib/`. Tests import only the root file.

The package has no runtime dependency. Neither `addon-website-event` nor
`addon-event-booth` exists in this tree at this wave, so the values the Odoo
`super()` calls provide are plain parameters and the port reproduces the
Odoo results as data. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-website-event-booth` sits in tier 4, the
same tier as the two peer addons in their own worktrees.

Out of scope: views, data/demo XML, security, i18n, static assets and the
frontend JS interaction, the controllers, routes and HTTP exceptions, and
every ORM/DML operation (searches, browses, creates, writes, unlinks, copies,
`sudo`, commits) and the mail templates.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; `addons/website_event_booth/` unless stated otherwise. Odoo
tests are `addons/website_event_booth/tests/`.

"Ported" means the pure body is in `addon-website-event-booth` and
unit-tested; it does not mean the ORM wiring, views, data, controllers or DML
around it are ported. A recordset is one value in the port: the caller loops.
Odoo `False` is `null`, ids are `bigint` and a domain is a list of
`(field, operator, value)` triples.

## Method mapping

### `event.event` (`models/event_event.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `exhibition_map` | `10` | none | **Out of scope**: image storage and its resize options. |
| `booth_menu` | `12-14` | none (its compute below) | **Out of scope**: stored field with a compute inverse; the compute decision is ported. |
| `booth_menu_ids` | `15-17` | `BOOTH_MENU_DOMAIN` | **Ported** for the domain `[('menu_type', '=', 'booth')]`; the one2many storage is out of scope. |
| `_compute_booth_menu` | `19-27` | `computeEventBoothMenu` | **Ported**: a type change copies the type booth menu first; otherwise a website menu turned on, or on with no booth menu, forces the booth menu on; a website menu off forces it off; an unchanged event keeps its value. The origin record supplies the stored pre-write values. No dedicated Odoo test; derived from the source. |
| `toggle_booth_menu` | `33-34` | none | **Out of scope**: a write. |
| `copy_event_menus` | `36-39` | none | **Out of scope**: ORM copy and the parent menu write. |
| `_get_menu_update_fields` | `41-42` | `getMenuUpdateFields` | **Ported**: the super fields plus `booth_menu`, appended last. No dedicated Odoo test. |
| `_update_website_menus` | `44-48` | `shouldUpdateBoothMenuEntry` | **Partially ported**: the guard (an event with a root menu, updated when no field filter is given or it is in the booth_menu filter). Creating and unlinking the menus is the caller's. |
| `_get_menu_type_field_matching` | `50-53` | `getMenuTypeFieldMatching` | **Ported**: the super map plus `booth: 'booth_menu'`, added last. |
| `_get_website_menu_entries` | `55-59` | `getBoothWebsiteMenuEntries` | **Ported**: the super entries plus ("Become exhibitor", `/event/<slug>/booth`, no xml_id, sequence 90, type booth, no parent). The translated name and the slug are the caller's. |

### `event.type` (`models/event_type.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `booth_menu` | `10-12` | none (its compute below) | **Out of scope**: stored field with a compute inverse. |
| `_compute_booth_menu` | `14-17` | `computeTypeBoothMenu` | **Ported**: the booth menu follows the website menu. No dedicated Odoo test. |

### `website.event.menu` (`models/website_event_menu.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `menu_type` selection add | `10-11` | `BOOTH_MENU_TYPE`, `BOOTH_MENU_TYPE_LABEL`, `BOOTH_MENU_ONDELETE` | **Ported** as the value `booth`, its label "Event Booth Menus" and the `cascade` ondelete. The field storage is out of scope. |

### Controller values (`controllers/event_booth.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `event_booth_main` | `15-24` | none | **Out of scope**: route, access check, render and the seo object. Its selection values are in `computeBoothMainValues`. |
| `event_booth_register` | `26-36` | `buildBoothRegisterFormUrl` | **Partially ported**: the redirect URL with the comma-joined booth ids and the category, encoded in dict order like `werkzeug.urls.url_encode`. Reading the form list and redirecting are the caller's. |
| `event_booth_contact_form` | `38-47` | none | **Out of scope**: route, the `NotFound` guard and the render. |
| `_prepare_booth_contact_form_values` | `49-76` | `computeDefaultContact` | **Partially ported** for the default contact (`52-67`): a logged user's partner name/email/phone, a public visitor's name/email/mobile (mobile, not phone), or nothing. The browses, `event.sudo()`, `hide_sponsors` and the quoted `redirect_url` are the caller's. |
| `event_booth_registration_confirm` | `78-90` | none (its pure pieces are ported below) | **Out of scope**: route, JSON response and the `action_confirm` write. |
| `_get_requested_booths` | `92-101` | `planRequestedBooths`, `requestedBoothsDomain` | **Ported**: the search domain, and the kept booths only when the ids equal the requested list exactly and the booths share one non-empty category (Odoo's many2one union drops empty values). The JSON decoding and the search are the caller's. |
| `_check_booth_registration_values` | `103-118` | `computeBoothRegistrationError` | **Ported** for the decisions and their order: no booth, then a given missing category, then a public user's normalized email already linked to a partner. Email normalization and the partner search are caller inputs. |
| `_prepare_booth_main_values` | `120-133` | `computeBoothMainValues` | **Ported** for the selection: the chosen available category, else the first available one, else none; the raw booth ids string kept only when the requested category is the chosen one and the ids are set (Odoo's `False == False` keeps them when no category was requested). The record values in the template context are the caller's. |
| `_prepare_booth_registration_values` | `135-136` | none | **Out of scope as an alias**: it only delegates to the partner values below. |
| `_prepare_booth_registration_partner_values` | `138-159` | `prepareBoothRegistrationValues`, `computeBoothPartnerAdditionalValues` | **Partially ported**: the partner choice (public: the partner of the normalized email, none without one; logged: the user partner) and each empty posted contact value filled from the partner; the additional values keyed by normalized email with the posted phone and name and the active language. Normalization, the partner find-or-create and `sudo` are the caller's. Evidence: `tests/test_event_booth.py:26-41` registers as a public user with lang `fr_FR` and asserts the contact keeps `fr_FR`. |
| `_prepare_booth_registration_success_values` | `161-170` | `buildBoothRegistrationSuccess` | **Ported**: the success flag, the event name and the contact payload. Odoo returns `json.dumps`; serializing is the caller's. |
| `check_booths_availability` | `172-179` | `computeUnavailableBooths` | **Ported**: no requested id answers `{}`, otherwise the unavailable ids. The browse is the caller's. |
| `get_booth_category_available_booths` | `181-192` | `availableBoothsDomain`, `boothChoiceValues` | **Ported**: the event/category/available domain and the id/name rows. The search is the caller's. |

## Verified versus unknown

**Verified** by `packages/addon-website-event-booth/tests/` (51 tests across
3 files): both booth menu computes with the type-change precedence and the
website menu on/off branches, the menu update fields and type matching, the
exhibitor menu entry, the update guard and the create/unlink entry plan, the
booth menu domain and selection constants; the additional partner values with
the active language of the Odoo test, the registration contact values for a
public and a logged user, the default contact branches including the visitor
mobile key, the registration error order and conditions, the success payload;
the booth main selection with its `False == False` and default-category
quirks, both search domains, the requested-booth id and category checks
including the empty-category union, the availability payload with its empty
dict, the booth choice rows and the register redirect URL. Expected values are
transcribed from the Odoo source and the cited Odoo test; no differential run
against a live Odoo is included in this slice.

**Unknown**: the ORM compute/store/`depends` wiring and its recompute
triggers; multi-record recordsets; translations; the order of `mapped` and
many2one unions (documented as arbitrary); the `event.booth` search order,
which the requested-id comparison depends on (the port assumes the caller
passes the search result); the browse behavior for missing booth ids; email
normalization and partner matching; and the website page/view/menu creation
behind the menu entries.

## Intentional differences

- Odoo's `False` is `null` (strings, many2one values); ids are `bigint`.
- One record at a time: Odoo loops over a recordset, the caller loops here.
- `buildBoothRegistrationSuccess` returns the payload object instead of the
  `json.dumps` string.
- `shouldUpdateBoothMenuEntry` and `planBoothMenuEntry` return decisions and
  plans instead of creating or unlinking menus.
- `computeBoothMainValues` keeps the raw `booth_ids` query string, which is
  what the template and the frontend JS read, instead of a recordset.
- Email normalization is an input, so the port does not reimplement the
  shared helper.
