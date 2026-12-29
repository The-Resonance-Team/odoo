# Base report paper muncher

## Scope

Odoo 20 `base_report_paper_muncher` is a hidden tools addon that renders
reports with the in-house [Paper Muncher](https://odoo.github.io/paper-muncher/)
engine. It extends `ir.actions.report` with the `qweb-pdf-paper-muncher` report
type, builds the paper-muncher command line from the report paperformat, runs
the binary as a subprocess, speaks a small HTTP protocol with it over
`h11`, and bridges fallback requests into Odoo's WSGI router.

This slice adds the pure behavior in
`packages/addon-base-report-paper-muncher`: one root entry point,
`packages/addon-base-report-paper-muncher/index.ts`, with `lib/` private.
Tests import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-base-report-paper-muncher` imports no other
addon, so it sits in tier 1. The addon has no JavaScript to port
(`static/` holds only the description icon) and translations stay with the
caller.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/base_report_paper_muncher/`). Line numbers are that
checkout's.

"Ported" means the pure decision is in the package and unit-tested; it does
not mean the subprocess, socket, h11, WSGI router, session or ORM wiring
around it is ported.

## Method mapping

### `paper_muncher.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| constants (`FALLBACK_BIN_PATH` … `GET_DOCUMENT_RE`) | `34-40` | `FALLBACK_BIN_PATH`, `MIN_REQUIRED_VERSION`, `WRITE_TIMEOUT`, `SERVE_TIMEOUT`, `CHUNK_SIZE`, `MAX_INCOMPLETE_EVENT_SIZE`, `matchDocumentTarget` | **Ported** for the values and the document regex; the regex is private behind `matchDocumentTarget`. Verified for the minimum version and both timeouts. |
| `PaperMuncherServer.__slots__`, `__init__` | `44-64` | none | **Out of scope**: process/server object state. |
| `__enter__` | `66-87` | none | **Out of scope**: `Popen`, pipes and the `h11.Connection`. |
| `__exit__` | `89-96` | none | **Out of scope**: terminating and killing the process. |
| `serve` | `98-142` | `remainingTime` | **Out of scope** for the selector loop and pipe reads; the deadline rule it uses is ported as `remainingTime`. |
| `_process_data` | `144-175` | none | **Out of scope**: the `h11` state machine (third-party library). |
| `_process_request` | `177-196` | `matchDocumentTarget`, `planDocumentTarget`, `planPaperMuncherRequest`, `selectDocument` | **Ported**, verified for GET header/footer/index, PUT output, the fallback branches and the literal `.` that `int()` rejects. Sending responses and logging stay with the caller. |
| `_handle_get` | `198-212` | `documentResponseHeaders`, `httpDate` | **Ported** for the response headers (HTML content type, length, server). Building and sending the `h11` events is the caller's. Verified exact headers and the GMT date. |
| `_handle_put` | `214-231` | `outputResponseHeaders`, `isPdfPayload` | **Ported** for the `%PDF-` payload check and the acknowledgement headers (`Content-Length: 0`, `Connection: close`). Storing the PDF, closing stdin and sending are the caller's. Verified. |
| `_handle_fallback` environ | `233-274` | `buildWsgiEnviron` | **Ported** for the WSGI environ: method, path/query split, latin-1 percent decoding, HTTP_ header mapping, content type/length, caller environ overrides. Calling Odoo's `root` is the caller's. Verified for each of those. |
| `start_response` | `276-297` | `prepareResponseHeaders` | **Ported** for the status code, normalized header names, `Connection`/`Upgrade` refusal, `Date`/`Server` defaults and the `X-Sendfile` content-length replacement. `os.path.getsize` is an input. Verified for each branch. |
| fallback response streaming | `298-325` | none | **Out of scope**: iterating the WSGI body, reading the X-Sendfile file and writing h11 events. |
| `_send` | `327-349` | none | **Out of scope**: the selector write loop and pipe writes; its deadline uses `remainingTime`. |
| `_remaining_time` | `351-361` | `remainingTime` | **Ported**, verified for the remaining value, the one-second floor and raising at or past the deadline. Takes `now` instead of reading the monotonic clock. |
| `_normalize_header` | `363-365` | `normalizeHeader` | **Ported**, verified for dash-separated names and Python `title()` around digits. Odoo returns ASCII bytes; the port returns a string. |
| `PaperMuncherInfo` | `368-371` | `PaperMuncherInfo` | **Ported** as a plain interface (`state`, `bin`, `version`). |
| `extract_version` | `374-379` | `extractVersion` | **Ported**, verified for string and byte output, multi-part versions and the failure. |
| `paper_muncher` | `381-410` | `resolveBinPath`, `paperMuncherInfo`, `parseVersion`, `compareVersionKeys` | **Ported** for the decision: PATH binary, fallback path when it exists, failed probe means install, old version means install, otherwise ok. Running the binary, the file check and `@cache` are the caller's. `parseVersion` ports `odoo/tools/parse_version.py`. Verified for 0.6, 0.6.0, 0.5.9, a failed probe and the version ordering chains. |

