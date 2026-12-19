# Bus

## Scope

Odoo 20 `bus` is the instant-messaging bus: `bus.bus` stores notifications,
`ir.websocket` prepares subscriptions, and a dispatcher fans PostgreSQL
`NOTIFY imbus` payloads out to websocket subscribers. The addon also owns the
websocket transport itself (`websocket.py`, `websocket_protocol.py`,
`bus_dispatcher.py`, `controllers/`) and session helpers.

The rewrite already serves the bus over websocket in `apps/api/src/bus`
(`bus.gateway.ts`, `bus.service.ts`, `websocket.protocol.ts`, #388, commit
`446d3dbe`): the HTTP upgrade, RFC 6455 framing, in-process subscriptions, the
last notification id and catch-up reads. This slice adds the domain logic that
the API does not own, in `packages/addon-bus`: one root entry point,
`packages/addon-bus/index.ts`, with `lib/` private. Tests import only that root
file.

Presence is in scope even though the pinned checkout keeps it in `mail`:
Odoo 20 moved `bus/models/bus_presence.py` to `mail/models/mail_presence.py`
(commit `7100c69c`, "[MOV] bus, mail, *: move presence to mail"), so
`lib/presence.ts` ports the presence computes from the mail files and cites
them.

Storage already exists: `BusMessage` in
`packages/pkg-db/prisma/models/bus/bus.prisma` is the `bus_bus` table
(`channel`, `message`, `created_at`). Storage is not behavior; this package
adds none of it.

The addon tier order is declared in `.dependency-cruiser.cjs`: `addon-bus`
sits in tier 1 next to `addon-base`, because the package imports no addon and
lower-tier addons such as `addon-mail` (tier 2) may later import it. Its
manifest depends on `base` and `web`; the package today takes plain values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/bus/` unless stated otherwise). Line numbers are that
checkout's.

"Ported" means the pure body is in `addon-bus` and unit-tested; it does not
mean the ORM wiring, SQL, NOTIFY delivery or websocket transport around it is
ported.

## Method mapping

### `bus.bus` (`models/bus.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `DEFAULT_GC_RETENTION_SECONDS` | `15` | `DEFAULT_GC_RETENTION_SECONDS` | **Ported**: the 24 hour default. |
| `ODOO_NOTIFY_FUNCTION` | `18` | none | **Out of scope**: the PostgreSQL NOTIFY function is transport, owned by the service layer. |
| `get_notify_payload_max_length` | `21-28` | `parseNotifyPayloadMaxLength` | **Ported**: `ODOO_NOTIFY_PAYLOAD_MAX_LENGTH` as an integer, default `8000` on unset or invalid. Tested for unset, whitespace/sign, float, empty and non-numeric. |
| `NOTIFY_PAYLOAD_MAX_LENGTH` | `32` | `DEFAULT_NOTIFY_PAYLOAD_MAX_LENGTH` | **Ported** as a default parameter: the module-level env read is a process detail, so each function takes the maximum. |
| `SKIP_NOTIFICATION` | `33-35` | `SKIP_NOTIFICATION` | **Ported**: a unique symbol returned by the prepare hook. |
| `channel_with_db` | `41-48` | `channelWithDb` | **Ported**: string, record and (record, subchannel) forms; any other value unchanged. |
| `get_notify_payloads` | `51-68` | `getNotifyPayloads` | **Ported**: recursive halving with `math.ceil`, strictly `<` the UTF-8 byte maximum, a single channel never split. Mirrors `test_notify.py::test_get_notify_payloads`. |
| `channel`, `message`, `create_date` fields | `76-78` | none | **Storage only**: `BusMessage` in pkg-db. |
| `_gc_messages` | `80-89` | `computeGcCutoff` | **Ported** for the cutoff (`now - retention`); the direct SQL `DELETE` is a DB write and stays with the storage layer. `ir.config_parameter` lookup is the caller's. Mirrors `test_bus_gc.py`. |
| `_sendone` | `91-109` | `planBusWrites`, `isDeprecatedPartnerChannel` | **Ported** for the queued `(channel, type, payload)` shape and the deprecated `res.partner` predicate; the precommit queue and the warning log are ORM side effects. |
| `_prepare_payload` | `111-116` | `preparePayload`, `SKIP_NOTIFICATION` | **Ported**: the default hook returns the payload; a hook may compute late or skip. |
| `_ensure_hooks` | `118-137` | `planBusWrites` | **Ported** for the row values (`channel` and `{type, payload}` JSON) and the first-seen channel set; row creation is a DB write. |
| `_ensure_notify_hook` | `139-170` | `mergeChannels` | **Ported** for merging into the pending channel set; the postcommit `NOTIFY imbus` query is transport. |
| `_poll` | `172-180` | `collapseChannelsByLastId`, `groupNotificationsByChannel`, `sortNotificationsById` | **Ported** for the fetch planning, grouping and id sort; the SQL query is not. |
| `_bus_last_id` | `182-184` | none | **Out of scope**: a DB read already served by `apps/api/src/bus/bus.service.ts` (`lastId`). |

