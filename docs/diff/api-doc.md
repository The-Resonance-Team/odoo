# API documentation (`api_doc`)

## Scope

Odoo 20 `api_doc` is a hidden, auto-installed addon that serves a single-page
API documentation client at `/doc`: JSON reflection endpoints for the model
index and one model's fields and methods, a cached index stored as an
attachment, and an OWL client that searches, renders and runs example
requests. This slice adds the pure behavior in
`packages/addon-api-doc`: one root entry point,
`packages/addon-api-doc/index.ts`, with `lib/` private. Tests import only that
root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-api-doc` sits in tier 1 next to `addon-barcodes`; Odoo's manifest
depends only on `web`, and the package imports no addon at all.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/api_doc/`) and to the core helpers it calls
(`odoo/orm/models.py`, `addons/web/static/src/core/l10n/utils/collation.js`).
Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-api-doc` and unit-tested; it
does not mean the HTTP controller, ORM reflection, attachment storage, assets,
views, translations or OWL components around it are ported. The Python
controller is 676 lines, the model file 23 lines and the client JavaScript
about 1400 lines; most of the JavaScript is OWL components.

`docutils` is a seam, like `phonenumbers` in `addon-phone-validation`: the
field-list extraction is ported, and `RstRenderer` lets the caller supply HTML
rendering. The package's default renderer covers the subset the addon's own
docstrings use (paragraphs, simple bullet lists, inline literals, emphasis);
full docutils rendering is a Gap.

Two Odoo tests assert pure behavior and are ported: `test_doc.py`
`test_parse_signature` (through `dummy_methods.py`'s expected dictionaries) and
`test_private_methods`. The OWL component test `static/tests/api_doc.test.js`
and the browser tour `test_api_doc_tour.py` exercise the UI and are out of
scope.

## Method mapping

### Controller and signature reflection (`controllers/api_doc.py`)

| Odoo 20 method | Source lines | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `DocController.doc_client` | `40-48` | none | **Out of scope**: HTTP route, access group, QWeb template and `X-Frame-Options` header. |
| `doc_bearer_index` | `50-52` | none | **Out of scope**: bearer-auth route delegating to `doc_index`. |
| `doc_index` | `54-138` | `isNoCache`, `docIndexCacheKey`, `isNotModifiedByEtag`, `docIndexAttachmentName`, `docIndexCacheControl` | **Ported** for the cache decisions: `no-cache` parsing, the HMAC key inputs, If-None-Match comparison, the attachment name and the two Cache-Control values. Verified. The HTTP response, HMAC, attachment storage and the `_doc_index` payload are the caller's. |
| `_doc_index` | `140-166` | `isDocumentableModel`, `isDocumentableField` | **Ported** for the filters: the model must be in the registry and readable (a ghost model is skipped), and a field must exist on the model and be readable. Verified. The `ir.model` search, `fields_get` data and the model list assembly are storage-backed and are the caller's. Module ordering is a Gap below. |
| `doc_bearer_modec` | `168-170` | none | **Out of scope**: bearer route alias. |
| `doc_model` | `172-242` | none | **Gap**: builds the per-model document from `ir.model` explanation, `fields_get()` and `_doc_method` over the registry. The ETag decisions reuse the `doc_index` cache helpers. |
| `_doc_method` | `244-303` | `findIntroducingClass`, `docMethodDictionary` | **Ported** for the MRO walk (base-most class wins) and the final dictionary merge (signature plus model/module, or `core`). Verified. `inspect.signature` reflection is `parseSignature`. |
| `get_sorted_installed_modules` | `306-312` | none | **Gap**: needs `ir.module.module` rows and `ModuleGraph` from the DB. |
| `is_public_method` | `315-320` | `isPublicMethod` | **Ported** for the decision tree behind `get_public_method`: underscore/unsafe names, missing or non-callable attributes, class/staticmethods, `@api.private` in the MRO, then the `__deprecated__` flag. Verified for each branch, from `test_private_methods`. |
| `DOC_API_MAGIC_COLUMNS` | `323-324` | `DOC_API_MAGIC_COLUMNS` | **Ported** constant: `MAGIC_COLUMNS` with `display_name` inserted second. Verified. |
| `sort_key_field` | `325-346` | `fieldSortKey`, `compareFieldSortKeys` | **Ported**, verified for magic columns, module fields (depth then name), custom `x_` fields, and the assertion errors. |
| `sort_key_method` | `348-366` | `methodSortKey`, `compareMethodSortKeys`, `findIntroducingClass` | **Ported**, verified for module depth, `core` depth -1 and tuple ordering. |
| `parse_signature` | `368-407` | `parseSignature` | **Ported** for the decision: strip a leading `self`/`cls`, normalize `Self`/`BaseModel`/`Model` returns to `list[int]`, build parameters (kind, default, annotation), collect `api` flags, then enhance from the docstring. Verified by every `DummyMethods` expectation. |
| `enhance_signature_using_docstring` | `409-454` | `enhanceSignatureUsingDocstring` | **Ported** for extracting `:param:`/`:type:`/`:returns:`/`:rtype:`/`:raises:` fields and applying them to the signature. Verified by `DummyMethods` and by the field-kind tests. HTML rendering goes through `RstRenderer`. |
| `RST_INFO_FIELDS` | `456-474` | `RST_INFO_FIELDS` | **Ported** constant: the six `param` aliases, `type`, four `raises` aliases, two `returns` aliases and `rtype`. |
| `RST_PARSE_ERROR` | `476-483` | none | **Out of scope**: logger message. |
| `stringify_annotation` | `485-495` | `stringifyAnnotation` | **Ported** for string annotations (the only annotation values a TypeScript port has). Odoo's `__origin__` and `type` branches have no equivalent; see Gaps. |
| `Signature.as_dict` | `505-521` | `signatureAsDict` | **Ported**, verified through `DummyMethods`: `signature` without annotations, parameters without their name, and optional return/api/raise/doc. |
| `Signature.stringify` | `523-540` | `signatureStringify` | **Ported**, verified for annotations, defaults, the bare `=` form, Python `repr` and each toggle. |
| `Param.from_inspect` | `558-565` | `parseSignature` | **Ported**: kind name, default, stringified annotation, no doc. |
| `Param.as_dict` | `567-586` | `paramAsDict` | **Ported**, verified: omit the common kind, null annotation/doc and the empty default; drop a non-JSON default. |
| `Return.from_inspect` | `594-595` | `parseSignature` | **Ported**: stringified annotation, no doc. |
| `Return.as_dict` | `597-605` | `returnAsDict` | **Ported**, verified through `DummyMethods`. |
| `_DocUtils.tree`, `html`, `html_children` | `648-678` | `parseDocstring`, `renderRstDocument`, `renderRstFragment`, `RstRenderer` | **Partial**: field-list extraction and the documented RST subset are ported and verified; full docutils rendering is a Gap behind the renderer seam. |
| `_DocUtils` settings and root helpers | `608-646` | none | **Out of scope**: docutils publisher configuration. |

### `ir.attachment` (`models/ir_attachment.py`)

| Odoo 20 method | Source lines | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_gc_doc_index` | `12-23` | `matchesDocIndexAttachmentName`, `isStaleDocIndexAttachment` | **Ported** for the stale-attachment decision: the index filename family and a sequence segment different from the current registry sequence. Verified. The search, unlink and logging are the caller's. |

