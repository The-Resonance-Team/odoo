# POS Glory Cash

## Scope

Odoo 20 `pos_glory_cash` integrates a Glory automatic cash machine with POS.
The addon extends `pos.payment.method` with Glory connection fields and a
`glory` cash-machine provider, adds backend settings UI, and implements the
frontend websocket/XML protocol and POS payment flow. This slice adds the pure
behavior in `packages/addon-pos-glory-cash`: one root entry point,
`packages/addon-pos-glory-cash/index.ts`, with `lib/` private. Tests import
only that root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_glory_cash/`).

"Ported" means the pure decision is in `addon-pos-glory-cash` and unit-tested;
it does not mean the ORM wiring, websocket transport, browser/UI flow, views,
assets, i18n or SQL are ported.

## Method mapping

### `pos.payment.method` (`models/pos_payment_method.py`)

| Odoo 20 method/field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `glory_websocket_address`, `glory_username`, `glory_password`, `glory_use_lna` fields | `pos_payment_method.py:7-10` | `GLORY_PAYMENT_FIELDS` | **Ported** as the field-name set. ORM field types/defaults are out of scope. |
| `_get_cash_machine_selection` | `pos_payment_method.py:12-13` | `getGloryCashMachineSelection`, `GLORY_PAYMENT_PROVIDER` | **Ported** for the selection decision (append `('glory', 'Glory')`); ORM selection wiring is out of scope. |
| `_load_pos_data_fields` | `pos_payment_method.py:15-16` | `GLORY_PAYMENT_FIELDS` | **Ported** as the data-field list; POS data-loader wiring is out of scope. |

### `static/src/utils/constants.js`

| Odoo 20 symbol | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `WEBSOCKET_URL` | `constants.js:104` | `WEBSOCKET_URL` | **Ported**. |
| `WEBSOCKET_REQUESTS` | `constants.js:6-25` | `WEBSOCKET_REQUESTS` | **Ported**. |
| `XML_REQUESTS` | `constants.js:30-67` | `XML_REQUESTS` | **Ported**. |
| `GLORY_STATUS` | `constants.js:70-101` | `GLORY_STATUS` | **Ported**. |
| `GLORY_STATUS_STRING` | `constants.js:106-132` | `GLORY_STATUS_STRING` | **Ported** as English source strings; Odoo translates through `_t()` at runtime. |
| `GLORY_RESULT` | `constants.js:135-173` | `GLORY_RESULT` | **Ported**. |
| `GLORY_CURRENCY_STATUS` | `constants.js:176-184` | `GLORY_CURRENCY_STATUS` | **Ported**. |

### `static/src/utils/glory_xml.js`

| Odoo 20 function | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `parseGloryXml` | `glory_xml.js:7-15` | `parseGloryXml` | **Ported** for the wire-format decision (strip control chars, wrap in `<wrapper>`, parse, return children). The port uses a minimal XML tree instead of DOM `Element` instances. |
| `serializeGloryXml` | `glory_xml.js:37-41` | `serializeGloryXml` | **Ported** for the wire-format decision (XML string + NUL terminator). The port serializes the Glory element shape directly instead of using DOM/XMLSerializer. |
| `makeGloryHeader` | `glory_xml.js:48-68` | `makeGloryHeader` | **Ported**, verified for Id, 11-char zero-padded SeqNo and optional SessionID omission. |
| `parseGloryResult` | `glory_xml.js:77-85` | `parseGloryResult` | **Ported**. |
| `parseVerificationInfo` | `glory_xml.js:104-130` | `parseVerificationInfo` | **Ported** for the note/coin verification decision. |

### `static/src/glory_service.js` (pure decisions)

| Odoo 20 method/decision | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `connect` endpoint/port selection | `glory_service.js:90-101` | `buildGloryWebsocketEndpoint` | **Ported** for the protocol/port decision (`https` + no forceHttp => `wss:3001`, otherwise `ws:3000`) and URL shape. Actual websocket connect/reconnect is out of scope. |
| `sendPaymentRequest` blocked-status gate | `glory_service.js:122-142` | `PAYMENT_BLOCKED_STATUSES`, `isPaymentBlockedStatus` | **Ported**. |
| `_parseGloryCashElement` | `glory_service.js:388-399` | `parseGloryCashElement` | **Ported** for the denomination mapping (face value, piece count, currency status). |
| `_getTotalFromGloryCashElement` | `glory_service.js:405-408` | `totalFromGloryCashElement` | **Ported**. |
| `_getTransactionInfo` | `glory_service.js:444-464` | `parseTransactionInfo` | **Ported** for cash given/returned/transaction id extraction. |
| `_sendXmlRequest` session-retry decision | `glory_service.js:523-531` | `shouldRetryXmlRequest` | **Ported** for the one-retry decision on `SESSION_TIMEOUT`/`INVALID_SESSION`; session refresh and transport are out of scope. |
| All other `GloryService` behavior (state machine, websocket lifecycle, occupancy, reset, collect/verify, logging, sequence numbers, event handlers, session/login, inventory/status orchestration) | `glory_service.js` | none | **Out of scope**: runtime/browser/service orchestration coupled to websocket, DOM events, luxon, logger and Owl proxy. |

### `static/src/app/payment_glory.js` and `static/src/app/models/pos_payment.js`

| Odoo 20 method/decision | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `gloryAmountToPosAmount` / amount-to-cents conversion | `payment_glory.js:157-160,342-345` | `gloryAmountToPosAmount`, `posAmountToGloryCents` | **Ported** for the decimal-place conversion. Odoo's final `pos.config.currency_id.round(...)` is not ported (caller/currency rounding). |
| `isForceDoneAllowed` for Glory | `pos_payment.js:5-10` | `isForceDoneAllowedForGlory` | **Ported** as the provider decision (Glory => false). POS model patch wiring is out of scope. |
| Payment flow, dialogs, error/cancel handling, status UI, receipt/inventory display | `payment_glory.js`, `components/*`, `screens/*` | none | **Out of scope**: OWL/POS UI and runtime service integration. |

## Verified versus unknown

**Verified** by `packages/addon-pos-glory-cash/tests/` (unit tests): the Glory
status/result/currency/request constant values, websocket endpoint selection
(http, https, forced local-network HTTP), amount conversion both directions,
blocked-status and session-retry decisions, Glory provider/field/selection
decisions, denomination parsing and cash totals, transaction info extraction,
XML header/result/verification parsing and the XML parse/serialize wire format
for the Odoo test cases.

**Unknown / out of scope**: the real Glory device protocol behavior beyond the
source constants and message shapes, websocket reconnection and visibility
behavior on target browsers, session/occupy sequencing against hardware, the
end-to-end payment/cancel/reset flows, OWL component behavior, admin widget
behavior, POS config currency rounding integration, ORM field storage/security,
views/assets/i18n loading, and `data/neutralize.sql` execution. The XML port
uses a minimal parser adequate for Glory's simple messages; exotic XML features
not present in the addon are not covered.

## Intentional differences

- Odoo XML helpers operate on browser DOM `Element`/`Blob`; the port exposes
  a minimal DOM-like node shape and accepts Blob-like objects with `text()`.
- Status labels are exported as English source strings; Odoo localizes them via
  `_t()` in the frontend.
- `parseGloryResult` returns `UNKNOWN_STATUS_<code>` for unknown codes, same
  as Odoo, including the `null` attribute case.
- Amount conversion is exposed as pure decimal math; Odoo additionally rounds
  through `pos.config.currency_id.round(...)`.

## Evidence

`odoo-old/addons/pos_glory_cash/__manifest__.py`,
`models/pos_payment_method.py`, `static/src/utils/constants.js`,
`static/src/utils/glory_xml.js`, `static/src/glory_service.js`,
`static/src/app/payment_glory.js`, `static/src/app/models/pos_payment.js`,
`static/tests/glory_xml.test.js`, and the tests under
`packages/addon-pos-glory-cash/tests/`.
