# Base import module

## Scope

Odoo 20 `base_import_module` lets an administrator import a data module from
a ZIP archive: it validates the archive, reads each module manifest, installs
missing dependencies, loads the declared data files, stores static files and
translations as attachments, registers manifest assets, and keeps imported
modules out of the regular addon loading path.

The rewrite adds `packages/addon-base-import-module`: one root entry point,
`packages/addon-base-import-module/index.ts`, with `lib/` private. Tests
import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-base-import-module` sits in tier 1 and
imports no other addon.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/base_import_module/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-base-import-module` and
unit-tested; it does not mean the ORM wiring, views, data, controllers or DML
around it are ported. Reading ZIP files, extracting them, ORM writes, queries
and HTTP controllers are out of scope and caller-supplied.

Core Odoo helpers this addon depends on were ported alongside it because the
addon's decisions are meaningless without them: `adapt_version` and the
`Manifest.version` property (`odoo/modules/module.py:218-223, 579-596`),
the module-name regex (`module.py:56`), `topological_sort`
(`odoo/tools/misc.py:344-374`), `get_base_langs`
(`odoo/tools/translate.py:2416-2427`), and `is_wildcard_glob` /
`_process_command` (`odoo/addons/base/models/ir_asset.py:40-43, 368-378`).

## Method mapping

### `base.import.module` (`models/base_import_module.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields `module_file`, `state`, `import_message`, `force`, `with_demo`, `modules_dependencies` | `7-14` | none | **Out of scope**: storage and widget configuration. |
| `import_module` | `16-25` | `importModuleUrlAction` | **Ported** only as the returned action shape (`act_url`, `self`, `/odoo`). Opening the attachment, the ORM import call and the controller behind `/odoo` are out of scope. |
| `get_dependencies_to_install_names` | `27-29` | `resolveMissingDependencies` | **Ported** as the `toInstall` names of the dependency resolution below. |
| `action_module_open` | `31-40` | `moduleOpenAction` | **Ported**: the window action filtering `ir.module.module` on the context `module_name` list. |

