# Website Live Chat

## Scope

Odoo 20 `website_livechat` (Website Live Chat) bridges website visitors and
`im_livechat`: it links livechat channels to website visitors, lets operators
send chat requests to visitors, propagates visitor contact details to chatbot
customer values, adjusts website/webclient livechat behavior, and adds
website-facing frontend/JS hooks.

This slice adds `packages/addon-website-livechat`: one root entry point,
`packages/addon-website-livechat/index.ts`, with `lib/` private. Tests import
only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-website-livechat` sits in tier 5 as a
website/im_livechat bridge. The package declares no workspace dependency.

Manifest dependencies are `website` and `im_livechat` (pinned ref
`67611077d3ee`, `odoo-old/addons/website_livechat/`). `addon-website` exists
in this repo but is not declared in `.dependency-cruiser.cjs` tiers;
`addon-im-livechat` is not packaged in this repo. The im_livechat gap is
recorded below.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_livechat/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure decision is in `addon-website-livechat` and
unit-tested; it does not mean the ORM wiring, HTTP controllers, bus/store,
views, data, security or frontend JS around it is ported.

## Method mapping

### `discuss.channel` (`models/discuss_channel.py`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `is_pending_chat_request`, `livechat_visitor_id` fields | `:11-14` | none | **Out of scope**: storage. The `isPendingChatRequest`/visitor id values appear as inputs/plan fields. |
| `_store_channel_fields` | `:16-45` | `isRequestedByOperator` | **Partially ported**: the `requested_by_operator` predicate (`create_uid in sudo().livechat_agent_history_ids.partner_id.user_ids`, :37-41) is ported as a pure decision over provided ids. The store field wiring, visitor subfields, 7-day history query, access predicates and bus/store format are out of scope. |
| `_get_visitor_leave_message` | `:47-55` | `visitorLeaveMessage`, `visitorLeftMessage`, `VISITOR_LEFT_MESSAGE`, `VISITOR_CHAT_CANCELED_MESSAGE`, `planPendingChatClose` | **Ported**: the normal leave message with/without visitor id and the cancel/auto-close message, verified against the transcribed source strings. The `correspondents` argument is unused in Odoo and omitted. |
| `_store_livechat_extra_fields` | `:57-77` | none | **Out of scope**: store wiring and the 7-day/limit 5 channel search. |
| `message_post` | `:79-96` | `shouldUpdateVisitorLastVisit` | **Partially ported**: the guard (single channel, has visitor, author not in `livechat_agent_partner_ids`) is ported. The `message_post` super call, author resolution and `_update_visitor_last_visit()` write are out of scope. |

### `website.visitor` (`models/website_visitor.py`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_current_livechat_agent_ids` | `:21-47` | none | **Out of scope**: ORM search/read_group over channels and histories. |
| `_compute_session_count` | `:49-56` | `computeSessionCount` | **Ported** for the counting decision: channels with messages count toward the session total. The ORM search and per-visitor grouping are the caller's. |
| `action_send_chat_request` | `:58-124` | `planChatRequest`, `visitorDisplayName`, `visitorGuestName`, `chatRequestChannelName` | **Partially ported**: the availability guard (open chat exists), the missing-website-channel guard, visitor/guest naming, member composition (operator agent + partner visitor or guest), and channel values (pending flag, channel ids/type/country/name/visitor) are ported as a plan. ORM creates, access checks, `mail.guest` creation, translation, and opening the chat window action are out of scope. |
| `_merge_visitor` | `:126-133` | `mergeVisitorPartnerCommands` | **Partially ported**: the partner command pair `(3, public_partner)`, `(4, target.partner_id)` is ported. The channel reassignment and `super()._merge_visitor` are out of scope. |
| `_upsert_visitor` | `:135-150` | `planGuestLivechatLinkOnUpsert` | **Partially ported**: the inserted+guest decision and the linked channel/country values are ported. The ORM upsert, guest/context lookup, channel search and writes are out of scope. |
| `_store_visitor_history_fields` | `:152-196` | none | **Out of scope**: raw SQL, store field wiring and sudo reads. |

### `im_livechat.channel` (`models/im_livechat_channel.py`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_livechat_discuss_channel_vals` | `:10-42` | `pendingChatDomain`, `planPendingChatClose` | **Partially ported**: the pending-chat search domain and the cancel/close values (cancel leave message, `is_pending_chat_request=false`) are ported. The visitor lookup, channel search, close call and vals mutation are out of scope. |
| `create` (website context) | `:44-71` | `planWebsiteChannelRules`, `channelCreatedNotificationMessage` | **Partially ported**: the per-channel rule values when the welcome bot exists and the success notification message are ported. The ORM create, xmlid lookup, website channel assignment, bus notification and rule creation are out of scope. |

### `chatbot.script` / `chatbot.script.step` (`models/chatbot_script.py`, `models/chatbot_script_step.py`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `action_test_script` | `chatbot_script.py:10-16` | `chatbotTestScriptUrl` | **Ported**: the `/chatbot/<id>/test` URL. The action envelope is out of scope. |
| `_chatbot_prepare_customer_values` | `chatbot_script_step.py:10-22` | `mergeChatbotCustomerValues` | **Ported**: fills missing email/phone from the visitor and always sets `country` to `{id}` or `false` when a visitor is present. The super call and ORM visitor access are the caller's. |

