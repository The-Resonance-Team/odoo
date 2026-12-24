# mass_mailing_slides

The pure `mass_mailing_slides` bridge lives in
`packages/addon-mass-mailing-slides/lib/` and is exported from
`@odoo/addon-mass-mailing-slides`. The ORM action dispatch, `ir.model.data`
xmlid lookup, translation and the views are not ported. Odoo references are to
the pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`.

"Verified against source" means the unit tests assert the behavior derived from
the cited source; it is not a differential claim against a running Odoo.

## Scope

`addons/mass_mailing_slides/models/slide_channel.py` (30 lines) and the
`Contact Attendees` buttons in `views/slide_channel_views.xml`. The addon is
a bridge (`website_slides` + `mass_mailing`, `auto_install: True`) that opens
a mailing composer targeted at course attendees.

Out of scope: the `slide.channel` model extension wiring, `env.ref` xmlid
resolution, translation of `_('Mass Mail Course Members')`, the
`ir.actions.act_window` dispatch, the form/kanban view XML and the
`mass_mailing.group_mass_mailing_user` group check.

## Method mapping

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `action_mass_mailing_attendees` action shape | `slide_channel.py:12-29` | `buildMassMailAttendeesAction`, action constants (`MASS_MAILING_ACTION_NAME/TYPE/MODEL/VIEW_MODE/TARGET`) | **Ported, verified**: returns an `ir.actions.act_window` opening `mailing.mailing` form with name `Mass Mail Course Members`, target `current`, and context `default_mailing_model_id` (caller-resolved `base.model_res_partner` id), `default_mailing_domain` and `default_use_exclusion_list=false` (attendee communication must reach opted-out members, per source comment). Evidence: `tests/mass-mailing-slides.test.ts` "builds the mailing action with the channel attendee domain" and "exposes the action constants and partner model xmlid". |
| `action_mass_mailing_attendees` mailing domain | `slide_channel.py:13` (`repr([('slide_channel_ids', 'in', self.ids)])`) | `buildMassMailAttendeesDomain`, `formatMassMailAttendeesDomain` | **Ported, verified**: structured domain is `[('slide_channel_ids', 'in', <channelIds>)]` and the formatted domain matches Python repr for integer ids, including empty/order-preserving/bigint cases. Evidence: `tests/mass-mailing-slides.test.ts` "formats the domain as Python repr for integer ids" and "preserves channel id order and supports bigint ids". |
| Contact Attendees visibility | `views/slide_channel_views.xml:10-12` (`invisible="members_count == 0"`) | `canContactAttendees` | **Ported, verified**: visible when member count is non-zero, hidden when zero. Evidence: `tests/mass-mailing-slides.test.ts` "contact attendees visibility (slide_channel views)". |
| `base.model_res_partner` xmlid | `slide_channel.py:22` | `RES_PARTNER_MODEL_XMLID` | **Ported, verified**: exported as the `base.model_res_partner` xmlid string; numeric id resolution stays with the caller. Evidence: `tests/mass-mailing-slides.test.ts` "exposes the action constants and partner model xmlid". |

## Gaps

- No Odoo `tests/` exist for `mass_mailing_slides` at the pinned commit; ported
  behavior is verified against the source, not against an Odoo test case.
- The `ir.actions.act_window` dispatch, `env.ref('base.model_res_partner').id`
  lookup and `_(...)` translation are caller/ORM concerns and are not ported.
- `default_mailing_domain` is stored as a Python-repr string in Odoo; the
  rewrite provides both the structured domain and a repr-formatted string
  helper. The string formatter covers integer/bigint ids (the Odoo case); it
  is not a general Python repr.
- View/XML concerns are out of scope: the `Contact Attendees` button placement,
  `oe_highlight` styling, `members_count` field loading and
  `mass_mailing.group_mass_mailing_user` group gate.
- `auto_install: True` bridge dependency wiring (`website_slides`,
  `mass_mailing`) is package/manifest metadata, not runtime code in this
  package.

## Intentional differences

- The action is returned as plain typed data; the caller performs translation,
  xmlid resolution and window-action dispatch.
- `default_mailing_domain` is exposed as a string (matching Odoo's stored
  value) via `formatMassMailAttendeesDomain`; the structured domain is also
  exposed for callers that prefer data over repr strings.
- Channel/member ids accept `number | bigint` for consistency with other
  addon packages; Odoo uses integer ids.
