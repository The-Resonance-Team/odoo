# IoT drivers

## Scope

Odoo 20 `iot_drivers` is the IoT Box hardware proxy runtime: it discovers
devices (USB/serial/printer/display), runs driver threads, exposes HTTP/
longpolling controllers, maintains a websocket connection to Odoo, manages
Wi-Fi/certificates/system services, and pushes device state to the linked
database.

The rewrite adds `packages/addon-iot-drivers`: one root entry point,
`packages/addon-iot-drivers/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-iot-drivers` sits in tier 1 because the Odoo addon has no `depends` and
the package imports no other addon.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/iot_drivers/`). Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-iot-drivers` and unit-tested; it
does not mean the OS, hardware, thread, HTTP, websocket, DBus, CUPS, logging or
subprocess side effects around it are ported. The runtime is intentionally out
of scope.

## Method mapping

### Manager (`main.py`)

| Odoo 20 method/field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `Manager._get_domain` | `53-63` | `computeIotBoxDomain` | **Ported**: dashed IP plus subject with leading `*` stripped; fallback to IP or `127.0.0.1`. |
| `Manager._get_changes_to_send` | `65-107` | `detectIotBoxChanges` | **Ported** for the change decision: device/unsupported key-set changes snapshot keys; domain and version changes are reported. Logging and instance mutation are caller-owned. |
| `Manager._send_all_devices` payload | `121-157` | `buildDevicesPayload` | **Ported** for the device-list shape (name/type/connection, unsupported merged in). HTTP retry, box metadata fetch and websocket startup are out of scope. |
| `Manager.run` / scheduling / wifi / cert / handlers | `180-260` | none | **Out of scope**: threads, schedule, network, system services and startup side effects. |

### Driver (`driver.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `Driver.action` | `63-107` | `executeDriverAction`, `isDuplicateAction` | **Ported**: duplicate `action_unique_id` returns `duplicate`; session owner/session_id patch; printer/payment actions return `pending`; non-printer/payment emit `device_changed`; errors clear the recorded action id and return `error` with the message. Event publication and LRU mutation are caller-owned. |
| `Driver.disconnect` / `status` / registry | `108-116`, `43-62` | `shouldEmitDeviceChanged` | **Partially ported**: event-emission rule is exposed; thread/registry side effects are out of scope. |

### Interface (`interface.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `Interface.update_iot_devices` | `87-105` | `planInterfaceUpdate` | **Ported**: added/removed/unsupported-retry sets and next detected set. |
| `Interface.add_device` | `50-78` | `selectSupportedDriver`, `decideAddDevice`, `unsupportedDeviceRecord` | **Ported**: first supported driver by priority wins; supported devices replace unsupported records; unsupported devices are recorded only when allowed and not already known. Driver instantiation/thread start is caller-owned. |
| `Interface.remove_device` / `run` / `get_devices` | `79-105`, `44-49`, `106-109` | `sortDriversByPriority` | **Partially ported**: priority ordering is ported; disconnect/thread/scan loops are out of scope. |

### Event manager (`event_manager.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_delete_expired_sessions` | `15-24` | `pruneExpiredSessions` | **Ported**: keep sessions requested within ttl (default 70s). |
| `add_request` | `26-47` | `addListenerSession` | **Ported**: expire stale sessions, replace same-session id and report the replaced session to signal. Thread event objects are caller-owned. |
| `device_changed` | `49-90` | `planDeviceChanged`, `popExpiredEvents` | **Ported**: builds event/controller payload, matches sessions by device identifier or type, rewrites `device_identifier` to type for type subscriptions, and only fills sessions without a result. HTTP push and threading events are caller-owned. |

### Communication (`tools/communication.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `handle_message` | `15-115` | `planMessageHandling`, `buildBaseResponse` | **Ported** for routing/response decisions: `iot_action` (unknown device disconnected vs action dispatch), `server_clear`, `server_update`, `restart_odoo` (2s delay), `remote_debug` (Windows no-op, toggle when no status), `reset_password` (ws only), `test_protocol`, `test_connection` (flash LEDs + LAN/WAN qualities), `toggle_custom_handlers`, default empty response. Actual restart/network/password/LED/DBus effects are caller-owned. |

