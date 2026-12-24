# HR skills event

## Scope

Odoo 20 `hr_skills_event` ("Skills Events", hidden, auto-install; depends on
`hr_skills` and `event`) links training events to employee resume lines: it
registers the current employee as an attendee of events created from the
"Onsite Courses" action, and extends `hr.resume.line` with an onsite course
type, an event, an event-derived name and an onsite color. The Python is
`models/event_event.py` (25 lines) and `models/hr_resume_line.py` (35); the
JavaScript is a browser tour (`static/tests/tours/onsite_skill_tour.js`, 111
lines).

The behavior lives in `packages/addon-hr-skills-event` (entry point
`index.ts`, implementation private under `lib/`). The addon tier is declared
in `.dependency-cruiser.cjs`: tier 4, above `addon-hr-skills` (tier 2) and
`addon-event` (tier 3). `package.json` declares both bridge packages: the
pure functions import `@odoo/addon-hr-skills` (`computeResumeLineColor` for
the `super()` call of `_compute_color`) and the `EventDomain` type from
`@odoo/addon-event`.

The storage already exists: the `hr_skills_event` sidecar of
`hr_resume_line` (`event_id`) is in
`packages/pkg-db/prisma/models/hr_skills_event/sidecars.prisma`; the
`course_type` selection value is stored with the base column. Storage is not
behavior.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/hr_skills_event/` unless stated otherwise).
"Ported" means the pure body is in `addon-hr-skills-event` and unit-tested
against plain values; it does not mean the ORM wiring, the searches, the
database, the translations or the views are ported. There is no differential
run against a running Odoo in this slice.

## Method mapping

### `event.event` (`models/event_event.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `create` (override) | `9-25` | `planOnsiteRegistrations` | **Ported** as a plan: when `hr_skills_event_add_employee` is in the context (:15), the employee id is `default_employee_id or env.user.employee_id.id` (:17, Python `or`), the employee is found with `[('id', '=', employee_id), ('work_contact_id', '!=', False)]` limit 1 (:18), and one registration `{partner_id, event_id}` is planned per event whose `registration_ids.partner_id` does not already contain the partner (:20-23). Evidence: `test_onsite_event_created_from_action` (:20-39) asserts the current user's employee is registered; `tests/event-registration.test.ts` ports it plus the default override, falsy default, missing work contact, unfound default, no user employee and already-registered cases. **Gaps**: `super().create`, the employee search and `event.registration.create`. |

### `hr.resume.line` (`models/hr_resume_line.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `event_id` field (`domain`, `context`) | `9-14` | `resumeLineEventDomain`, `isOnsiteEventForEmployee`, `HR_SKILLS_EVENT_ADD_EMPLOYEE` | **Ported** for the domain value (:12), its predicate (a registration whose partner has the employee among `employee_ids`) and the context key (:13). Storage exists (sidecar). **Out of scope**: `store`, `readonly`, `index='btree_not_null'`, the compute link and the form context wiring. |
| `course_type` `selection_add` | `15-18` | `ONSITE_COURSE_TYPE_SELECTION`, `ONSITE_COURSE_TYPE` | **Ported** as the selection fragment `{onsite: 'Onsite'}`. **Gap**: `ondelete={'onsite': 'cascade'}` is ORM storage behavior. Evidence: no Odoo test; `tests/hr-resume-line.test.ts` asserts the map. |
| `_onchange_event_id` | `20-23` | `computeResumeLineNameFromEvent` | **Ported**: an unnamed line takes the event name; a named line or no event keeps it. The onchange transport is the caller's. Evidence: no Odoo test; the cases derive from the source. |
| `_compute_event_id` | `25-29` | `computeResumeLineEventId` | **Ported** for the loop body: only a non-onsite line is assigned an empty event, an onsite line is left untouched. **Unknown**: the ORM fallback for an unassigned stored compute (`odoo/orm/fields.py`) can still clear an onsite line recomputed from scratch. Evidence: no Odoo test; the cases derive from the source. |
| `_compute_color` | `31-35` | `computeResumeLineEventColor` | **Ported**: the `hr_skills` compute runs first (:32) and an onsite line is `#714a66`. The base port is `computeResumeLineColor` in `addon-hr-skills`. Evidence: no Odoo test; `tests/hr-resume-line.test.ts` checks the onsite override, the external base color and an untouched other type. |

### `event_training_onsite_action` (`views/event_event_views.xml`)

| Odoo 20 definition | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| action `domain` | `7` | `ONSITE_EVENT_ACTION_DOMAIN`, `isOnsiteEvent` | **Ported** as the domain value and its predicate: an event with at least one registration whose partner is an employee contact (`partner_id.employee = True`). Evidence: `test_onsite_event_created_from_action` (:35-39) asserts the registered event is in the searched action domain; `tests/event-domain.test.ts` ports it. |
| action `context` | `8` | `HR_SKILLS_EVENT_ADD_EMPLOYEE` | **Ported** as the context key constant that `planOnsiteRegistrations` takes as a boolean. The action dictionary itself is data. |
| action record, `view_mode`, help, menu | `3-16`, `views/hr_views.xml:1-15` | none | **Out of scope**: window action data, menus and views. |

### Views and JavaScript

| Odoo 20 code | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| form/list/kanban attributes (`invisible`, `column_invisible`, `decoration-primary`) | `views/hr_resume_line_views.xml:1-51` | none | **Out of scope**: view attributes `course_type != 'external'`, `course_type != 'onsite'` and `course_type == 'onsite'`; the computes behind them are ported. |
| `hr_skills_event_onsite_tour` | `static/tests/tours/onsite_skill_tour.js:1-111` | none | **Out of scope**: browser tour registry and steps; `test_onsite_employee_registration` (:10-18) is an `HttpCase` tour test. |

## Gaps

- ORM and DML: `super().create`, the `hr.employee` search, `event.registration.create`, stored-compute wiring and recompute triggers, the onchange transport and `ondelete` cascade.
- Views, data and assets: the window action (domain and context strings), menus, form/list/kanban attributes, the manifest's asset bundles and the tour.
- Translations: the "Onsite" label is the English source string; the `_()` lookup is the caller's.
- Unknown: the stored-compute fallback when `_compute_event_id` assigns nothing; no differential run against a live Odoo registry.