### Bus tools (`tools/notifications.py`, `tools/misc.py`, `tools/orjson.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `json_dump` | `notifications.py:10-11` | `jsonDump` | **Ported**: compact separators. Odoo's `json_default` (datetime, recordset) is a gap, values must already be JSON. |
| `fetch_bus_notifications` | `notifications.py:14-57` | `collapseChannelsByLastId`, `groupNotificationsByChannel` | **Ported** for the pure planning: min id per channel, row grouping in id order, message decode. The SQL `VALUES` join and `ignore_ids` clause are not ported. |
| `tuplify` | `misc.py:10-13` | `channelKey`, `parseChannel` | **Ported**: JavaScript arrays need no list-to-tuple conversion; the compact JSON string is the hashable identity Odoo gets from the tuple. |
| `acquire_cursor` | `misc.py:21-56` | none | **Out of scope**: database pool retry. |
| `orjson.dumps` / `orjson.loads` | `tools/orjson.py:1-18` | `jsonDump`, `JSON.parse` | **Ported** for the JSON behavior; the orjson speed path is not. |

### `ir.websocket` (`models/ir_websocket.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_build_bus_channel_list` | `21-35` | `buildBusChannelList` | **Ported**: client channels, `'broadcast'`, the user's groups, then partner and user when the session has a uid. Returns a new list instead of mutating. Mirrors `test_ir_websocket.py::test_build_bus_channel_list`. |
| `_serve_ir_websocket` | `37-43` | none | **Out of scope**: event routing and addon overrides. |
| `_prepare_subscribe_data` | `45-83` | `prepareSubscribeData`, `assertStringChannels` | **Ported**: string-only validation with Odoo's exact `ValueError` message, invalid/missing `last` replaced by the bus last id, a higher one clamped, channels expanded, normalized and deduplicated in order. Mirrors `test_ir_websocket.py::test_only_allow_string_channels_from_frontend`. |
| `_subscribe` | `85-103` | `shouldResetLastId` | **Ported** for the reset decision (prepared id differs from requested); the `check_outdated` DB search and the worker message are not. |
| `_on_websocket_closed` | `105-108` | none | **Out of scope**: hook. The presence close behavior is ported from `mail` (`computePresenceOnClose`). |
| `_authenticate` | `110-116` | none | **Out of scope**: session check and user switch. |