### Model utilities (`static/src/utils/doc_model_utils.js`)

| Odoo 20 method | Source lines | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `FIELDS_DEFAULT` | `1-27` | `FIELDS_DEFAULT` | **Ported** table in Odoo order; the date/datetime entry is `DATE_NOW` (intentional difference below). |
| `getFieldDefaultValue` | `28-35` | `getFieldDefaultValue` | **Ported** for the first-matching-type decision and the null fallback. Verified. |
| `getCreateDict` | `37-45` | `getCreateDict` | **Ported**, verified that only required fields get a default. |
| `getCrudMethodsExamples` | `47-125` | `getCrudMethodsExamples` | **Ported**, verified for the create values, the search_read `"10"` response code, the read_group name and the complete CRUD key set. |
| `getParameterDefaultValue` | `127-146` | `getParameterDefaultValue` | **Ported**, verified for each branch: explicit default, DomainType, str, int/float/complex, bool, args and list-like annotations, dict-like annotations, fallback. |

### Model search (`static/src/utils/doc_model_search.js`)

| Odoo 20 method | Source lines | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `simplifyString` | `3-10` | `simplifyString` | **Ported**, verified for trimming, lowercasing, the ASCII-only filter, accents and nullish input. |
| `stringMatch` | `12-18` | `stringMatch` | **Ported**, verified for the ratio over the raw string length and for no match. Private in Odoo; exported for tests. |
| `search` | `20-82` | `search` | **Ported**, verified for query simplification, the ten/five priority split, priority-then-label ordering, filters and no match. The locale comparator is a caller-overridable seam (`createLocaleCompare` reproduces web's numeric collation with empty values last). |

### Code generation (`static/src/utils/doc_code_gen.js`)

| Odoo 20 method | Source lines | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `LANGUAGES` | `1-6` | `LANGUAGES` | **Ported** constant; `cURL` maps to `bash`. Verified. |
| `noQuotesStringify` | `8-11` | `noQuotesStringify` | **Ported**, verified that object keys are unquoted while string values keep their quotes. |
| `createRequestCode` | `13-95` | `createRequestCode` | **Ported** for json (inline domain), javascript, cURL and python (null to None), plus the unknown-language `undefined`. Verified. |

### Model store (`static/src/doc_model_store.js`)

| Odoo 20 method | Source lines | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `tryParseJSON` | `5-12` | `tryParseJSON` | **Ported**, verified: objects and arrays survive, scalars, null and invalid JSON are null. |
| `loadModels` sort and addon grouping | `76-115` | `sortDocIndexModels`, `groupModelsByAddon` | **Ported** for the two decisions: sort by technical name, group by the first segment, fold groups of at most three models into `other`, always keep `other`. Verified for folding, the three/four boundary, empty input and non-mutation. The RPC, `markRaw` and the reactive store are the caller's. |
| `tryFetch`, `DocAPIError`, `loadModel` | `14-55`, `117-134` | none | **Gap**: browser fetch and error shaping. The JSON body decision is `tryParseJSON`. |
| `getBasicModelData` | `136-138` | none | **Out of scope**: store lookup. |
| `setAPIKey` | `140-144` | none | **Out of scope**: store state. |
| `setActiveModel` | `146-162` | `selectUrlTarget` | **Partial**: the URL/hash target decision is ported and verified; `history.pushState` and the store mutation are the caller's. |
| `executeRequest` | `164-201` | none | **Gap**: browser fetch with the bearer header and response shaping. |

### Responsive UI and client decisions (`static/src/utils/doc_ui_store.js`, `static/src/doc_client.js`)

| Odoo 20 method | Source lines | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `isSmall` | `doc_ui_store.js:4-6` | `isSmall` | **Ported**, verified at 959 and 960. |
| `isMedium` | `doc_ui_store.js:8-10` | `isMedium` | **Ported**, verified at 1199 and 1200. |
| `useDocUI` | `doc_ui_store.js:12-31` | `docUILayout` | **Ported** for the layout values; the OWL env, proxy and resize listener are the caller's. |
| Escape handler | `doc_client.js:49-55` | `shouldClosePanelsOnEscape` | **Ported**, verified that an open modal takes precedence. |
| `onSidebarModelSelected` | `doc_client.js:58-62` | none | **Out of scope**: OWL event handler that closes the sidebar on small screens. |
| `onAsideMethodSelected` | `doc_client.js:64-68` | none | **Out of scope**: OWL event handler. |
| `hasOverlayOpen` | `doc_client.js:70-72` | `hasOverlayOpen` | **Ported**, verified for small/medium/large. |
| `closePanels` | `doc_client.js:74-81` | `closePanels` | **Ported**, verified that inline panels stay open. |
| `selectUrlModel` | `doc_client.js:83-106` | `selectUrlTarget` | **Ported** for the pathname model and the hash method-or-field decision. Verified for method, field, unknown hash, unknown model and a path without `/doc`. Store lookup and `pushState` are the caller's. |
| `toggleTheme`, `setTheme` | `doc_client.js:108-116` | none | **Out of scope**: localStorage and the document body. |
| `modelStoreError` | `doc_client.js:118-124` | none | **Out of scope**: error shape for the dialog. |

### Table, model and request components (`static/src/components/`)

| Odoo 20 method | Source lines | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `TABLE_TYPES` | `doc_table.js:4-8` | `TABLE_TYPES` | **Ported** constant: `id`, `code-like`, `tooltip`. Verified. |
| `computeItems` | `doc_table.js:106-122` | `compareTableRows` | **Ported** comparator, including Odoo's reversed ascending compare. Verified. The reactive sort state is the caller's. |
| `getValue` | `doc_table.js:138-140` | `tableRowValue` | **Ported**, verified for object cells and primitives. |
| `getClass` | `doc_table.js:142-153` | `tableRowClass` | **Ported**, including the `code` versus `code-like` quirk that never applies the monospace class. Verified. |
| `getSortIcon` | `doc_table.js:162-170` | `tableSortIcon` | **Ported**, verified. |
| `getId`, sub-table and tooltip methods | `doc_table.js:44-104`, `124-136`, `155-160`, `172-174` | none | **Out of scope**: DOM, timers, animation frames and row lookup. |
| `TYPE_COLORS` | `doc_model.js:11-15` | `TYPE_COLORS` | **Ported** constant. |
| `getTypeColor` | `doc_model.js:17-23` | `getTypeColor` | **Ported**, verified for the three buckets and an unlisted type. |
| `getTypeData` | `doc_model.js:25-42` | `getTypeData` | **Ported**, verified for the selection sub-table and the relation. |
| `updateModules` | `doc_model.js:166-175` | `collectDocModules` | **Ported**, verified for uniqueness and `core` first. |
| `updateMethods` | `doc_model.js:177-218` | `sortDocMethods`, `buildMethodRequest`, `getCrudMethodsExamples` | **Ported** for the CRUD-first ordering and the example request/response attachment. Verified for ordering and request building. |
| `updateFields` | `doc_model.js:220-264` | `getTypeData` (type cell only) | **Gap**: assembles the reactive table rows from fields_get data and module filters; only the type cell decision is pure and ported. |
| `updateActives`, `setActiveModules`, `toggleAllModules` | `doc_model.js:266-290` | none | **Out of scope**: component state. |
| Component getters (`showDescription`, `modelName`, `isDocTableLoaded`, ...) | `doc_model.js:98-108`, `292-300` | none | **Out of scope**: OWL getters. |
| `getDefaultValue` | `doc_method.js:54-60` | `displayParameterDefault` | **Ported**, verified: quoted strings, raw values, `-` when absent. |
| `request` | `doc_method.js:62-80` | `buildMethodRequest` | **Ported**, verified: `ids` and `context`, `ids` removed for any truthy api list (an empty array is truthy), one example per parameter. |
| `parameters`, `doc`, `isVertical` | `doc_method.js:42-52` | none | **Out of scope**: component getters. |
| `onScroll` | `doc_modal_search.js:76-89` | `computeVirtualWindow` | **Ported**, verified for the window slice, clamping, item cap and custom padding. DOM measurement is the caller's. |
| `onInput`, `onSelect`, `onFilterClick` | `doc_modal_search.js:60-74` | none | **Out of scope**: component handlers; their search call is `search`. |
| `createRequestCode` | `doc_request.js:52-59` | `createRequestCode` | **Ported** through the util; the origin and API key are caller values. |
| `responseText`, `hasResponse` | `doc_request.js:61-68` | none | **Out of scope**: component getters. |
| `execute`, `toggleTraceback`, `onClickClipboard` | `doc_request.js:70-89` | none | **Gap**: browser fetch and clipboard. |

### Everything else in the addon

| Odoo 20 artifact | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `api_action.js` action dictionary | `static/src/api_action.js:4-12` | none | **Out of scope**: web client registry action. |
| OWL bootstrapping (`main.js`, `start_doc_client.js`) | `static/src/main.js`, `static/src/start_doc_client.js` | none | **Out of scope**: browser app startup. |
| OWL components, templates and CSS | `static/src/components/**`, `doc_client.js`, `doc_client.xml`, `doc_client.css` | none | **Out of scope**: UI layer; the pure decisions inside are listed above. |
| Manifest, security group, views, assets, translations | `__manifest__.py`, `security/`, `views/`, `i18n/` | none | **Out of scope**: declarative data, assets and translations. |
| `test_api_doc_tour` | `tests/test_api_doc_tour.py` | none | **Out of scope**: browser tour. |
| `api_doc.test.js` | `static/tests/api_doc.test.js` | none | **Out of scope**: OWL component tests (sidebar, aside, tooltips, editors). |

## Gaps

- `get_sorted_installed_modules`: the installed-module list and dependency graph live in the database (`ir.module.module`, `ModuleGraph`).
- The server-side reflection in `doc_model` and `_doc_index`: `ir.model` rows, `fields_get()`, model explanations, user groups and access checks. The pure filters and ordering helpers are ported; the data assembly is not.
- The HTTP controller (`doc_client`, `doc_index`, `doc_model`, bearer variants): routing, authentication, HMAC ETags, attachment-backed index caching, response headers. The pure cache decisions are ported.
- Full docutils parsing and HTML rendering. The renderer seam covers the documented subset only.
- `stringify_annotation`'s typing-origin and class branches: TypeScript annotation values are already strings.
- `executeRequest` and `tryFetch` browser networking, and the reactive store around them.
- OWL components, templates, styles and assets.
- `updateFields`'s field table assembly beyond the type cell.

## Intentional differences

- **date/datetime example default.** Odoo uses `Date.now.toString()`
  (`doc_model_utils.js:19`), which is the source text of a native function,
  not a date. The port returns an ISO timestamp from an injected clock
  (`getFieldDefaultValue(field, now)`), and `FIELDS_DEFAULT` keeps a
  `DATE_NOW` sentinel for that entry. Verified in `model-utils.test.ts`.
- **`:type:` field.** Odoo assigns the parsed value to `param.annotations`
  (`api_doc.py:448`), a typo for `annotation`, so `:type:` never fills the
  annotation. The port fills `annotation` when it is missing. Verified in
  `signature-fields.test.ts`.
- **ETag comparison.** The controller delegates to werkzeug's
  `is_resource_modified`; the port implements the standard weak ETag
  comparison (`*`, listed tags, `W/` and quotes ignored) without the
  If-Modified-Since branch, which the controller does not pass a date for.

## Verified evidence

`packages/addon-api-doc/tests` has ten files and 136 tests:
`signature.test.ts` (every `DummyMethods` expectation), `signature-fields.test.ts`
(field kinds and dictionary omissions), `rst.test.ts`, `api-index.test.ts`,
`cache.test.ts`, `model-utils.test.ts`, `model-search.test.ts`,
`code-gen.test.ts`, `model-store.test.ts` and `doc-ui.test.ts`. `bun check`
reports no type errors in 24 files.