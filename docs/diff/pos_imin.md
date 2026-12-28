# POS iMin

## Scope

Odoo 20 addon `pos_imin` extends Point of Sale to support iMin ePOS printers
without the IoT Box. It adds an `imin` printer type on `pos.printer`, blocks
non-receipt use for that type, hides the `use_lna` option in views, and ships a
frontend POS printer adapter plus a backend "test print" patch around the
bundled `imin-printer` JavaScript SDK.

The rewrite adds `packages/addon-pos-imin`: one root entry point,
`packages/addon-pos-imin/index.ts`, with `lib/` private. Tests import only that
root file. The addon sits in dependency-cruiser tier 5 (the POS-addon tier used
for point_of_sale extensions) and has no workspace dependencies.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/pos_imin/` unless stated otherwise). Line numbers are
that checkout's.

"Ported" means the pure decision is in `addon-pos-imin` and unit-tested; it
does not mean the ORM model, OWL services, browser SDK, views, assets or DML are
ported.

## Method mapping

### `pos.printer` (`models/pos_printer.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `printer_type` selection add `('imin', 'iMin')`, `ondelete={'imin': 'set default'}` | `9-12` | `IMIN_PRINTER_TYPE`, `isIminPrinter` | **Ported (value/identity)**. The `imin` type identifier and type check are ported. The ORM selection extension and `ondelete='set default'` lifecycle are ORM metadata and are **unknown/unported** (no ORM selection registry in this package). |
| `_constrains_imin_printer` | `14-18` | `validateIminPrinterConfig`, `IMIN_ALLOWED_USE_TYPE`, `PosIminError('imin-receipt-only')` | **Ported**. iMin + non-receipt raises the Odoo ValidationError message `"iMin printers can only be used as Receipt printers."`. `tests/printer.test.ts`. |

### `IminPrinterAdapter` (`static/src/app/utils/imin_printer.js`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `printerStatus` / status-ok decision in `sendPrintingJob` | `50-67`, `75-99` | `isIminPrinterStatusOk`, `IMIN_STATUS_OK` | **Ported (decision)**. Status value `0` is treated as ready; any other value (including `-1` when disconnected / on status-read error) is a failure, matching `status.value !== 0`. `tests/printer.test.ts`. |
| `getResultsError` | `140-177` | `getIminPrinterError` | **Ported**. Maps codes `-1/1` (not connected / not powered on), `3` (print head open), `7` (no paper feed), `8` (paper running out), `99`/default (unknown, includes the code) to the Odoo English `_t()` message bodies with title `"Printing failed"`, `successful: false`, and `canRetry` defaulting to `false`. `tests/printer.test.ts`. |
| `setup` / `connect` / `isAvailable` | `9-48` | — | **Unknown/unported**. Browser/WebSocket connection to the local iMin SDK (`IminPrinter` global, `ws://.../websocket` probe) is runtime/hardware coupled. |
| `sendPrintingJob` (render/print/cut flow) | `72-113` | — | **Unknown/unported**. Canvas `toDataURL('image/jpeg')`, SDK `printSingleBitmap` / `printAndFeedPaper(100)` / `partialCut()`, and the 200ms delay are browser/hardware coupled. The status-ok and error-result decisions are ported above. |
| `openCashbox` | `118-135` | — | **Unknown/unported**. SDK `openCashBox()` call; errors are swallowed/logged only. Hardware coupled. |

### `PosTicketPrinterPlugin` patch (`static/src/app/plugins/pos_ticket_printer_plugin.js`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `createPrinterInstance` | `9-38` | `isIminPrinter` | **Partial**. The `printer_type === "imin"` selection decision is represented by `isIminPrinter`. The availability probe, adapter construction, `connect()`, POS service patching and console logging are OWL/runtime coupled and **unported**. |

### Backend test button (`static/src/backend/test_imin/test_imin.js`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_printTo` (iMin branch) | `27-50` | `isIminPrinterStatusOk` | **Partial**. The "status 0 means printable" decision is shared with `isIminPrinterStatusOk`. The ORM read, SDK test-print text/cut flow, notification UI and patch wiring are runtime/UI coupled and **unported**. |

### Views / assets

| Odoo 20 artifact | Source | Status and evidence |
| --- | --- | --- |
| `view_pos_printer_iot_form` / `view_pos_imin_printer_kanban` (show `printer_type`, hide `use_lna` for imin) | `views/pos_printer_views.xml:3-34` | **Unknown/unported**. XML view inheritance; no UI renderer in this package. |
| POS/backend asset wiring, bundled `imin-printer` vendor lib (`imin-printer v1.4.0`) | `__manifest__.py:14-23`, `static/lib/imin-printer/imin-printer.js` | **Unknown/unported**. Browser asset bundle and third-party SDK vendor code. |

## Intentional differences

- The error mapping is a pure function (`getIminPrinterError`) that returns the
  Odoo English message strings; Odoo resolves them through `_t()` at runtime.
  Callers own translation.
- The printer status is modeled as a numeric `statusValue` input. The bundled
  vendor SDK declares string enum values (e.g. `"0"`, `"-1"`) while the Odoo JS
  compares numerically (`!== 0`, `case -1`); the port follows the Odoo JS
  comparison semantics and documents this source ambiguity.
- No ORM model, selection registry, view, asset, or hardware SDK is included;
  the package exposes only the portable decisions.

## Unknown / needs verification

- The actual iMin SDK request/response contract over WebSocket (`/websocket`)
  and the meaning of status codes beyond the cases mapped by Odoo (-1/1/3/7/8/99)
  are not verified beyond the Odoo JS switch and the vendor enum names.
- The `ondelete={'imin': 'set default'}` behavior when the module is removed
  (fallback to the base `pos.printer` default type) is ORM-managed and not
  represented here.
- Whether iMin printing requires any `printer_ip` / `epson_epos` constraint
  interaction beyond the base model's ePoS-only IP constraint is not re-verified;
  the base model constrains `printer_ip` only for `epson_epos`.
- Real-device behavior (paper size support, cash drawer, cut/feed timing, image
  encoding) is hardware dependent and unverified.