### `ir.module.module` (`models/ir_module.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields `imported`, `module_type`, `total_lines_of_code` | `19-47` | none | **Out of scope**: storage; `module_type` is only read by the domain predicate. |
| `_get_imported_module_names` | `49-52` | `importedModuleNames` | **Ported**: the ordered set of installed imported module names. The search is the caller's. |
| `_get_modules_to_load_domain` | `54-57` | `modulesToLoadDomain` | **Ported**: the super domain gains `('imported', '=', False)`. |
| `_load_module_terms` | `59-87` | `translationAttachmentValues`, `translationAttachmentXmlId`, `getBaseLangs` | **Out of scope** for the loading: the translation importer, attachment search and writes are ORM behavior. The attachment name/url spec and base-language expansion are ported; the `Manifest.for_addon` skip is caller-supplied. |
| `_get_latest_version` | `89-94` | `installedVersionPlan` | **Ported** as the plan: imported modules with a latest version copy it to `installed_version`; the rest go to the base compute. The writes are the caller's. |
| `_get_icon_image` | `96-106` | none | **Out of scope**: attachment search and binary read. |
| `_import_module` | `108-324` | see the rows below | **Partially ported**; the ORM import itself is out of scope. |
| `_import_module`: icon path | `228-231` | `moduleIconPath`, `moduleIconUrl` | **Ported**: manifest icon or `{module}/static/description/icon.png`, stored with a leading slash. Existence checking is the caller's. |
| `_import_module`: module values | `232-235` | `moduleImportValues` | **Ported**: normalized `latest_version`, `module_type = industries` for app-store data modules, `demo` on request. |
| `_import_module`: dependency checks | `236-250` | `unmetDependencies`, `unknownDependencies`, `unknownDependenciesMessage`, `isStudioCustom`, `STUDIO_REQUIRED_MESSAGE` | **Ported** for the decisions. Installing the dependencies recursively and walking the XML files are the caller's. Odoo cases: `tests/test_import_module.py::test_import_wrong_dependencies`, `test_import_modules_with_dependencies`. |
| `_import_module`: mode and creation | `262-272` | `moduleImportMode`, `checkNewModuleInstallable` | **Ported**: an existing module updates unless forced, otherwise init; a new module must be installable. The write/create is the caller's. |
| `_import_module`: data file loop | `277-289` | `kindOfFiles`, `dataFileLoadEntries`, `isSupportedDataFile`, `fileNoupdate` | **Ported**: data and init_xml load, demo only on request, `update_xml` never loads; unsupported extensions are skipped; CSV in init_xml is `noupdate`. `convert_file` is out of scope. Odoo cases: `test_import_zip_ignore_unexpected_data_extension`. |
| `_import_module`: cloc exclusions | `290-298` | `clocExcludeXmlId` | **Ported** for the xmlid naming under `__cloc_exclude__`. `pathlib.Path.glob` matching and `ir.model.data` creation are the caller's. |
| `_import_module`: static attachments | `300-312` | `staticFileUrl`, `staticAttachmentValues`, `attachmentXmlId`, `clocExcludeAttachmentXmlId` | **Ported** for the URL, attachment values and xmlids. Reading files, search/write/create are the caller's. |
| `_import_module`: translation attachments | `314-329` | `translationAttachmentValues`, `translationAttachmentXmlId`, `isTranslationPoFile`, `poLanguage` | **Ported** for the selection and naming; file reads and attachment writes are the caller's. |
| `_import_module`: assets | `331-374` | `processAssetCommand`, `isWildcardGlob`, `normalizeAssetPath`, `assetRecordName`, `assetXmlId`, `moduleAssetValues`, `manifestAssetValues` | **Ported**: directive/target/path from each command, the wildcard refusal, the leading slash, the record names and xmlids. `ir.asset` search/write/create is the caller's. Odoo cases: `test_import_zip_wildcard_assets`, `test_import_and_uninstall_module`, `test_import_and_update_module`. |
| `_import_module`: term loading, knowledge article, `_update_from_terp`, flush | `376-323` | none | **Out of scope**: translation import, QWeb rendering, ORM updates and flush. |
| `_import_zipfile` | `326-393` | `planArchiveImport`, `checkArchiveFileSizes`, `checkImportModuleAccess`, `moduleImportErrorMessage` | **Ported** for the plan: admin access, the 100 MiB per-entry limit, manifest discovery sorted by module, data-file collection, dependency topological order, the missing-manifest refusal and the extraction selection. Reading/extracting the ZIP and calling `_import_module` are the caller's. Odoo cases: `test_import_zip_extract_only_useful`, `test_import_zip_invalid_manifest`. |
| `module_uninstall` | `395-411` | `modulesToDeleteOnUninstall` | **Ported** for the selection: imported modules are deleted after the uninstall. The unlink is the caller's. |
| `web_search_read` | `413-425` | `domainAsksForIndustries` | **Out of scope** except the pure domain predicate: the app-store fetch and ORM read are caller/network behavior. |
| `more_info` | `427-435` | none | **Out of scope**: window action over an ORM record. |
| `web_read` | `437-445` | none | **Out of scope**: app-store data and ORM read. |
| `_get_modules_from_apps` | `447-503` | none | **Out of scope**: HTTP call, recordset merge and read. |
| `_call_apps` | `505-515` | none | **Out of scope**: network. |
| `_get_industry_categories_from_apps` | `517-530` | none | **Out of scope**: network. |
| `button_immediate_install_app` | `532-564` | none | **Out of scope**: download, wizard record and action. |
| `_get_missing_dependencies` | `566-586` | `missingDependenciesSummary` | **Ported**: the English description for unavailable dependencies (or the demo hint) and the module list. Translation is the caller's. |
| `_get_missing_dependencies_modules` | `588-615` | `resolveMissingDependencies` | **Ported**: unmet = depends minus installed minus modules in the archive; known ones are to install, the rest are not found. Reading the ZIP and parsing manifests are the caller's. Odoo case: `test_import_module.py::test_check_zip_dependencies`. |
| `search_panel_select_range` | `617-626` | `domainAsksForIndustries` | **Out of scope** except the same domain predicate; the app-store categories are network behavior. |
| `_get_imported_module_translations_for_webclient` | `628-660` | `defaultTranslationLang`, `isJavascriptTranslation`, `webclientTranslationMessages` | **Ported** for the language fallback, the JavaScript-comment filter and the message payload. Attachment search and `CodeTranslations` reading are out of scope. Odoo case: `test_import_zip` checks the payload. |
| `_extract_resource_attachment_translations` | `662-711` | `resourceAttachmentPatterns`, `translationExtractionMethod`, `translationDisplayPath` | **Gap** for the extraction: the SQL, attachment reads and babel extraction are out of scope; the LIKE patterns, extractor choice and display path are ported. |
| `_domain_asks_for_industries` | `713-725` | `domainAsksForIndustries` | **Ported**: leaf conditions on `module_type`; `=` industries or `in` a single industries value; any other operator raises. The caller flattens the domain like `iter_conditions`. |
| `_is_studio_custom` | `727-755` | `isStudioContext`, `isStudioCustom` | **Ported** for the decision: any evaluated record context with a truthy `studio` key. The `os.walk`, lxml parsing and `ast.literal_eval` are the caller's. |

