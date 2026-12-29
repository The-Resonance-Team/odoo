# mass_mailing_event

The pure `mass_mailing_event` behavior lives in
`packages/addon-mass-mailing-event/lib/` and is exported from
`@odoo/addon-mass-mailing-event`. Action execution, env.ref lookups, views,
i18n and ORM/DML are not ported. Odoo references are to the pinned `odoo-old`
20.0 checkout at commit `67611077d3ee`.

"Verified against source" means the unit tests assert the behavior derived from
the cited source; it is not a differential claim against a running Odoo.

## Scope

`addons/mass_mailing_event/models/event_event.py` (33 lines) and
`addons/mass_mailing_event/models/event_registration.py` (18 lines). The views
(`views/event_views.xml`), the `event.event`/`event.registration` storage and
the mass-mailing composer execution are out of scope.

## Method mapping

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Mass mail attendees action | `action_mass_mailing_attendees` (`models/event_event.py:8-17`) | `planMassMailingAttendeesAction` | Ported, verified: builds the `ir.actions.act_window` for `mailing.mailing` with `default_mailing_model_id`, the `repr`-ed attendee domain, `default_subject` (`Event: %s`) and `default_use_exclusion_list: False`. Evidence: `tests/actions.test.ts`. |
| Attendees mailing domain | `repr([...])` (`:14`) | `buildAttendeesMailingDomain` | Ported, verified. Evidence: `tests/actions.test.ts`. |
| Invite contacts action | `action_invite_contacts` (`:19-33`) | `planInviteContactsAction` | Ported, verified: builds the `ir.actions.act_window` for `mailing.mailing` with the `res.partner` model id and `default_subject`. Evidence: `tests/actions.test.ts`. |
| Mailing enabled flag | `_mailing_enabled = True` (`models/event_registration.py:10`) | `MAILING_ENABLED` | Ported, verified. Evidence: `tests/default-domain.test.ts`. |
| Default mailing domain | `_mailing_get_default_domain` (`:12-18`) | `getDefaultMailingDomain` | Ported, verified: parses the context default domain when the model matches, otherwise `[('state', 'not in', ['cancel', 'draft'])]`. Evidence: `tests/default-domain.test.ts`. |

## Gaps

- `event.event` storage, the `action_*` execution (opening the composer), views,
  groups and i18n are out of scope.
- `mailing.mailing` / `mailing.model` resolution (env.ref ids) stays with the
  caller; the port accepts the resolved model ids as plain numbers.
- `ast.literal_eval` of the default domain is ported through the shared
  `parsePythonLiteral` helper; only lists/tuples/strings/numbers/booleans/None
  are supported, matching Odoo's usage.
- `mass_mailing_event_sms` overrides of both actions (view id) are not ported.