# Mass mailing event SMS

## Scope

Odoo 20 `mass_mailing_event_sms` (Event Attendees SMS Marketing) extends
`event.event` with two methods, `action_mass_mailing_attendees` and
`action_invite_contacts`, each of which takes the action returned by super()
and replaces its `view_id` with the id of
`mass_mailing_sms.mailing_mailing_view_form_mixed`, so the mixed SMS/mail
form view is used instead of the prioritized one. The whole addon is one
20-line Python file: `addons/mass_mailing_event_sms/models/event.py`, plus
views and i18n. This slice adds the pure behavior in
`packages/addon-mass-mailing-event-sms`: one root entry point,
`packages/addon-mass-mailing-event-sms/index.ts`, with `lib/` private. Tests
import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-mass-mailing-event-sms` sits in tier 5,
above `addon-event` (tier 3) and `addon-sms` (tier 4), matching the
`mass_mailing_event_sms` manifest dependencies (`event`, `mass_mailing`,
`mass_mailing_event`, `mass_mailing_sms`, `sms`). The package declares no
workspace dependency: the port takes plain values (the action dict and the
mixed view id), so the tier order, not an import, represents the Odoo
dependency.

Out of scope: views, data, i18n, and ORM/DML.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; `addons/mass_mailing_event_sms/models/event.py` unless
stated otherwise.

"Ported" means the pure body is in `addon-mass-mailing-event-sms` and
unit-tested; it does not mean the ORM wiring, the super() call, the
env.ref lookup or the action opening is ported.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `action_mass_mailing_attendees` | `10-13` | `planMassMailingAttendeesAction` | **Ported, verified**: the super action dict is an input and its `view_id` key is replaced (not merged) with the mixed view id (:12). Returning/opening the action is the caller's. No Odoo test covers this method directly; cases derive from the source. |
| `action_invite_contacts` | `16-19` | `planInviteContactsAction` | **Ported, verified**: same transform as above (:18). No Odoo test covers this method directly; cases derive from the source. |

Both methods share the implementation `applyMixedMailingView` (exported
alias). The `env.ref('mass_mailing_sms.mailing_mailing_view_form_mixed').id`
lookup (:12, :18) is not ported: the mixed view id is an input. The
super() calls (`mass_mailing_event`'s `action_mass_mailing_attendees` /
`action_invite_contacts`) are not ported: their action dicts are inputs.

## Verified versus unknown

**Verified** by `packages/addon-mass-mailing-event-sms/tests/` (6 tests
across one file): view_id is set to the mixed view id, an existing view_id
is replaced rather than merged, the base action is not mutated, context and
other keys pass through untouched, the aliases agree, and the mixed view XML
id constant matches Odoo. Expected values are transcribed from the Odoo
source. No differential run against a live Odoo is included in this slice.

**Unknown**:
- The exact dict the super() calls return (readable-field filtering,
  `default_mailing_domain`, `_` translation of subjects, `use_exclusion_list`):
  they are inputs.
- The mixed view id value (`env.ref(...).id`): it is an input.
- The views bound to the mixed form view and the JS/OWL behavior behind it.
- Internationalization of action names and view bindings.
- Access rights on `event.event`, `mailing.mailing` and `event.registration`.

## Intentional differences

- The action is a plain readonly dict; Odoo mutates the super() result in
  place, the port returns a new dict.
- `view_id` is a plain `number`; ORM record ids elsewhere are `bigint`.
- Context keys and other action keys keep Odoo's names and pass through
  unchanged.

## Gaps

- `event.event.action_mass_mailing_attendees` / `action_invite_contacts`
  storage-backed behavior (ORM, views, env.ref, super() action construction,
  opening the action): out of scope; only the pure view_id replacement is
  ported.
- `addons/mass_mailing_event_sms/tests/test_mailing_event.py`
  (`test_mailing_event_computed_fields_form`): asserts Odoo Form-view
  behavior (`literal_eval(mailing_form.mailing_domain)` after setting
  `mailing_type='sms'`) on `mailing.mailing`. This is ORM/Form/UI behavior
  of `addon-mail`/`addon-mass-mailing`/`addon-sms`, not a pure helper in
  this addon, so it is not ported here. Recorded as a gap.

## Evidence

- `odoo-old/addons/mass_mailing_event_sms/models/event.py`
- `odoo-old/addons/mass_mailing_event_sms/__manifest__.py`
- `odoo-old/addons/mass_mailing_event_sms/tests/test_mailing_event.py`
- `odoo-old/addons/mass_mailing_event/models/event_event.py`
  (`action_mass_mailing_attendees`, `action_invite_contacts`)
- `odoo-old/addons/mass_mailing_sms/views/mailing_mailing_views.xml`
  (`mailing_mailing_view_form_mixed`)
- The tests under `packages/addon-mass-mailing-event-sms/tests/`