### `ir.http` (`models/ir_http.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_translations_for_webclient` | `14-22` | `splitImportedModules` | **Ported** for the split: imported modules are translated separately, both lists keeping order. Collecting the translations is the caller's. |

### `ir.ui.view` (`models/ir_ui_view.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_validate_custom_views` | `12-30` | none | **Out of scope**: SQL query, recordset browse and XML validation. |

### Controllers (`controllers/main.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `ImportModule.login_upload` | `14-31` | none | **Out of scope**: HTTP route, session authentication, CSRF and response. The admin-only import decision it reaches is `checkImportModuleAccess` in the model path. |

### Tests (`tests/`)

| Odoo 20 test | Rewrite evidence |
| --- | --- |
| `test_import_module.py::test_import_zip` (module data, asset xmlids, webclient translations) | `tests/assets.test.ts`, `tests/translations.test.ts` |
| `test_import_module.py::test_import_zip_extract_only_useful` | `tests/archive.test.ts` |
| `test_import_module.py::test_import_zip_wildcard_assets` | `tests/assets.test.ts` |
| `test_import_module.py::test_import_zip_ignore_unexpected_data_extension` | `tests/manifest.test.ts`, `tests/archive.test.ts` |
| `test_import_module.py::test_import_and_update_module` (version and asset naming) | `tests/assets.test.ts`, `tests/version.test.ts` |
| `test_import_module.py::test_import_wrong_dependencies` | `tests/dependencies.test.ts` |
| `test_import_module.py::test_import_modules_with_dependencies` | `tests/archive.test.ts`, `tests/dependencies.test.ts` |
| `test_import_module.py::test_check_zip_dependencies` | `tests/dependencies.test.ts` |
| `test_cloc.py` attachment/imported-module xmlids | `tests/attachments.test.ts` |

The remaining Odoo tests (data loading, assets HTTP, icons, temporary
directories, uninstall cleanup, cloc counting) exercise the ORM, HTTP or
filesystem layers and have no pure counterpart.

## Intentional differences

- Recordsets and Python sets become plain arrays. Where Odoo's order is a set
  or recordset order, the port is deterministic: `notFound` keeps first-seen
  order, `toInstall` follows the known-module order and missing-manifest
  names are sorted.
- `planArchiveImport` returns `missingManifestModules` instead of raising;
  the caller raises `missingManifestMessage(modules)` exactly where Odoo does.
- `checkArchiveFileSizes` raises on the first oversized entry in archive
  order, like Odoo, with the same message.
- Error messages are English literals; Odoo translates them with `_`.
  Version errors use `JSON.stringify(version)` (double quotes) where Odoo
  uses the Python `repr` (single quotes).
- The webclient translation payload uses an array where Odoo returns a tuple.
- `isStudioCustom` and `resolveMissingDependencies` take already-parsed
  contexts/manifests and name lists instead of walking files or querying a
  recordset.
- Test expectations that Odoo only asserts through the database (attachment
  contents, installed modules) are asserted here on the returned descriptors.

## Unknown

- The exact order Odoo observes for sets and recordsets (`not_found`,
  `wrong_modules`) is implementation-defined; the port chooses a
  deterministic order instead of claiming parity.
- Behavior of `convert_file`, the translation importer,
  `CodeTranslations`, babel extraction and `ir.asset` aggregation is not
  reproduced; only the decisions that feed them are ported.
- The app-store HTTP endpoints and their payloads are not ported.
- `pathlib.Path.glob` semantics for `cloc_exclude` and the cloc accounting in
  `odoo.tools.cloc` are caller/base behavior; only the xmlid decisions are
  ported.
- The manifest literal parser and `_load_manifest` validation (defaults,
  installable flag) are caller-supplied; `adaptVersion` and the
  `Manifest.version` fallback are ported.