### Bus dispatcher (`bus_dispatcher.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `ChannelTopic.MAX_HISTORY_SEC` | `140-148` | `ChannelTopic.MAX_HISTORY_SEC` | **Ported**: 10 seconds. |
| `ChannelTopic.__init__` state | `150-169` | `ChannelTopic` fields | **Ported**: channel, state, last fetched id, history, waiting room, snapshot, websockets. |
| `ChannelTopic.excluded_ids` | `171-174` | `ChannelTopic.excludedIds` | **Ported**. |
| `ChannelTopic._update_history` | `176-201` | `ChannelTopic.updateHistory` | **Ported**: sorted insertion, only the expired prefix advances `last_fetched_id`. The clock is a parameter. |
| `ChannelTopic._forward_notifications` | `204-214` | `forward` callback | **Ported** as a callback decision: the caller serializes and sends. |
| `ChannelTopic.dispatch_notifications` | `217-238` | `ChannelTopic.dispatchNotifications` | **Ported**: per-waiting-subscriber catch-up by `bisect_right`, history exclusion for full subscribers, history update only after forwarding. |
| `BusDispatcher.subscribe` / `unsubscribe` | `396-441` | `ChannelTopic.subscribe` / `unsubscribe` | **Ported** for the waiting-room and state bookkeeping; the DB lock and topic maps stay in the dispatcher. |
| `BusDispatcher._claim` | `477-489` | `ChannelTopic.claim` | **Ported**: in flight, waiting room swapped into the snapshot. |
| `BusDispatcher._release_claims` | `491-525` | `ChannelTopic.release` | **Ported**: promote on success, restore on rollback, skip left subscribers, drop empty, requeue dirty or rolled back. |
| `BusDispatcher._fetch` | `527-541` | `planBusFetch` | **Ported**: group by lower bound (minimum with waiting-room ids), excluded ids only for fully subscribed topics. |
| `BusDispatcher._dispatch` | `543-551` | `ChannelTopic.dispatchNotifications` | **Ported** per topic. |
| `BusDispatcher._kick_invalid_sessions` | `553-570` | none | **Out of scope**: session validation and close. |
| listener/worker threads, cursors, queues, locks, retries | `241-394` | none | **Out of scope**: concurrency and DB access; `apps/api` owns the in-process dispatch. |

