# Mass mailing on track speakers

## Scope

Odoo 20 `mass_mailing_event_track` is a bridge between
`website_event_track` and `mass_mailing`. It adds one method on
`event.event` that opens the mass-mailing composer targeting
`event.track` speakers, and one class attribute plus one default-domain
method on `event.track`. The whole Python side is two files (33 lines):
`addons/mass_mailing_event_track/models/event_event.py` and
`addons/mass_mailing_event_track/models/event_track.py`, plus one view and
i18n.

This slice adds the pure behavior in
`packages/addon-mass-mailing-event-track`: one root entry point,
`packages/addon-mass-mailing-event-track/index.ts`, with `lib/` private.
Tests import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-mass-mailing-event-track` sits in tier 1
because the package imports no addon packages. The package declares no
workspace dependency: the port takes plain values (event ids, event name and
the resolved mailing model id), so the tier order, not an import, represents
the Odoo manifest dependencies (`website_event_track`, `mass_mailing`).

Out of scope: views, data, i18n, and ORM/DML.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; `addons/mass_mailing_event_track/models/` unless stated
otherwise.

"Ported" means the pure body is in `addon-mass-mailing-event-track` and
unit-tested; it does not mean the ORM wiring, action lookup, translation
runtime or send is ported.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `event.event.action_mass_mailing_track_speakers` | `event_event.py:9-25` | `buildMassMailingTrackSpeakersAction` | **Ported, verified** for the returned action dict: name `Mass Mail Attendees`, type `ir.actions.act_window`, `res_model` `mailing.mailing`, `view_mode` `form`, `target` `current`, and the context built from the selected event ids, event name and resolved model id. The `env.ref('website_event_track.model_event_track').id` lookup is an input (`mailingModelId`); `_("Event: %s", self.name)` translation is the caller's concern (the English format is ported separately); `repr(domain)` serialization is not reproduced (the domain is returned as structured leaves). The action window opening is the caller's. No Odoo test covers it; cases derive from the source. |
| action context | `event_event.py:15-23` | `buildMassMailingTrackSpeakersContext` | **Ported, verified**: `default_mailing_model_id`, `default_mailing_domain` (selected event ids + non-cancelled stage), `default_subject` (`Event: <name>`), and `default_use_exclusion_list=False` (speaker communication kept even if excluded). |
| speaker mailing domain | `event_event.py:18` | `massMailingTrackSpeakersDomain` | **Ported, verified**: `[('event_id', 'in', <ids>), ('stage_id.is_cancel', '!=', True)]` with a copied id list. |
| speaker mailing subject | `event_event.py:19` | `massMailingTrackSpeakersSubject` | **Ported, verified**: the English `Event: %s` format applied to the event name. |
| `event.track._mailing_enabled` | `event_track.py:7` | `EVENT_TRACK_MAILING_ENABLED` | **Ported, verified**: constant `true`. |
| `event.track._mailing_get_default_domain` | `event_track.py:9-10` | `eventTrackMailingDefaultDomain` | **Ported, verified**: returns `[('stage_id.is_cancel', '=', False)]`. The unused `mailing` argument is omitted. |

## Gaps

- No Odoo tests exist for `mass_mailing_event_track`; expectations are
  transcribed from the source.
- `env.ref('website_event_track.model_event_track').id` is not resolved by
  the port; the caller supplies the mailing model id. The model xmlid is
  exposed as `MASS_MAILING_TRACK_SPEAKERS_MODEL_XMLID`.
- `default_mailing_domain` is stored as a Python `repr()` string in Odoo;
  the port returns structured domain leaves (an intentional difference,
  recorded here).
- `_("Event: %s", self.name)` translation runtime is out of scope; the port
  exposes the English source format only.
- The `ir.actions.act_window` record creation/opening and the
  `mailing.mailing` composer behavior are not ported.
- The `event_views.xml` "Contact Track Speakers" button binding is not
  ported (view/UI).
- `website_event_track` / `mass_mailing` model storage, track stages,
  speaker partners and mailing send/delivery are not ported.

## Verified versus unknown

**Verified** by `packages/addon-mass-mailing-event-track/tests/` (10 tests
across one file): the `_mailing_enabled` flag; the track default domain
value and freshness; the speaker mailing domain value, id copying and empty
selection; the subject format; the action context (model id, domain, subject,
exclusion list) and the full action window dict including metadata literals and
fresh-object return. Expected values are transcribed from the Odoo source. No
differential run against a live Odoo is included in this slice.

**Unknown**:

- The exact action dict shape expected by the mass-mailing composer beyond the
  fields set by this method (e.g. extra context keys the client may merge).
- Whether any Odoo version/locale changes the subject translation source string.
- The resolved numeric id of `website_event_track.model_event_track` (it is a
  DB row id).
- The runtime behavior of `mailing.mailing` when given this context
  (recipient resolution, exclusion list handling, logging): that belongs to
  `mass_mailing` / `mail`, not this bridge.

## Intentional differences

- The action is a plain readonly object; Odoo builds a dict with `dict()`.
- `default_mailing_domain` is structured domain leaves, not a Python
  `repr()` string.
- Event ids are a copied `readonly number[]` (JSON-facing plain numbers),
  matching the style used by other ports for context ids.
- The unused `mailing` argument of `_mailing_get_default_domain` is omitted.
- Context and action keys keep Odoo's names.

## Evidence

- `odoo-old/addons/mass_mailing_event_track/__manifest__.py`
- `odoo-old/addons/mass_mailing_event_track/models/event_event.py`
- `odoo-old/addons/mass_mailing_event_track/models/event_track.py`
- `odoo-old/addons/mass_mailing_event_track/views/event_views.xml`
- The tests under `packages/addon-mass-mailing-event-track/tests/`
