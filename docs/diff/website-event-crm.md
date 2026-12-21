# Website event CRM behavior

Pure `website_event_crm` behavior lives in
`packages/addon-website-event-crm/lib/` and is exported from
`@odoo/addon-website-event-crm`. The functions take plain values: no ORM,
recordset, database or translation. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/website_event_crm/` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a
running Odoo.

## Scope

The `event.registration` extensions of `website_event_crm`. Views, demo
data, mail, controllers and ORM/DML are out of scope. The `event_crm` super
values are inputs: `@odoo/addon-event-crm` is not part of this worktree's
package graph (it is ported on its own wave branch), so the functions extend a
caller-supplied super result instead of calling it. The question type is
`@odoo/addon-event`'s `QuestionType`.

## models/event_registration.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Lead description with answers | `_get_lead_description_registration` (`:11-22`) | `extendLeadDescriptionRegistration` in `lib/event-registration.ts` | **Ported**: the event_crm line, then `Questions<br/>`, then one `  - <title><br/><value>` per answer. A `simple_choice` reads `value_answer_id.name`, every other type reads `value_text_box`; every value line is indented four spaces and lines are joined with `<br/>`. The markupsafe escaping is preserved: the base line, the joined answers and the answer values are Markup (raw), the title and the label are escaped. Evidence: `tests/event-registration.test.ts`, 7 tests, after `test_event_registration_lead_description` (`tests/test_event_registration.py:49-103`). Gaps: the base line is the caller's `@odoo/addon-event-crm` result; `_("Questions")` is the English label (translation not ported); a missing `value_answer_id` name renders `False`, like Python `%s` of an empty recordset. |
| Description fields | `_get_lead_description_fields` (`:24-27`) | `extendLeadDescriptionFields` in `lib/event-registration.ts` | **Ported**: `registration_answer_ids` is appended after the event_crm fields; the base list is not mutated. Evidence: `tests/event-registration.test.ts`, 2 tests. |
| Lead values from the visitor | `_get_lead_values` (`:29-36`) | `extendLeadValues` in `lib/event-registration.ts` | **Ported**: `visitor_ids` receives the registration visitor and `lang_id` its language id, each only when the visitor (and language) is set. Evidence: `tests/event-registration.test.ts`, 4 tests, after `test_visitor_language_propagation` (`tests/test_event_registration.py:147-185`). Gaps: the base values are caller input; the `crm.lead` create/write is out of scope. |

## Views and data

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Per-order lead creation visibility | `views/event_lead_rule_views.xml` (`event_lead_rule_view_tree`, `event_lead_rule_view_form`) | none | **Out of scope**: view XML attributes only (`column_invisible` set to `False`, `invisible` set to `0`); views are not ported. |
| Demo lead rule | `data/event_crm_demo.xml` (`event_lead_rule_1`) | none | **Out of scope**: demo data. |

## Unknown

- No runtime differential against Odoo was run: expected values come from the
  pinned source and markupsafe's documented escaping.
- The ORM grouping, record capture and user rights of the Odoo tests are not
  modelled; the pure functions are tested directly.
- Translations are not ported: all strings are English.
- The order of `registration_answer_ids` is the caller's record order;
  Odoo's one2many ordering is not reproduced.
- No Odoo test covers a `simple_choice` answer with a missing answer record;
  `False` is inferred from Python string formatting.

## Intentional differences

- Odoo's empty recordset and `False` are `null`; record ids are `bigint`.
- `_get_lead_values` mutates the super dictionary; `extendLeadValues`
  returns a copy.
- `visitor_ids` is the normalized many2many id list, not a recordset.
- `extendLeadDescriptionRegistration` receives the already-rendered event_crm
  line as Markup, so it is never escaped twice.
