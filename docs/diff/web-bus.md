# Web bus

Source: `odoo-old/addons/bus/controllers/websocket.py`,
`odoo-old/addons/bus/models/ir_websocket.py`, `odoo-old/addons/bus/models/bus.py`,
`odoo-old/addons/bus/bus_dispatcher.py` and `odoo-old/addons/bus/static/src`
(the client worker and `BusPlugin`).

The rewrite serves Odoo's websocket bus at `/websocket` from `apps/api/src/bus/`,
and the web glue in `apps/web/src/core/bus/` speaks the client protocol. The copied
`apps/web/web` tree is the `addons/web` copy only: Odoo 20's bus client lives in
`addons/bus/static/src`, so it is not part of the copy and the glue implements the
client surface the web client resolves as `bus_service`.

## Implemented

| Area | Odoo 20 | Rewrite | Evidence |
| --- | --- | --- | --- |
| Endpoint | `/websocket` route with `websocket=True`; the handshake lives in `WebsocketConnectionHandler.open_connection`. | node:http `upgrade` on `/websocket`, RFC 6455 handshake and frame codec over the raw socket. | `apps/api/src/bus/websocket.server.ts`, `websocket.protocol.ts`, `websocket.connection.ts`; round trip in `bus.websocket.spec.ts`. |
| Authentication | `auth="public"`: the session cookie is read at the handshake; `ir.websocket._authenticate` checks it per message and falls back to `base.public_user`. | The upgrade runs `WsAuthenticator` from `@nestjs/authentication` over the same `SessionAuth` provider and `PrismaSessionStore` as HTTP routes; a connection with no session is closed with 1008. The public-user fallback is not ported. | `apps/api/src/bus/bus.gateway.ts`, `apps/api/src/session/session.auth.ts`. |
| Subscribe | `{event_name: "subscribe", data: {channels, last, check_outdated}}`; `_prepare_subscribe_data` validates the channels and clamps `last`; `dispatch.subscribe` replaces the websocket subscription. | `subscribe` replaces the connection's channel set, clamps `last` to the server's last id and returns the stored notifications after `last` for new channels. | `bus.gateway.ts`, `bus.service.ts`, `bus.service.spec.ts`. |
| Server-added channels | `_build_bus_channel_list` adds `broadcast`, the user's groups, partner and user. | Only `broadcast` is added: group/partner/user channels need Odoo's `(db, model, id)` channel tuples, which the rewrite client does not use yet. | `bus.gateway.ts`. |
| Dispatch | `bus.bus._sendone` writes `bus_bus`; PostgreSQL `NOTIFY` wakes `bus_dispatcher`, which forwards to subscribed websockets. | `BusService.publish` inserts a `BusMessage` row and sends the notification to the subscribers of the serving process. | `bus.service.ts`; the publish/subscribe tests. |
| Catch-up | `_poll` reads `bus_bus` rows after `last` for the subscribed channels; `check_outdated` tests whether the `last` row still exists. | The same reads over `BusMessage`: rows after `last` for the added channels, and `exists(last)` for the outdated message. | `bus.service.ts`, `bus.gateway.ts`. |
| Client | `BusPlugin` plus a SharedWorker: add/delete channel, subscribe by notification type, send, start/stop, reconnect with backoff. | `BusClient` in the page: the same public methods, one socket per tab, exponential backoff, `last` tracking and delivered-id de-duplication; registered as the legacy `bus_service` in the services registry. | `apps/web/src/core/bus/bus-client.ts`, `bus-service.ts`, `apps/web/tests/bus-client.test.ts`. |

## Intentional differences

- Dispatch is per API process: no PostgreSQL `NOTIFY` and no cross-worker fan-out.
  The `BusMessage` log survives a restart and serves catch-up, but the
  subscriptions do not.
- No bus message garbage collection (Odoo's `_gc_messages` autovacuum): rows
  accumulate until a later slice adds retention.
- One websocket per page instead of Odoo's SharedWorker and cross-tab election.
  There is no worker version check (`?version=` is accepted and ignored), no bus
  logs or monitoring, and no presence channels.
- The websocket must reach the API. The Vite dev server serves the page on 8069
  while the API listens on 3000, so `/websocket` needs a websocket proxy there;
  a deployment serves both from one origin.
- The rewrite's `send` event publishes `{channel, type, payload}` to the bus.
  Odoo leaves client events to addon handlers (`ir.websocket._serve_ir_websocket`);
  this slice has no addon bus handlers yet, so `send` is what proves subscription
  and dispatch end to end.
- No per-message rate limiting, server keep-alive ping, or session revalidation
  after the handshake.

## Unknown

- Multi-instance behavior: Odoo shares the bus through PostgreSQL; two API
  processes would each dispatch only to their own subscribers.
- Whether copied web code consumes `bus_service`: the addons/bus client is not
  in `apps/web/web`, so nothing in the copy resolves it yet.
- Odoo's multi-tab election, worker update and presence flows are not exercised
  by the rewrite.