### Helpers / Wi-Fi / upgrade / route

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `get_identifier_string` | `helpers.py:111-113` | `getIdentifierString` | **Ported**. |
| `compute_iot_handlers_addon_name` | `helpers.py:116-121` | `computeIotHandlersAddonName` | **Ported**. |
| `url_is_valid` / `parse_url` | `helpers.py:288-329` | `isUrlValid`, `parseIoTUrl`, `parseTokenLegacyOrUrl`, `ValueError` | **Ported**: http/https, non-localhost host required; query params keep first value; legacy pipe token splits into url/token/db_uuid/enterprise_code. |
| `check_network` | `helpers.py:355-377` | `classifyNetworkQuality` | **Ported** for threshold decision given packet loss/latency/private-host flag. DNS/mtr execution is out of scope. |
| `save_conf_server` / `disconnect_from_server` | `helpers.py:175-219` | `buildServerConf`, `clearedServerConf` | **Ported** for the conf value maps; config writes/restart are out of scope. |
| `get_qr_data_for_wifi` | `wifi.py:291-299` | `getQrDataForWifi`, `buildAccessPointSsid` | **Ported**: access-point nopass QR, WPA QR when ssid+password present, else null. QR image rendering is out of scope. |
| `get_last_stable_odoo_version` / `get_update_day` | `upgrade.py:21-46` | `getLastStableOdooVersion`, `getUpdateDay`, `listUpdateDays` | **Ported**. |
| `route.protect` | `route.py:49-86` | `isProtectedRequestAuthorized` | **Ported** for the dual-auth decision: HMAC-SHA256 of db uuid/enterprise code when both inbound ids are present; token==db_uuid fallback otherwise. HTTP abort is caller-owned. |

### Runtime, controllers and hardware handlers

| Odoo 20 area | Status |
| --- | --- |
| `controllers/*` HTTP endpoints, JSON-RPC bodies, HTML pages | **Out of scope**: web framework/runtime. |
| `websocket_client.py`, `http.py`, `connection_manager.py` | **Out of scope**: network transport and pairing loops. |
| `tools/certificate.py`, `tools/system.py`, `tools/wifi.py` (nmcli/hostapd), `tools/upgrade.py` (git/pip/apt), `tools/helpers.py` IO/logging/sentry | **Out of scope**: OS/process/network/filesystem side effects. |
| `iot_handlers/interfaces/*`, `iot_handlers/drivers/*` concrete hardware drivers | **Out of scope**: hardware protocols and device I/O. Pure command formatting exists in some drivers but was not ported without a stable, hardware-free contract. |
| `server_logger.py`, `exception_logger.py`, `configure.py`, browser/UI assets | **Out of scope**. |

## Intentional differences

- Plans/state are immutable data; Odoo mutates manager/driver/interface/session
  objects in place and uses threads/events.
- `executeDriverAction` takes a `run` callback and returns a plan instead of
  mutating a live driver instance; the caller applies data patches, LRU updates
  and event emission.
- `planMessageHandling` returns an explicit side-effect plan rather than
  executing restarts, network checks, password generation or LED flashes.
- `isProtectedRequestAuthorized` returns a boolean; Odoo's `protect` aborts
  with HTTP 401/403.
- Crypto uses Node/Bun `node:crypto` HMAC/SHA256 for route auth verification;
  no hardware or Odoo runtime dependency is introduced.

## Verified versus unknown

**Verified** by `packages/addon-iot-drivers/tests/` (25 tests across two files):
domain computation, change detection, device payload merge, action dedupe and
response shaping (duplicate/pending/error/success), interface selection/update
planning, session expiry/replacement/matching, message routing plans,
identifier/URL/token/conf helpers, network-quality classification, Wi-Fi QR
data, upgrade schedule and route HMAC/token auth decisions.

**Unknown / not verified**: actual device discovery behavior on Linux/Windows,
CUPS/USB/serial protocol compatibility, websocket reconnection semantics,
certificate issuance flow, Wi-Fi/Nginx/systemd behavior, Odoo `/iot/setup`
contract compatibility against a live server, and concrete driver command
output for real hardware.
