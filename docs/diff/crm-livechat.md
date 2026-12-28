# CRM Livechat

## Scope

Odoo 20 `crm_livechat` ("CRM Livechat") bridges `crm` and `im_livechat`: a
chatbot step can create a lead, the `/lead` livechat command creates a lead
linked to the discuss channel, and leads carry the origin livechat channel with
access guards.

This slice adds `packages/addon-crm-livechat` with one root entry point,
`packages/addon-crm-livechat/index.ts`, and private `lib/`. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-crm-livechat` sits in tier 4, above `addon-crm` (tier 3). The Odoo
manifest also depends on `im_livechat`; no `addon-im-livechat` package exists
in this repo, so there is no code import to it and the dependency is not
enforced by dependency-cruiser. The tier placement remains compatible with a
future `addon-im-livechat` package in tier 3 or 4.

Out of scope: ORM models/fields, chatbot step dispatch and the
`_chatbot_prepare_customer_values`/`_find_first_user_free_input`/`_get_channel_history`
super calls, lead creation and `_assign_userless_lead_in_team`, bus transient
messages, discuss-channel message posting, Store plumbing, the
`im_livechat.report.channel` SQL join (`leads_created`), frontend JS/XML
assets, chatbot data XML, security ACLs, and i18n.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/crm_livechat/` unless stated otherwise).

"Ported" means the pure decision is in `addon-crm-livechat` and unit-tested; it
does not mean ORM wiring, access enforcement, message delivery, report SQL, or
UI behavior is ported.

## Method mapping

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `chatbot.script.step._chatbot_crm_prepare_lead_values` name/description/type/team/UTM values | `models/chatbot_script_step.py:18-47` | `computeChatbotLeadName`, `computeEffectiveChatbotTeam`, `computeChatbotLeadType`, `prepareChatbotLeadValues` | **Ported**: name falls back to `"<script title>'s New Lead"` or uses the first user free-input body (html stripped, truncated to 100 chars); company mismatch clears the team only when both companies are set and differ; type is team-driven, falls back to `crm.group_use_lead` when no team is configured, and is left unset when a configured team was cleared by mismatch; description concatenates customer description and channel history; UTM reference is `model,id`; `team_id`/`origin_channel_id`/`source_id`/`user_id=false` are set. Evidence: `tests/chatbot-lead.test.ts`. |
| `chatbot.script.step._process_step_create_lead` public/logged-in identity selection | `models/chatbot_script_step.py:56-82` | `prepareChatbotCreateLeadValues` | **Ported** for the value merge: public users supply `email_from`/`phone`; logged-in users supply `partner_id`. Out of scope: `_chatbot_prepare_customer_values`, lead creation and `_assign_userless_lead_in_team`. Evidence: `tests/chatbot-lead.test.ts`. |
| `chatbot.script.step._process_step` `create_lead` dispatch | `models/chatbot_script_step.py:49-54` | none | **Out of scope**: chatbot step orchestration; the pure value builders cover the create-lead branch. |
| `chatbot.script.lead_count` / `action_view_leads` | `models/chatbot_script.py:12-28` | `chatbotUtmReference`, `computeChatbotLeadCount`, `planChatbotLeadsAction` | **Ported**: UTM reference key `model,id`, count lookup by reference (including inactive leads in Odoo), and action domain/context for `crm.crm_lead_all_leads`. Out of scope: ORM read_group/action dispatch. Evidence: `tests/script.test.ts`. |
| `crm.lead.origin_channel_id` create/write access guard | `models/crm_lead.py:18-39` | `originChannelIdsForCreate`, `originChannelIdForWrite`, `canLinkOriginChannel`, error constants | **Ported** for the guard decision and messages: truthy origin channel ids on create (all vals) and write require channel read access; the error strings match Odoo. Out of scope: actual `has_access` call and ORM write/create. Evidence: `tests/command-channel-access.test.ts`. |
| `crm.lead.action_open_livechat` | `models/crm_lead.py:41-42` | none | **Out of scope**: returns `origin_channel_id.open_chat_window_action()` (UI/action). |
| `discuss.channel.execute_command_lead` | `models/discuss_channel.py:37-60` | `parseLeadCommand`, `buildLeadCommandHelpMessage`, `buildLeadCreatedNotification` | **Ported**: stripped `/lead` shows the usage hint; any other body creates a lead with the original key; notification/help message bodies are reproduced. Out of scope: bus transient message, lead creation and message posting. Evidence: `tests/command-channel-access.test.ts`. |
| `discuss.channel._prepare_lead_create_values` / `_convert_visitor_to_lead` | `models/discuss_channel.py:62-83` | `pickLivechatLeadCustomer`, `prepareLeadValuesFromChannel` | **Ported** for the addon overlay: picks first livechat customer, falls back to `whatsapp_partner_id` when the field exists, sets `origin_channel_id`/`partner_id`/`description`, and adds livechat UTM source/medium only for `channel_type == 'livechat'`. Out of scope: super() base values, UTM ref lookup, channel history, and lead creation. Evidence: `tests/command-channel-access.test.ts`. |
| `discuss.channel._compute_has_crm_lead` | `models/discuss_channel.py:26-29` | `computeHasCrmLead` | **Ported**: true when lead count is positive. Evidence: `tests/command-channel-access.test.ts`. |
| `discuss.channel._store_livechat_extra_fields` | `models/discuss_channel.py:85-95` | `shouldStoreLivechatLeadOpportunities` | **Ported** for the access gate: opportunity ids are exposed only when the user has `crm.lead` read access. Out of scope: Store field plumbing. Evidence: `tests/command-channel-access.test.ts`. |
| `res.users._store_init_global_fields` | `models/res_users.py:10-12` | `computeHasAccessCreateLead` | **Ported**: `has_access_create_lead` mirrors `sales_team.group_sale_salesman`. Evidence: `tests/script.test.ts`. |
| `im_livechat.report.channel.leads_created` SQL | `report/im_livechat_report_channel.py:9-28` | none | **Gap / unported**: report SQL join counting `crm_lead` rows by `origin_channel_id`. Depends on im_livechat report model not present as a package here. |
| Frontend JS/XML, views, data, security, i18n | `static/src/**`, `views/**`, `data/**`, `security/ir.access.csv`, `i18n/**` | none | **Out of scope**: UI assets and data records. |

