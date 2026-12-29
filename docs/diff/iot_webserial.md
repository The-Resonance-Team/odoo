# IoT WebSerial

## Scope

Odoo 20 `iot_webserial` adds browser-side Web Serial device support (no IoT
box): a generic `WebSerialDevice` wrapper and a `WebSerialScale` protocol
implementation, plus a `ConnectWebSerialScale` widget. This slice ports the
pure/device-protocol decisions into `packages/addon-iot-webserial`: one root
entry point, `packages/addon-iot-webserial/index.ts`, with `lib/` private.
Tests import only that root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/iot_webserial/`).

"Ported" means the pure decision is in `addon-iot-webserial` and unit-tested;
it does not mean the browser `navigator.serial` runtime, Odoo web assets,
widgets, dialogs, notifications, i18n or UI wiring are ported.

## Method mapping

### `static/src/web_serial_device.js`

| Odoo 20 item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `READ_TIMEOUT_MS = 1000` | `3` | `READ_TIMEOUT_MS` | **Ported**. |
| `WebSerialDevice.serialPortOptions` | `40-45` | `WebSerialDevice.serialPortOptions` | **Ported**: throws `Error("Not implemented")` as in source. |
| `WebSerialDevice.open` | `47-54` | `WebSerialDevice.open` | **Ported**: opens port with options, returns `true` when supported, otherwise closes and returns `false`. |
| `WebSerialDevice.close` | `56-58` | `WebSerialDevice.close` | **Ported**. |
| `WebSerialDevice.supported` | `60-62` | `WebSerialDevice.supported` | **Ported** default (`false`). |
| `WebSerialDevice.write` | `65-72` | `WebSerialDevice.write` | **Ported** for the decision: missing writable throws disconnected; message is UTF-8 encoded and written; writer lock released. The Odoo `_t(...)` translation wrapper is not ported (see Intentional differences). |
| `WebSerialDevice.readUntil` | `75-99` | `WebSerialDevice.readUntil` | **Ported** for the decision: missing readable throws disconnected; reads chunks until terminator or done; timeout releases the reader after 1000ms; any read error becomes disconnected. Bytes after the terminator are buffered for the next read and the timeout/finally double-release is guarded (see Intentional differences). |
| `openWebSerialDevice` | `107-127` | `openWebSerialDevice` | **Ported** for the decision: no serial navigator => `null`; inspects already-allowed connected ports and returns the first device instance that opens successfully. The navigator source is injectable (see Intentional differences). |

### `static/src/web_serial_scale.js`

| Odoo 20 item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `WEIGHT_REGEX` | `5` | `WEIGHT_REGEX` | **Ported**. |
| `STATUS_REGEX` | `7` | `STATUS_REGEX` | **Ported**. |
| `STATUS_BITS` | `9-16` | `STATUS_BITS` | **Ported**. |
| `WebSerialScale.serialPortOptions` | `28-31` | `WebSerialScale.serialPortOptions` | **Ported** (`{ baudRate: 9600, stopBits: 1, parity: "even" }`). |
| `WebSerialScale.supported` | `33-45` | `WebSerialScale.supported` | **Ported**: sends `Ehello`, expects `\x02E\rhello`, then sends `F` and reads until `F`. |
| `WebSerialScale.readWeight` | `48-81` | `WebSerialScale.readWeight` | **Ported**: weight response sets tare/net flag, resets status from byte 0 and returns parsed float; status response updates bits, returns `0` when tare was just enabled, keeps tare state, retries after 100ms while in motion, otherwise returns `null`. |
| `WebSerialScale.updateStatusFromStatusByte` | `84-89` | `WebSerialScale.updateStatusFromStatusByte` | **Ported**. |

### `static/src/widgets/connect_web_serial_scale/connect_web_serial_scale.js` and `.xml`

| Odoo 20 item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `ConnectWebSerialScale` widget / template | JS 1-72, XML 1-10 | none | **Out of scope**: OWL component, browser `navigator.serial.requestPort`, Odoo dialog/notification services, action service and `iot.device` RPC creation are UI/runtime coupled and not ported. |

### Manifest / i18n

| Odoo 20 item | Rewrite entry point | Status |
| --- | --- | --- |
| `__manifest__.py` (depends `web`, assets bundles) | none | **Out of scope**: Odoo addon manifest/assets wiring. Package is a pure TS module with no Odoo web asset bundle. |
| `i18n/iot_webserial.pot` | none | **Out of scope**: translations. |

## Verified versus unknown

**Verified** by `packages/addon-iot-webserial/tests/` (16 tests): the device
open/close/supported decision, write encoding, read-until-terminator chunking,
disconnected write/read errors, the read timeout constant, `openWebSerialDevice`
null/no-supported/first-supported selection, the scale open handshake, gross/net
weight parsing, in-motion retry, tare-just-enabled status returning `0`,
already-tared status returning `null`, other status returning `null`, status
bit mapping and serial port options.

**Unknown / not verified**: real browser Web Serial API behavior
(`navigator.serial`, permission prompts, stream cancel/lock semantics under
device disconnects), the 1000ms timeout's effect on a real locked reader, the
widget's `requestPort`/RPC flow and user-facing notifications, and integration
with Odoo's IoT device model. No differential run against a live browser/Odoo
instance is included.

## Intentional differences

- Odoo code lives under `static/src` as browser modules importing `@web/*`;
  the port is a Bun/TS package with injected serial-port interfaces so protocol
  decisions are testable without a browser or Odoo web runtime.
- Odoo wraps disconnect messages with `_t(...)`; the port uses the same
  English message string directly (no translation runtime).
- `openWebSerialDevice` accepts an optional serial navigator argument for
  injection/testing; by default it reads `globalThis.navigator.serial` like
  Odoo reads `navigator.serial`.
- `readUntil` clears its timeout and guards `reader.releaseLock()` against
  double-release/throwing timer callbacks. The source releases without guards;
  this preserves the observable disconnected/terminator contract while avoiding
  an unhandled timer error in non-browser runtimes.
- `readUntil` returns data up to and including the terminator and buffers any
  bytes after it for the next read. Odoo accumulates and returns the whole
  buffer (including bytes after the terminator), which would make the
  handshake fail when protocol responses coalesce in one chunk; the buffered
  split preserves the source's read-until-terminator decision and makes the
  coalesced case safe.
- The "bad handshake response" test uses a response that contains the
  `hello` terminator but does not match the expected handshake, preserving the
  Odoo test's "wrong response => not supported" decision. Odoo's test string
  (`"NOT A SCALE"`) contains no `hello` terminator, so the source would wait
  for timeout/disconnect rather than return false.

## Evidence

`odoo-old/addons/iot_webserial/__manifest__.py`,
`static/src/web_serial_device.js`,
`static/src/web_serial_scale.js`,
`static/src/widgets/connect_web_serial_scale/connect_web_serial_scale.js`,
`static/src/widgets/connect_web_serial_scale/connect_web_serial_scale.xml`,
`static/tests/fake_serial_port.js`,
`static/tests/web_serial_device.test.js`,
`static/tests/web_serial_scale.test.js`, and the tests under
`packages/addon-iot-webserial/tests/`.
