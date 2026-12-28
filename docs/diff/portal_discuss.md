# Portal Discuss

## Scope

Odoo 20 `portal_discuss` is a small bridge addon that exposes Discuss
conversations in the customer portal. It adds a portal home entry, an unread
counter, two `/my/conversations` routes, a portal invite-URL override for share
users, and a frontend history patch so the discuss client action keeps a channel
URL.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/portal_discuss`). Line numbers are that checkout's.

This slice adds the pure behavior in `packages/addon-portal-discuss`: one root
entry point, `packages/addon-portal-discuss/index.ts`, with `lib/` private.
Tests import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-portal-discuss` sits in tier 1 (no
addon-package imports; pure bridge decisions). Odoo's manifest depends on
`mail` and `portal`; this package does not import `@odoo/addon-mail` or
`@odoo/addon-portal` because the ported surface is limited to DB-free
decisions.

"Ported" means the pure decision is in `addon-portal-discuss` and unit-tested;
it does not mean ORM wiring, HTTP controllers, QWeb rendering, access control,
bus/store runtime, asset bundling or DML are ported. Caller-supplied values
(partner id, member counts, email sets, path/thread id) are explicit inputs.

## Method mapping

### `portal.entry` (`models/portal_entry.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_filter_visible_portal_cards` | `10-24` | `isDiscussPortalEntryVisible`, `applyDiscussPortalEntryVisibility`, `DISCUSS_PORTAL_ENTRY_XMLID` | **Ported** decision: the discuss card is visible only when the current partner has at least one `discuss.channel.member` record (`search_count` with `limit=1`), and is removed otherwise; the card is toggled only when the XML record exists and is in the candidate set. The `env.ref`, recordset membership, `search_count` query and `super()` result are the caller's. |

### `discuss.channel` (`models/discuss_channel.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_invite_urls_by_emails` | `10-20` | `resolvePortalDiscussInviteUrls`, `discussPortalChannelPath` | **Ported**: active share users whose normalized email is present in the base invite map get `/my/conversations/<channel_id>`; other emails keep the base URL. The `super()` URL map, `res.users` search/fetch, and email normalization are the caller's inputs. |

### `CustomerPortal` (`controllers/portal.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_prepare_portal_counter_values` (`discuss_count`) | `10-18` | `discussCounterSpec`, `isDiscussPortalCounter`, `DISCUSS_COUNTER_MODEL`, `DISCUSS_COUNTER_PERMISSION` | **Ported**: returns the `discuss.channel.member` model, domain `[('partner_id','=',partner_id), ('is_unread','=',True)]`, and `read` permission. The request user/partner lookup and counter dispatch are the caller's. |

### Public page controller (`controllers/public_page.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `discuss_portal` | `12-24` | `DISCUSS_PORTAL_PATH`, `discussPortalStoreValues` | **Ported** as pure constants/shape: path `/my/conversations` and store globals `{companyName, inPublicPage: true}`. HTTP routing, `request.render`, session info and `Store` serialization are **out of scope**. |
| `discuss_portal_channel` | `26-32` | `discussPortalChannelPath` | **Ported** as path construction. Channel lookup, `NotFound` control flow and template response are **out of scope**. |

### Portal entry data / view / frontend

| Odoo 20 artifact | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `portal_entry_discuss` record | `data/portal_entry_data.xml` | `DISCUSS_PORTAL_ENTRY` | **Ported** as static data (name, description, url, image path, placeholder count, config-card flag, xmlid). `noupdate` installation semantics are **out of scope**. |
| `portal_docs_entry` badge xpath | `views/portal_templates.xml` | `shouldShowCounterAsBadge` | **Ported** as the badge condition (`placeholder_count == 'discuss_count'`). QWeb template inheritance is **out of scope**. |
| `DiscussClientAction` history patch | `static/src/core/common/discuss_client_action_patch.js` | `discussPortalHistoryPath`, `discussChannelPath` | **Ported** as the pure URL decision (replace history only for `/my/conversations/*` to `/discuss/channel/<thread.id><search>`). The OWL patch, browser history mutation and discuss client-action runtime are **out of scope**. |
| Portal Discuss image asset | `static/src/img/portal-discuss.png` | none | **Out of scope**: binary asset not copied into the TS package. |

## Tests

| Odoo 20 test | Source | Status |
| --- | --- | --- |
| `test_portal_user_can_open_chat_with_internal_user` | `tests/test_portal_discuss.py` | **Not ported** as a runtime HTTP case. It requires a running portal/mail stack (`discuss.channel` chat creation, message post, portal auth, HTTP route). The pure decisions it depends on (channel route, counter spec, entry visibility, invite URL) are covered by `packages/addon-portal-discuss/tests/portal-discuss.test.ts`. |

## Intentional differences

- `resolvePortalDiscussInviteUrls` takes the base invite URL map and a normalized
  portal-email list as inputs instead of querying `res.users`; it preserves the
  Odoo behavior of only overriding emails already present in the base map.
- `applyDiscussPortalEntryVisibility` is an explicit list transform instead of an
  ORM recordset mutation; it returns a new array and never mutates the input.
- The Odoo manifest declares `depends: ["mail", "portal"]` and
  `auto_install: True`; the TS package has no addon-package dependencies because
  only pure bridge decisions are ported.

## Unknown / not verified

- End-to-end portal rendering, access control, and the `/my/conversations`
  controller responses (including 404 for missing channels) are **unknown** here;
  no running Odoo/HTTP runtime was executed.
- The discuss client-action patch's interaction with the real mail store/thread
  object shape (`this.store.discuss.thread.id`) is **not verified** beyond the
  path-rewrite decision.
- Auto-install/module loading semantics and the portal-entry image asset wiring
  are **not ported / not verified**.
