# Website CRM Livechat (Lead Livechat Sessions)

## Scope

Odoo 20 `website_crm_livechat` ("Lead Livechat Sessions") links leads to
livechat/website visitors: it names chatbot-created leads after the visitor,
links the visitor to the lead, counts a lead's visitor livechat sessions and
opens them. The addon is auto-installed when `website_crm`,
`website_livechat` and `crm_livechat` are present.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_crm_livechat/`). Line numbers are that
checkout's.

This slice adds the pure behavior in
`packages/addon-website-crm-livechat`: one root entry point,
`packages/addon-website-crm-livechat/index.ts`, with `lib/` private.
Tests import only that root file. The package declares no workspace
dependencies because the ported functions take plain values; in Odoo the addon
depends on `website_crm`, `website_livechat` and `crm_livechat`, but
`addon-website-livechat` and `addon-crm-livechat` are not present in this
workspace (only `addon-website-crm` exists). The addon is placed in
dependency-cruiser tier 7 as a glue addon above its deps.

"Ported" means the pure decision is in `addon-website-crm-livechat` and
unit-tested; it does not mean the ORM wiring, views, security groups or
translations around it are ported.

## Method mapping

### `chatbot.script.step` (`models/chatbot_script_step.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_chatbot_crm_prepare_lead_values` | `11-18` | `applyChatbotLeadVisitorOverlay` in `lib/chatbot-lead.ts` | **Ported**: when the channel has a livechat visitor, the name becomes `"<visitor.display_name>'s New Lead"`, `visitor_ids` gets `(4, visitor.id)` and `medium_id` is forced to the website UTM medium. Without a visitor the super values are returned unchanged. Gaps: the `crm_livechat` super values, the `utm.mixin` ref lookup and translation are caller inputs/concerns; the function does not mutate the base values. Odoo case: `test_chatbot_lead_website.py:test_chatbot_lead_website_public_user`; evidence `tests/chatbot-lead.test.ts`, 3 tests. |

### `crm.lead` (`models/crm_lead.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `visitor_sessions_count` | `10` | `countVisitorSessions` | **Storage/compute field** plus the **ported** count decision; the column is not modelled in this package. |
| `_compute_visitor_sessions_count` | `13-16` | `countVisitorSessions` in `lib/lead-sessions.ts` | **Ported** for the value: the unique count of `visitor_ids.discuss_channel_ids`. Out of scope: the ORM `@api.depends` wiring and recordset read. Evidence: `tests/lead-sessions.test.ts`, 2 tests. |
| `action_redirect_to_livechat_sessions` | `18-22` | `planLivechatSessionsAction` in `lib/lead-sessions.ts` | **Ported** for the action identity and domain: xml id `website_livechat.website_visitor_livechat_session_action` with domain `[('livechat_visitor_id', 'in', visitors.ids), ('has_message', '=', True)]`. Out of scope: the `ir.actions.actions` lookup and the action dict. Evidence: `tests/lead-sessions.test.ts`, 3 tests. |

### `discuss.channel` (`models/discuss_channel.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_convert_visitor_to_lead` | `10-20` | `planConvertVisitorToLeadOverlay` in `lib/visitor-link.ts` | **Ported** for the overlay decision: with a livechat visitor, emit a `(4, lead.id)` link for `visitor.lead_ids` and fall back `lead.country_id` to the visitor country only when the lead has none. Without a visitor the lead is unchanged. Out of scope: the `crm_livechat` super() lead creation, `sudo()`, and the ORM writes. Evidence: `tests/visitor-link.test.ts`, 4 tests. |

### Views, data, security, static and i18n

**Out of scope**: `views/website_crm_lead_views.xml` (the "Sessions" stat
button), `__manifest__.py` data wiring, security groups
(`im_livechat.im_livechat_group_user` on the field) and `i18n/`.

## Verified versus unknown

**Verified** by `packages/addon-website-crm-livechat/tests/` (9 tests across
three files): the chatbot overlay sets name/visitor_ids/medium_id and preserves
base values (including the no-visitor and no-mutation cases), the session count
dedupes channel ids, the livechat action domain/xml id, and the visitor-to-lead
overlay country fallback/link branches. Expected values are transcribed from the
Odoo source and the cited Odoo test; no differential run against a live Odoo is
included.

**Unknown**: ORM compute/`@api.depends` wiring and recompute triggers; the
`crm_livechat` super() lead-value and lead-creation behavior this addon extends
(not present in this workspace); `website_livechat` visitor/channel runtime
(not present in this workspace); `sudo()` access semantics; the `ir.actions`
xml record contents; translation of `"%s's New Lead"`; and the
`im_livechat.im_livechat_group_user` field group gate.

## Intentional differences

- Odoo's `False`/empty recordsets are `null` in the port; record ids are
  `bigint` values.
- The chatbot overlay returns a new object and never mutates the base values.
- The action domain uses tagged condition objects (like
  `@odoo/addon-website-crm`) instead of Odoo's prefix-list tuples.
- x2many commands are the Odoo tuple shape `(4, id)`.
- No workspace dependency is declared on `addon-website-livechat` or
  `addon-crm-livechat` because those packages are not present in this
  workspace; the dependency is recorded here and reflected by tier placement.
