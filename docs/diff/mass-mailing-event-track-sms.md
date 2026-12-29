# Mass mailing event track SMS

## Scope

Odoo 20 `mass_mailing_event_track_sms` (Track Speakers SMS Marketing) is an
auto-install bridge with a single Python model extension. Its only behavior is
to swap the form view on the speaker mass-mailing window action so the mixed
SMS/mail form view is used. This slice ports that pure override into
`packages/addon-mass-mailing-event-track-sms`: one root entry point,
`index.ts`, with `lib/` private. Tests import only that root entry point.

The package imports no other workspace package: it takes the base action and
the resolved view id as plain values. In `.dependency-cruiser.cjs` it sits in
tier 5, above `addon-event` (tier 3, for `website_event_track`) and
`addon-sms` (tier 4, for `sms` and the mixed SMS/mail form view), matching the
`mass_mailing_event_track_sms` manifest dependencies
(`mass_mailing`, `mass_mailing_sms`, `sms`, `website_event_track`). There is no
ported `addon-mass-mailing` or `addon-website-event-track` package.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/mass_mailing_event_track_sms/` unless stated
otherwise). Line numbers are that checkout's.

## Method mapping

### `event.event` (`models/event.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `action_mass_mailing_track_speakers` | `10-13` | `actionMassMailingTrackSpeakers` + `MIXED_MAILING_FORM_VIEW_XMLID` | **Ported, verified** for the pure override: the base action's `view_id` is set to the mixed SMS/mail form view id, overriding any previous `view_id`, with every other action value preserved and no mutation of the input. `super().action_mass_mailing_track_speakers()` (`:12`) and `self.env.ref('mass_mailing_sms.mailing_mailing_view_form_mixed').id` (`:13`) are the caller's; the xmlid is exported as a constant. Evidence: `tests/track-speakers.test.ts`, 5 tests. Odoo's `tests/` directory does not exist at the pin, so no Odoo test case asserts this method; verified against the cited source, not a differential run against a live Odoo. |

The base action is `mass_mailing_event_track/models/event_event.py:10-25`:
name `Mass Mail Attendees`, `ir.actions.act_window`, `res_model
'mailing.mailing'`, `view_mode 'form'`, `target 'current'`, and a context with
`default_mailing_model_id` (`website_event_track.model_event_track`),
`default_mailing_domain` (`[('event_id', 'in', self.ids),
('stage_id.is_cancel', '!=', True)]` as a Python repr string),
`default_subject` (`_("Event: %s", self.name)`) and
`default_use_exclusion_list=False`. The target view record is
`mass_mailing_sms/views/mailing_mailing_views.xml:182`.

## Gaps

- **Storage-backed / ORM behavior (out of scope)**: the `event.event` model
  inheritance and method dispatch, `super()` resolution across the
  `mass_mailing_event_track` extension, `self.env.ref(...)` xmlid lookup and
  `ir.model.data` / `ir.ui.view` storage, the `mailing.mailing` action and
  record creation, and `self.ids`/`self.name` access on the recordset.
- **Parent action construction (out of scope)**: building the
  `action_mass_mailing_track_speakers` base action from
  `mass_mailing_event_track/models/event_event.py:10-25`, including
  translation of `default_subject`, Python `repr` of the domain, and the
  `website_event_track.model_event_track` reference. Its Odoo-side behavior is
  not asserted by any test in this package.
- **Views, assets, data and translations (out of scope)**:
  `__manifest__.py:3-23` (`auto_install: True`, dependencies), the
  `mass_mailing_sms.mailing_mailing_view_form_mixed` form view definition,
  `i18n/`, and any UI button or asset wiring.
- **Odoo test coverage**: `addons/mass_mailing_event_track_sms/` has no
  `tests/` directory at the pin. The related
  `addons/mass_mailing_event_sms/tests/test_mailing_event.py:37` asserts the
  same xmlid for attendee/invite actions on a different addon, not for this
  method.
- **Unknown**: runtime effect of overriding `view_id` in the client action
  manager, including how the mixed form view interacts with other form views
  for `mailing.mailing`; not established without a live Odoo or the rewrite UI.

## Intentional differences

- The override returns a new action object instead of mutating the action dict
  in place, and takes the resolved view id (`bigint`) instead of calling
  `self.env.ref`.
- Odoo's `False` is `null` in the TypeScript action interface.

## Evidence

- `odoo-old/addons/mass_mailing_event_track_sms/models/event.py`
- `odoo-old/addons/mass_mailing_event_track_sms/__manifest__.py`
- `odoo-old/addons/mass_mailing_event_track/models/event_event.py`
- `odoo-old/addons/mass_mailing_sms/views/mailing_mailing_views.xml`
- `odoo-old/addons/mass_mailing_event_sms/tests/test_mailing_event.py`
- `packages/addon-mass-mailing-event-track-sms/tests/track-speakers.test.ts`