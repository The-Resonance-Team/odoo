# Printer

## Scope

Odoo 20 `printer` defines `printer.printer`, extends `ir.actions.report`
with printer links and print-job generation, and adds a
`select.printers.wizard` for choosing printers. This slice adds the pure
behavior in `packages/addon-printer`: one root entry point,
`packages/addon-printer/index.ts`, with `lib/` private. Tests import only that
root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-printer` sits in tier 1 (manifest depends on `base` only; the package
imports no addon).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/printer/`).

"Ported" means the pure decision is in `addon-printer` and unit-tested; it
does not mean the ORM wiring, SQL, access rules, views, assets, controllers,
wkhtml rendering or browser print transport are ported.

## Method mapping

### `printer.printer` (`models/printer.py`)

| Odoo 20 method/field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `type` selection + default | `12-17` | `PRINTER_TYPES`, `PRINTER_TYPE_LABELS`, `DEFAULT_PRINTER_TYPE` | **Ported**: `zpl`/`epos` values, labels and default `zpl`. |
| `_compute_display_name` | `19-27` | `computePrinterDisplayName` | **Ported** for the decision: `formatted_display_name` context yields `"<TypeLabel> - <name>"`, otherwise the raw name. The `depends`/context invalidation and recordset iteration are the caller's. |
| `name` / `ip_address` / `report_ids` fields | `9-11` | none | **Out of scope**: schema/ORM. |

### `ir.actions.report` (`models/ir_actions_report.py`)

| Odoo 20 method/constant | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `EPOS_PAPER_WIDTH_DOTS`, `EPOS_PAPER_WIDTH_CSS_PX` | `11-12` | `EPOS_PAPER_WIDTH_DOTS`, `EPOS_PAPER_WIDTH_CSS_PX` | **Ported**. |
| `epos_template` | `14-25` | `buildEposEnvelope` | **Ported**: envelope XML with width, height and base64 image payload. |
| `thermal_printer_format` | `28-46` | `thermalPrinterFormat` | **Ported** for the raster/format decision: PNG decode, grayscale (ITU-R 601-2), optional landscape rotation, resize to 576-dot width preserving aspect ratio, invert, Floyd-Steinberg 1-bit dithering, base64-packed payload, ePOS envelope. Verified structurally against the Odoo test cases (dimensions, rotation, XML shape, base64, cut element, grayscale/RGBA input). Pixel-level dithering/resampling may differ from Pillow for non-trivial images (unknown; Odoo tests assert no pixel golden). |
| `get_print_jobs` | `40-87` | `shouldProduceZplJob`, `shouldProduceEposJob`, `buildZplJob`, `buildEposJob`, `decidePrintJobs`, `hasPrinterType` | **Partially ported**: the branch decisions (qweb-text + name contains `zpl` + ZPL printer; qweb-pdf + ePOS printer), ePOS HTML preparation (`prepareEposHtml` injects base href and zoom), and payload encoding are ported. The ORM/report rendering (`_get_report`, `_render`, `_render_qweb_html`, `_run_image_engine`, `_get_report_url`) and recordset filtering are the caller's; `decidePrintJobs` consumes pre-rendered bytes. |
| `_read_format` | `89-105` | none | **Out of scope**: ORM read override and context enrichment. |
| `report_action` | `107-119` | none | **Out of scope**: action dict/ORM orchestration. |
| `_get_readable_fields` | `121-124` | none | **Out of scope**: ORM field exposure. |
| `get_select_printer_wizard` | `126-159` | `filterCachedPrinterIds` | **Partially ported**: the cached-printer filtering decision is ported (keep cached ids still linked to the report, in available order). The wizard creation, action dict, context and RPC/read are the caller's. |

### `select.printers.wizard` (`wizard/select_printers_wizard.py`)

| Odoo 20 method/field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `printer_ids` domain | `11-14` | none | **Out of scope**: transient model/domain. |
| `do_not_ask_again` default/help | `15-21` | `DEFAULT_DO_NOT_ASK_AGAIN` | **Ported** default (`False`); help text is out of scope. |

### JS / assets / views / security / demo

| Odoo 20 artifact | Source | Status |
| --- | --- | --- |
| `print_action_handler.js` (zpl/ePOS HTTP transport, registry) | `static/src/print_action_handler.js` | **Unported / unknown**: browser runtime (fetch, DOMParser, notification, AbortSignal, CORS mode) and printer-network behavior. |
| `report_printers_cache.js` (localStorage cache/service) | `static/src/services/report_printers_cache.js` | **Unported / unknown**: browser service/localStorage/UI blocking. |
| `reset_cached_printers` client action, wizard JS, tours, unit JS test | `static/src/**`, `static/tests/**` | **Out of scope**: browser/UI tests and assets. |
| Views, security CSV, demo XML, manifest assets/i18n | `views/`, `security/`, `demo/`, `__manifest__.py`, `i18n/` | **Out of scope**: UI/data/i18n packaging. |

## Verified versus unknown

**Verified** by `packages/addon-printer/tests/` (thermal format, print-job
decisions, printer display name, wizard cache filter): the Odoo
`thermal_printer_format` structural cases (bytes/Uint8Array output, XML
envelope, 576-dot width, aspect ratio, landscape rotation, portrait/square no
rotation, valid base64 payload, cut element, grayscale/RGBA input) and the
no-rotation ePOS job case; the `get_print_jobs` branch decisions and payload
shape (ePOS job for qweb-pdf + ePOS printer, no job without printer, no job
when image render fails, no image path for non-pdf, ZPL job for qweb-text name
containing `zpl`, ZPL precedence by report type); ePOS HTML base-href/zoom
injection and first-head replacement; printer display name and defaults; cached
printer id filtering.

**Unknown**: ORM compute/store/depends wiring, report rendering and
wkhtmltoimage behavior, actual printer network protocols/timeouts/error codes,
localStorage cache semantics, UI wizard/action behavior, access rules, record
ordering, and translations. Pixel-identical raster output versus Pillow (resize
kernel edge handling and dithering error propagation details) is not
golden-tested by Odoo and is unknown for non-solid images.

## Intentional differences

- Odoo returns Python `bytes`; the port returns `Uint8Array`. Callers that need
  Node/Bun `Buffer` can wrap the result.
- `thermal_printer_format(data, rotate_landscape=True)` becomes
  `thermalPrinterFormat(data, { rotateLandscape })` (default `true`).
- The ePOS SOAP template is exposed as `buildEposEnvelope(...)` rather than a
  module-level format string constant.
- `get_print_jobs` is not an ORM method here; `decidePrintJobs` takes
  report metadata and pre-rendered bytes and returns the same job shapes.
- The PNG raster path is implemented in pure TypeScript (Bun `inflateSync`)
  instead of Pillow; structural behavior matches the Odoo tests, pixel-exact
  parity is not claimed.

## Evidence

`odoo-old/addons/printer/models/printer.py`,
`odoo-old/addons/printer/models/ir_actions_report.py`,
`odoo-old/addons/printer/wizard/select_printers_wizard.py`,
`odoo-old/addons/printer/tests/test_thermal_printer_format.py`,
`odoo-old/addons/printer/tests/test_get_print_jobs.py`, and the tests under
`packages/addon-printer/tests/`.