### `website`, `ir.http`, `res.config.settings` (`models/website.py`, `models/ir_http.py`, `models/res_config_settings.py`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `website.channel_id` field | `website.py:10-12` | none | **Out of scope**: storage. |
| `_get_livechat_channel_info` | `website.py:15-23` | `computeLivechatChannelInfo` | **Ported** for the gating decision: empty object when no channel, channel info when present. The sudo/channel `get_livechat_info()` call is the caller's. |
| `_get_settings_to_copy_onto_new_default_website` | `website.py:25-31` | none | **Out of scope**: settings copy hook. |
| `_get_translation_frontend_modules_name` | `ir_http.py:11-13` | `computeFrontendTranslationModules` | **Ported**: appends `im_livechat` without deduplication. The super chain is the caller's. |
| `channel_id` related field | `res_config_settings.py:10-11` | none | **Out of scope**: settings field wiring. |

### Controllers (`controllers/`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `WebsiteLivechat._get_guest_name` | `controllers/main.py:10-13` | `websiteLivechatGuestName` | **Ported** for the visitor-name decision (`Visitor #<id>` when visitor exists, else fall back to super). HTTP request/visitor lookup and super fallback are out of scope. |
| `chatbot_test_script` route | `controllers/chatbot.py:13-66` | `chatbotTestScriptUrl`, `planChatbotTestChannel`, `visitorLeaveMessage` | **Partially ported**: the URL, the test-channel value plan (channel type/name/step/members and the bot unpin/last-interest ordering), and the leave message used when closing existing channels. The route, channel search/close, store, rendering, bus session info and welcome-step posting are out of scope. |
| `WebClient.store_init_livechat` / `_link_visitor_to_livechat` | `controllers/webclient.py:10-70` | `canLinkVisitorToPendingChat`, `planGuestMemberSwap`, `PENDING_CHAT_REQUEST_DOMAIN` | **Partially ported**: the pending-chat link eligibility, the guest-member swap/auth-cookie decision, and the lookup-domain constants are ported. The ORM search, cookie handling, channel writes and store mutation are out of scope. |
| `track` guest injection | `controllers/website.py:10-17` | none | **Out of scope**: HTTP request/cookie/context mutation. |

### Frontend, data, security, views, tests

| Odoo 20 item | Source | Status |
| --- | --- | --- |
| JS/XML/SCSS patches and tours | `static/src/`, `static/tests/` | **Out of scope**: frontend/UI behavior and JS tests. |
| Views, data, demo, security, i18n, manifest | `views/`, `data/`, `demo/`, `security/`, `i18n/`, `__manifest__.py` | **Out of scope**: UI, seed data, access, translations and module wiring. |
| Python tests | `tests/` | **Out of scope** as executable tests here; their scenarios informed the ported decisions. |

## Verified versus unknown

**Verified** by `packages/addon-website-livechat/tests/` (unit tests): visitor
leave/cancel messages; requested-by-operator predicate; message-post last-visit
guard; visitor naming and chat-request planning (unavailable/missing channel,
partner-visitor and guest-visitor branches); session count; merge partner
commands; upsert guest-livechat link plan; chatbot customer-value merge and
test-script/channel planning; frontend translation module append; livechat
channel-info gating; website channel rule/notification planning; pending-chat
domain; and webclient pending-chat link/guest-swap decisions. Expected values
are transcribed from the Odoo source; no differential run against a live Odoo
instance was performed.

**Unknown / not ported**:

- `im_livechat` runtime behavior is not packaged in this repo (no
  `addon-im-livechat` package). All decisions that depend on im_livechat
  models/services at runtime (channel info payload, agent history structure,
  `_close_livechat_session`, chatbot welcome steps, store open-chat-window
  fields) are unverified beyond the source transcription.
- `website.visitor` base behavior (`_update_visitor_last_visit`,
  `_upsert_visitor` super, access/track history SQL, merge super) and
  `mail.guest` creation semantics are not ported.
- ORM/store/bus semantics: store field shapes, `open_chat_window_action`,
  `_bus_send`, record rules, and sudo boundaries.
- HTTP/controller behavior: request/guest cookie/session handling, chatbot page
  rendering, livechat init payloads, and route authentication.
- Frontend JS patches, tours, views, data/demo XML, security CSV and
  translations.
- No database/runtime integration test was run; this package is pure TS only.

## Intentional differences

- Odoo raises `UserError` for unavailable recipients / missing website channel;
  the port returns an error-plan object with stable error codes and the website
  name where relevant.
- Odoo uses `False` for unset relational/char values; the port uses `null` for
  absent ids/strings and keeps `false` only where Odoo explicitly stores
  `False` in the chatbot `country` value.
- The unused `correspondents` argument of `_get_visitor_leave_message` is not
  modeled.
- Guest member identity is represented as ids in plans; ORM command objects and
  cookie side effects are left to the caller.

## Evidence

- `odoo-old/addons/website_livechat/__manifest__.py`
- `odoo-old/addons/website_livechat/models/discuss_channel.py`
- `odoo-old/addons/website_livechat/models/website_visitor.py`
- `odoo-old/addons/website_livechat/models/im_livechat_channel.py`
- `odoo-old/addons/website_livechat/models/chatbot_script.py`
- `odoo-old/addons/website_livechat/models/chatbot_script_step.py`
- `odoo-old/addons/website_livechat/models/website.py`
- `odoo-old/addons/website_livechat/models/ir_http.py`
- `odoo-old/addons/website_livechat/models/res_config_settings.py`
- `odoo-old/addons/website_livechat/controllers/main.py`
- `odoo-old/addons/website_livechat/controllers/chatbot.py`
- `odoo-old/addons/website_livechat/controllers/webclient.py`
- `odoo-old/addons/website_livechat/controllers/website.py`
- The tests under `packages/addon-website-livechat/tests/`