### Presence (`mail/models/mail_presence.py`, `mail/models/ir_websocket.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `UPDATE_PRESENCE_DELAY`, `DISCONNECTION_TIMER`, `AWAY_TIMER`, `PRESENCE_OUTDATED_TIMER` | `mail_presence.py:10-13` | same names | **Ported**: 60, 65, 1800 and 43200 seconds. |
| `_update_presence` values | `mail_presence.py:81-94` | `computePresenceUpdate` | **Ported**: `last_poll` now, `last_presence` now minus the inactivity period, `away` strictly above `AWAY_TIMER * 1000`, else `online`. Tested at the boundary. The ORM write/create is not ported. |
| `_send_presence` | `mail_presence.py:96-111` | `computePresenceNotification` | **Ported** for the two payload shapes (`im_status` in the persona's `presence` scope, `presence_status` on the persona). `Store` rendering and `persona.im_status` (a res.users/mail.guest compute) are a gap. |
| `_gc_bus_presence` | `mail_presence.py:113-117` | `computePresenceGcCutoff` | **Ported** for the cutoff; the search/unlink is a DB write. |
| `_try_update_presence` | `mail_presence.py:62-78` | none | **Out of scope**: commit/rollback and concurrency retry. |
| `create`, `write`, `unlink` | `mail_presence.py:45-60` | none | **Out of scope**: ORM writes and notification triggers. |
| `PRESENCE_CHANNEL_PREFIX`, `PRESENCE_CHANNEL_REGEX` | `mail ir_websocket.py:12-17` | `PRESENCE_CHANNEL_PREFIX`, `parsePresenceChannel` | **Ported**: model, id and optional `64 hex + o0x + hex` token. |
| `_build_bus_channel_list` presence parsing | `mail ir_websocket.py:43-55` | `parsePresenceChannel` | **Ported** for the prefix clearing and channel parse; the malformed-channel log is not. |
| access filtering | `mail ir_websocket.py:56-90` | none | **Gap**: `has_access('read')` and `verify_limited_field_access_token` need ORM records and ACLs. |
| `_on_websocket_closed` | `mail ir_websocket.py:92-100` | `computePresenceOnClose` | **Ported** for the offline decision; the writes are not. |
| `_update_mail_presence` | `mail ir_websocket.py:36-41` | none | **Out of scope**: persona resolution and the presence write. |

### Other bus models and the websocket transport

| Odoo 20 file or method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `bus.listener.mixin._bus_send`, `_bus_channels` | `models/bus_listener_mixin.py:9-22` | none | **Gap**: recordset iteration and `_sendone`; `channelWithDb` covers the channel shapes it produces. |
| `res.partner`, `res.users`, `res.users.settings`, `res.groups`, `ir.attachment` bus mixins | `models/res_partner.py`, `res_users.py`, `res_users_settings.py`, `res_groups.py`, `ir_attachment.py` | none | **Out of scope**: ORM model inheritance and channel resolution. |
| `ir.http._get_bus_session_info`, session info | `models/ir_http.py:6-30` | none | **Out of scope**: HTTP session info, served by `apps/api`. |
| `ir.model._get_model_definitions` | `models/ir_model.py:6-40` | none | **Out of scope**: ORM field metadata for the websocket worker. |
| `ir.qweb` websocket worker assets | `models/ir_qweb.py:6-12` | none | **Out of scope**: asset bundling. |
| `Websocket`, `Frame`, `CloseFrame`, `WebsocketConnectionHandler`, opcodes, close codes | `websocket.py`, `websocket_protocol.py` | none | **Out of scope**: transport, already implemented in `apps/api/src/bus/websocket.protocol.ts`. |
| websocket controller routes (`/websocket`, health, peek notifications, bundle) | `controllers/websocket.py` | none | **Out of scope**: HTTP routes, served by `apps/api`. |
| session token helpers, `new_env` | `session_helpers.py` | none | **Out of scope**: sessions and SQL. |

## Out of scope

- The websocket transport: handshake, framing, ping/pong, close codes,
  rate limiting, timeouts, thread and worker orchestration.
- PostgreSQL `LISTEN`/`NOTIFY imbus`, cursor pools and the dispatcher's
  threads and locks.
- All ORM writes: creating `bus_bus` rows, presence rows, config parameters,
  precommit/postcommit hooks.
- SQL queries (fetch, GC, last id, `check_outdated`).
- HTTP routes, session authentication, assets and views.
- ACL and limited-field-token verification for presence channels.
- `res.users`/`mail.guest` `im_status` computes, which live outside the bus.

## Unknown

- Runtime parity with Odoo: no differential run. The bus tests that exist are
  integration tests (websocket, DB), so most expected values are transcribed
  from the source; `test_notify.py::test_get_notify_payloads`,
  `test_ir_websocket.py::test_build_bus_channel_list` and `test_bus_gc.py` are
  mirrored directly.
- The order of `res.users.all_group_ids` in a real environment: the caller
  passes the ids; Odoo's recordset order is not reproduced here.
- How often concurrent transactions really need the 10 second safety window:
  the window is preserved as-is, not measured.
- Whether a future Odoo revision moves presence back to `bus`: the citations
  follow the pinned checkout, where it is in `mail`.

## Intentional differences

- A channel's identity is its compact JSON string, not a Python tuple:
  JavaScript arrays have no value identity. This is the same key Odoo uses for
  the fetch dict (`json_dump(channel)`).
- Clocks are injected (`now` parameters) instead of read inside the functions,
  so the safety window and presence boundaries are testable.
- `computePresenceUpdate` reads the clock once; Odoo calls
  `fields.Datetime.now()` twice, which can differ by microseconds.
- `buildBusChannelList` returns a new list; Odoo mutates and returns the one
  it was given.
- Logging side effects (malformed presence channel, deprecated partner
  channel, oversized NOTIFY payload) are not ported.
- `parseNotifyPayloadMaxLength` accepts Python `int()` whitespace and sign,
  but not its underscore separators or unicode digits.