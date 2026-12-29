# Report engine: wkhtmltopdf/wkhtmltoimage

## Scope

Odoo 20 `base_report_wkhtmltox` implements the wkhtmltopdf and
wkhtmltoimage rendering engine for reports. This slice adds the pure behavior
in `packages/addon-base-report-wkhtmltox`: one root entry point,
`packages/addon-base-report-wkhtmltox/index.ts`, with `lib/` private. Tests
import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-base-report-wkhtmltox` sits in tier 1
because it imports no other package.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/base_report_wkhtmltox/`). Line numbers are that
checkout's. The addon has no JavaScript of its own: what is ported comes from
`models/ir_actions_report.py`, `__init__.py` and the addon's tests.

"Ported" means the pure decision is in `addon-base-report-wkhtmltox` and
unit-tested; it does not mean the ORM wiring, subprocess execution, QWeb
rendering or DML around it is ported.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_split_table` | `ir_actions_report.py:27-45` | `splitTable` | **Ported, verified** against all seven cases of `test_split_table`, with the `base/tests/split_table` fixtures copied verbatim, plus the positive-limit guard and the root-table error. The document-order snapshot and attribute copy match Odoo's `tree.iter('table')` walk. |
| `WkhtmlInfo` | `48-55` | `WkhtmlInfo` | **Ported** as a type with the same fields in camelCase. |
| `_wkhtml` | `58-124` | `detectWkhtml` | **Ported** for the pure decision: binary presence, first numeric version part, patched-Qt banner, the 0.12.0 upgrade and 0.12.2 DPI zoom thresholds, the single-worker downgrade, broken output and the image version. Verified for each state and both image branches. The subprocesses, `find_in_path`, logging and `functools.cache` are the caller's. |
| `report_type` selection | `130-133` | `WKHTMLTOPDF_REPORT_TYPE` | **Ported, verified** as data: value `qweb-pdf-wkhtmltopdf`, label `PDF (Wkhtmltopdf)`, ondelete `set qweb-pdf`. The ORM field extension is out of scope. |
| `_run_wkhtmltopdf__` | `135-148` | none | **Out of scope**: subprocess execution of the binary. |
| `get_pdf_engine_state` | `150-154` | `getPdfEngineState` | **Ported, verified** for the wkhtmltopdf state and for null (delegate to super) on another engine. |
| `_prepare_wkhtmltopdf_html` | `156-237` | `extractWkhtmlLayoutParts` | **Ported** for the pure tree work: header/footer class-token divs moved into their containers in document order, article bodies with language and matching record id, the fallback body children and the root `data-report-*` attributes. Verified for each. `_get_layout`, `_get_report_url`, QWeb rendering per body (with the language context), `xml_id` and serialization are the caller's. |
| `_build_wkhtmltopdf_args` | `239-319` | `buildWkhtmltopdfArgs` | **Ported, verified** for the base flags, viewport sizes, named and custom paperformats, margins and their specific overrides, DPI selection with the Windows clamp and zoom ratio, header spacing, orientation, header line, smart shrinking, print delay default and the final landscape orientation. The paperformat record is `PaperformatValues`; `_wkhtml().dpi_zoom_ratio`, `report.print_delay` and `os.name` are explicit inputs. |
| `_run_image_engine` | `321-362` | `planImageEngineRun`, `buildWkhtmltoimageArgs`, `checkWkhtmltoimageVersion`, `wkhtmltoimageErrorMessage` | **Ported** for the decision tree and descriptions: engine delegation, test-mode null results, the 0.12.0 version guard with its message, the command arguments and the failure warning with the stderr tail. Verified for each branch. The subprocess, temporary files and reading the images are the caller's. |
| `_run_pdf_engine_without_processing` | `364-489` | `classifyWkhtmltopdfResult` | **Ported** for the return-code decision: success, unpatched-Qt multi-body (skip in tests, error otherwise), plain warning, segfault memory message and generic error, with the English messages and the 1000-character stderr tail. Verified for each case. Cookies, sessions, temporary files, the subprocess, the 4 MiB `_split_table` branch (the split itself is `splitTable`) and reading the PDF are the caller's. |
| `_run_pdf_engine` | `491-509` | none | **Out of scope**: orchestration over ORM records and QWeb; its pieces are mapped above. |

### Hooks and metadata

| Odoo 20 symbol | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `post_init_hook` | `__init__.py:6-7` | `PDF_ENGINE_DEFAULT`, `PDF_ENGINE_DEFAULT_PARAM` | **Gap**: it writes `report.pdf_engine_default = wkhtmltopdf` to `ir.config_parameter` (storage). The key and value are exported; the write is not ported. |
| manifest metadata | `__manifest__.py` | none | **Out of scope**: addon manifest metadata (name, summary, category, auto_install, post_init_hook). |

## Gaps

- Binary discovery (`find_in_path`), the `wkhtmltopdf --version` and
  `wkhtmltoimage --version` subprocesses, their logging and the process-wide
  cache are not ported; `detectWkhtml` takes their outputs as plain values.
- `_run_wkhtmltopdf__` and every real wkhtmltopdf/wkhtmltoimage invocation stay
  with the caller, including the cookie-jar session, the temporary
  header/footer/body/PDF files, the 4 MiB threshold that triggers table
  splitting, reading the produced PDF and the image temporary files.
- QWeb rendering (`_get_layout`, `_get_report_url`, the per-body render with
  `data-oe-lang`, the header/footer `subst` renders), `xml_id` and the
  `debug` context are not ported; `extractWkhtmlLayoutParts` returns the tree
  parts for the caller to render and serialize.
- `_run_pdf_engine` (report record lookup, `with_context(debug=False)`,
  passing the paperformat arguments, returning `html_ids`) is orchestration
  over the ORM and is not ported.
- `post_init_hook` writes an `ir.config_parameter`; only its key and value are
  ported.
- The `report_type` selection field extension and its `ondelete` wiring are ORM
  schema work; only the selection data is ported.
- Translated `UserError` messages: the port returns the English source
  strings, and translation stays with the caller.
- HTML parsing and serialization (lxml.html) are the caller's; `HtmlElement`
  is a plain element tree and text tails are not modeled.

## Verified versus unknown

**Verified** by `packages/addon-base-report-wkhtmltox/tests/` (82 tests across
seven files): the seven split-table fixture cases and the guard errors, the
version key and tuple comparison chains from `parse_version`, every
`detectWkhtml` state and image branch, the engine-state dispatch and selection
constants, the full argument list of `buildWkhtmltopdfArgs` (including
specific-argument overrides, Windows DPI, zoom ratio, custom page sizes and
delay defaulting), the image plan branches, argument list, version guard and
error message, the return-code classification with message tails, and the
layout extraction (header/footer order and removal, class-token matching,
nested articles, record-id matching, fallback body, paperformat attributes and
the missing-main error). Expected values are transcribed from the Odoo source
and its tests; no differential run against a live Odoo is included.

**Unknown**: the behavior of real wkhtmltopdf/wkhtmltoimage binaries (patched
Qt variants, Windows DPI behavior, memory failures), lxml's exact HTML parsing
and serialization of real report bodies, QWeb rendering output, and the
ORM/session/config-parameter integration.

## Intentional differences

- The paperformat record is plain `PaperformatValues`; `_wkhtml()` values,
  `report.print_delay` and `os.name` are explicit inputs instead of the
  cached/environment reads.
- `UserError` and `unittest.SkipTest` become classified outcomes with the
  English source messages; raising and translating stay with the caller.
- Odoo raises `IndexError` when the layout has no `<main>`; the port throws an
  `Error` with a named message.
- Numeric `data-report-*` and `data-oe-id` attributes are read with
  `Number.parseInt`; Odoo's `int()` would raise on malformed values.

## Evidence

`odoo-old/addons/base_report_wkhtmltox/models/ir_actions_report.py`,
`odoo-old/addons/base_report_wkhtmltox/__init__.py`,
`odoo-old/addons/base_report_wkhtmltox/__manifest__.py`,
`odoo-old/addons/base_report_wkhtmltox/tests/test_split_table.py`,
`odoo-old/odoo/addons/base/tests/split_table/*.xml`,
`odoo-old/odoo/tools/parse_version.py`, `odoo-old/odoo/tools/misc.py`
(`split_every`), and the tests under
`packages/addon-base-report-wkhtmltox/tests/`.
