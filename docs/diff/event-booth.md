# Event booths

## Scope

Odoo 20 `event_booth` extends `event` with booth categories, booth
templates on event types, event booths and their synchronization into an
event. Storage already exists in `packages/pkg-db`; storage is not
behavior. This slice ports the pure behavior of the addon's model files into
`packages/addon-event-booth`, a deep module with `index.ts` as its only
public entry point and `lib/` private. The package has no runtime
dependency: the port reproduces the Odoo values as plain data, so it does not
import `addon-event`.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-event-booth` sits in tier 4, above `addon-event` (tier 3), matching
the `event_booth` manifest dependency on `event`.

Out of scope: views, security, data/demo XML, i18n, assets, the mail
templates and subtypes, and every ORM write, onchange application, access
rule and UTM/mail wiring.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; `addons/event_booth/models/` and
`addons/event_booth/tests/` unless stated otherwise.

"Ported" means the pure body is in `addon-event-booth` and unit-tested; it
does not mean the ORM wiring is ported. A recordset is one value in the port:
the caller loops, and Odoo's `False` is `null`.

## Method mapping

### `event_booth.py` and `event_booth_category.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_contact_name` | `event_booth.py:30-34` | `computeContactName` | **Ported**: an empty renter name takes the partner name, a filled one is kept. Evidence: `tests/test_event_booth_internals.py:14-56` (`test_event_booth_contact`): initial values from the customer, then a direct email write sticks, a cleared phone stays empty and a partner change fills only the empty fields. |
| `_compute_contact_email` | `event_booth.py:36-40` | `computeContactEmail` | **Ported**: same rule for the email. Evidence: `test_event_booth_internals.py:40-56`. |
| `_compute_contact_phone` | `event_booth.py:42-46` | `computeContactPhone` | **Ported**: same rule for the phone. Evidence: `test_event_booth_internals.py:40-56`: after the partner change the phone is the second customer's. |
| `_compute_is_available` | `event_booth.py:48-51` | `computeIsAvailable` | **Ported**: available only in the 'available' state. Evidence: `tests/test_event_internals.py:61-92` counts available booths as their state changes. |
| `_search_is_available` | `event_booth.py:53-56` | `searchIsAvailable` | **Ported** as the domain, null where Odoo returns NotImplemented: only `in` and `not in` are supported, mapped to the state. Odoo ignores the searched value; no Odoo test. |
| `state` selection and default | `event_booth.py:24-27` | `BOOTH_STATES`, `DEFAULT_BOOTH_STATE` | **Ported**: the two values and the 'available' default. No Odoo test covers the default. |
| `create`, `write` | `event_booth.py:58-70` | — | **Out of scope**: ORM writes; they post the confirmation message. |
| `_post_confirmation_message`, `action_confirm`, `_action_post_confirm` | `event_booth.py:72-87` | — | **Out of scope**: mail rendering and posting, and the write of the confirmation values. |
| `active`, `sequence` defaults | `event_booth_category.py:13-15` | `BOOTH_CATEGORY_DEFAULTS` | **Ported**: active true, sequence 10. No Odoo test. |
| name, description, booth ids fields | `event_booth_category.py:14-18` | — | **Out of scope**: field storage, translation and access groups. |

### `event_event.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_event_booth_ids` | `event_event.py:27-54` | `planEventBoothSync` | **Ported** as the one2many command plan: available booths are unlinked, template lines are created from the whitelisted fields, reserved booths are kept; the empty event without type is the empty plan. Evidence: `tests/test_event_internals.py:18-93` (`test_event_configuration_booths_from_type`): after the type change the event keeps the reserved custom booth, drops the available one and gains the Standard and Premium booths (3 booths, 2 available). Applying the commands is the caller's. |
| `_get_booth_stat_count` | `event_event.py:56-67` | `getBoothStatCount` | **Ported**: groups the read_group rows per event; the available row is recorded and the total sums every state. The `_read_group` SQL is the caller's. Evidence: `test_event_internals.py:61-92` through the counts. |
| `_compute_event_booth_count` | `event_event.py:69-79` | `computeEventBoothCount` | **Ported**: a stored event reads the grouped counts (missing event zero), a new event counts and filters its booths in memory. Evidence: `test_event_internals.py:61-92`: 2/2 after creation, 2/1 after one booth is sold, 3/2 after the type change. |
| `_compute_event_booth_category_ids` | `event_event.py:81-84` | `computeEventBoothCategoryIds` | **Ported**: the distinct booth categories, empty category dropped. Evidence: `test_event_internals.py:63` (one standard category) and `:93` (standard plus premium). Odoo returns a recordset; `mapped` documents its order as arbitrary. |
| `_compute_event_booth_category_available_ids` | `event_event.py:86-89` | `computeEventBoothCategoryAvailableIds` | **Ported**: the distinct categories of available booths only. Evidence: `test_event_internals.py:93`: both categories have an available booth after the type change. |

### `event_type_booth.py` and `event_type.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_default_booth_category` | `event_type_booth.py:11-15` | `defaultBoothCategory` | **Ported**: the only category when exactly one exists. The search (active categories, like `search([])`) is the caller's. No Odoo test. |
| `_get_event_booth_fields_whitelist` | `event_type_booth.py:25-27` | `EVENT_BOOTH_FIELDS_WHITELIST`, `typeBoothCreateValues` | **Ported**: `name` and `booth_category_id`, with the create values writing the many2one as its id. Evidence: `test_event_internals.py:83-91` reads the copied booth names. |
| `event_type_booth_ids` field | `event_type.py:10-12` | — | **Out of scope**: field storage. |

## Verified versus unknown

**Verified** by `packages/addon-event-booth/tests/` (19 tests across 3
files): the three contact computes with the mixed-contact sequence of the
Odoo test, the availability compute and its search domain, the booth state
and category defaults; the booth sync plan for an empty event, a type without
booths, no type, and the type change of the Odoo test with its resulting
counts and categories; the grouped stat counts, the stored and in-memory
count computes, and the category computes. Expected values are transcribed
from the Odoo source and the cited Odoo tests; no differential run against a
live Odoo is included in this slice.

**Unknown**: the ORM compute/store/`depends` wiring and recompute triggers
(`_compute_event_booth_ids` depends only on `event_type_id`, so changing a
type's template lines does not resynchronize existing events);
multi-record recordsets; the order of `mapped` category ids (documented as
arbitrary); unsaved (NewId) booth records in onchange mode; translations; and
the `read_group` SQL domain, which is the caller's.

## Intentional differences

- Odoo's `False` is `null` (strings, many2one values); ids are `bigint`.
- One record at a time: Odoo loops over a recordset, the caller loops here.
- `planEventBoothSync` returns Odoo's unlink and create commands as data
  instead of assigning `event_booth_ids`.
- `computeEventBoothCategoryIds` and `computeEventBoothCategoryAvailableIds`
  keep first-appearance order where Odoo returns an arbitrarily ordered
  recordset.
- `searchIsAvailable` returns null instead of `NotImplemented` and does not
  take the ignored searched value.