### `models/ir_actions_report.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `report_type` selection | `23-26` | `REPORT_TYPE_SELECTION` | **Ported** for the selection value, English label and `ondelete`; the ORM field and translation are the caller's. Verified. |
| `get_pdf_engine_state` | `28-33` | `pdfEngineState` | **Ported**, verified for the paper-muncher state and for null meaning "delegate to `super()`". |
| `_run_paper_muncher` argument list | `81-108` | `buildPaperMuncherArgs` | **Ported**, verified for the exact list, scale, margins, header/footer sizes, header/footer pipes, orientation (landscape override, specific landscape, paperformat), feature flag, named paper and custom width/height. |
| `_run_paper_muncher` session, env and server | `109-137` | none | **Out of scope**: `os.environ`, `ExitStack`, session store and token, the `PaperMuncherServer` context and `serve`. |
| `_run_pdf_engine_without_processing` | `139-164` | `isPaperMuncherEngine` | **Ported** for the dispatch decision; the ORM call is the caller's. |
| `_run_pdf_engine` | `166-187` | `isPaperMuncherEngine` | **Ported** for the dispatch decision; `_get_report`, `_prepare_html`, `_run_paper_muncher` and the returned HTML ids are the caller's. |

### `tests/test_report.py`

| Odoo 20 test | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `setUpClass` report, view and partners | `14-44` | none | **Out of scope**: ORM fixtures. |
| `setUp` serve patch and test cursor | `46-76` | none | **Out of scope**: `HttpCase` cursor cookie plumbing. |
| `_render_pdf` | `78-81` | none | **Out of scope**: rendering through the report engine. |
| `test_render_single_document` | `83-85` | `isPdfPayload` | **Gap**: the assertion is that rendered bytes start with `%PDF-`, which needs the binary, a database and HTTP. The pure prefix predicate is ported and tested; no document content can be asserted without rendering. |
| `test_render_multiple_documents` | `87-89` | `isPdfPayload` | **Gap**, same as the single-document test. |

## Gaps

- The Paper Muncher subprocess server is not ported: `Popen`, pipe reads and
  writes, selectors, the `h11` connection state machine, write deadlines and
  process teardown.
- The WSGI side stops at the environ and response headers: calling Odoo's
  router, streaming the response body, reading an X-Sendfile target and
  writing h11 events stay with the caller.
- The ORM side is not ported: the `report_type` field extension, the
  `ir.actions.report` overrides, `_get_report`, `_prepare_html`,
  `get_paperformat` and the session/token setup.
- The addon's HTTP tests need a live Odoo, a database and the paper-muncher
  binary; only the `%PDF-` predicate they assert is expressible without them.
- No JavaScript exists in the addon; translations (`i18n/`) and the static
  description are out of scope.

## Verified versus unknown

**Verified** by `packages/addon-base-report-paper-muncher/tests/` (64 tests
across four files): the document target regex and routing, document selection,
the PDF payload check, remaining time, header normalization, both response
header sets, the WSGI environ (including latin-1 path decoding, content header
movement and caller overrides), the start_response header rules, version
extraction, Odoo's version-key ordering, bin path resolution, the usable/install
decision and the exact paper-muncher argument list. Expected values are
transcribed from the Odoo source; no differential run against a live Odoo or
paper-muncher binary is included.

**Unknown**: the exact behavior of a real paper-muncher binary, h11 event
sequencing and error messages, subprocess and selector timing, session store
and test-cursor behavior, Odoo router responses and X-Sendfile files, the
rendered PDF content, and translated labels.

## Intentional differences

- Odoo's `False` is `null`; the empty version tuple is `[]`.
- Byte strings become TS strings or `Uint8Array`; `normalizeHeader` returns a
  string where Odoo returns ASCII bytes, and `wsgi.errors` is caller-provided.
- `remainingTime` takes `now`; `prepareResponseHeaders` takes the Date value
  and the X-Sendfile size instead of clock and filesystem reads.
- `buildPaperMuncherArgs` takes a body count, plain paperformat values and a
  feature flag instead of a recordset and `os.environ`.
- Odoo raises `RuntimeError`, `ValueError`, `TimeoutError`, `AssertionError`
  and `IndexError`; the port raises `PaperMuncherError` with a stable code and
  the English source message, and callers translate.
- `parseVersion` compares key strings with JavaScript's string ordering; it
  matches Python for the ASCII versions Odoo produces.

## Evidence

`odoo-old/addons/base_report_paper_muncher/paper_muncher.py`,
`models/ir_actions_report.py`, `tests/test_report.py`,
`odoo-old/odoo/tools/parse_version.py`, and the tests under
`packages/addon-base-report-paper-muncher/tests/`.