## Verified versus unknown

**Verified** by `packages/addon-crm-livechat/tests/` (23 tests across 3 files):
chatbot lead name fallback/truncation/html stripping, team company-mismatch
clearing, lead type selection (team / no-team group flag / cleared configured
team), chatbot lead create values (public vs logged-in), /lead command parsing
and message bodies, livechat customer selection including WhatsApp fallback,
channel lead-value overlay and livechat UTM gating, has_crm_lead, store
opportunity gate, origin-channel create/write guard inputs and messages, UTM
reference/count/action planning, and has_access_create_lead.

**Unknown / not verified here**:

- `im_livechat` package/runtime behavior is absent in this repo; channel
  history, customer values, chatbot step dispatch, UTMs, message posting and the
  report base are not executable here.
- `html2plaintext` parity is approximated by a minimal tag/entity stripper;
  Odoo's mail tool may handle more entities/whitespace cases.
- The exact super() `_prepare_lead_create_values` contract from `im_livechat`
  (how `/lead <title>` becomes the lead name/fields) is not ported.
- `_assign_userless_lead_in_team` and lead creation side effects are not
  ported.
- Report `leads_created` SQL correctness is not verified (no im_livechat report
  port).

## Intentional differences

- The package is pure TypeScript decisions; Odoo mutates ORM records and posts
  messages.
- Channel/customer/history/UTM/message/link inputs are passed in rather than
  read from ORM records.
- `htmlToPlainText` is a minimal implementation for the ported decisions; it is
  not a full Odoo `html2plaintext` equivalent.
- The `im_livechat` dependency is recorded but not represented as a workspace
  package because `addon-im-livechat` does not exist in this repo.
- Field names in lead value objects keep Odoo's snake_case keys where they
  represent Odoo create/write dicts.

## Evidence

- `odoo-old/addons/crm_livechat/__manifest__.py`
- `odoo-old/addons/crm_livechat/models/chatbot_script.py`
- `odoo-old/addons/crm_livechat/models/chatbot_script_step.py`
- `odoo-old/addons/crm_livechat/models/crm_lead.py`
- `odoo-old/addons/crm_livechat/models/discuss_channel.py`
- `odoo-old/addons/crm_livechat/models/res_users.py`
- `odoo-old/addons/crm_livechat/report/im_livechat_report_channel.py`
- `odoo-old/addons/crm_livechat/tests/test_chatbot_lead.py`
- `odoo-old/addons/crm_livechat/tests/test_crm_lead.py`
- `odoo-old/addons/crm_livechat/tests/test_discuss_channel_access.py`
- `packages/addon-crm-livechat/tests/chatbot-lead.test.ts`
- `packages/addon-crm-livechat/tests/command-channel-access.test.ts`
- `packages/addon-crm-livechat/tests/script.test.ts`
