# Base import

## Scope

Odoo 20 `base_import` is the server side of the file import: reading
CSV/ODS/XLS/XLSX files, suggesting a column-to-field mapping, converting the
file matrix into the shape `Model.load` consumes, parsing dates and numbers,
merging multi-mapped columns and applying fallback values for booleans and
selections. The value converters it feeds live in `ir.fields.converter`
(`odoo/addons/base/models/ir_fields.py`), and the load pipeline in
`odoo/orm/models.py`.

The rewrite adds `packages/addon-base-import`: one root entry point,
`packages/addon-base-import/index.ts`, with `lib/` private. Tests import only
that root file. `.dependency-cruiser.cjs` declares `addon-base-import` in
tier 1; it imports no other package.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. Line numbers are that checkout's.

"Ported" means the pure body is in `addon-base-import` and unit-tested; it
does not mean the ORM wiring, views, controllers or DML around it are ported.
File reading/decoding, the spreadsheet libraries, HTTP downloads, image
processing and ORM writes are out of scope.

## Method mapping

### `base_import.import` (`addons/base_import/models/base_import.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `ImportValidationError` | `61-81` | `ImportValidationError`, `toDict` | **Ported**: type, message, record=false, not_matching_error=true, field path and field type. |
| `Base.get_import_templates` | `87-95` | none | **Out of scope**: an extension hook that returns an empty list. |
| `base_import.mapping` | `97-115` | none | **Out of scope**: storage; saved mappings are a caller-supplied dict. |
| `res.users._can_import_remote_urls` | `120-128` | none | **Out of scope**: security hook for the binary URL import, which is itself out of scope. |
| `get_fields_tree` | `192-354` | none | **Out of scope**: ORM metadata, access rights, properties definitions and database searches; the tree is a caller input. |
| `_filter_fields_by_types` | `356-374` | `filterFieldsByTypes` | **Ported**: leaves only when the type matches, relational fields always kept with filtered subfields, input not mutated. |
| `_read_file` | `376-419` | none | **Out of scope**: mimetype dispatch and file IO. |
| `_read_xls`, `_read_xls_book` | `421-472` | none | **Out of scope**: the xlrd reader. |
| `_read_xlsx` | `474-530` | none | **Out of scope**: the openpyxl reader. |
| `_text_to_html` | `532-571` | none | **Out of scope**: rich text of xlsx cells (html_sanitize, fonts, colors). |
| `_get_html_column_indexes` | `573-591` | none | **Out of scope**: reads the model field metadata; the html column set is a caller input. |
| `_read_ods` | `593-607` | none | **Out of scope**: the ODS XML reader. |
| `_read_csv` | `609-675` | `readCsv`, `parseCsvRows`, `guessCsvSeparator`, `validateQuoting`, `filterCsvRows` | **Ported** from line 640: separator guessing over the candidate list, the single-character quoting check and the non-empty row filter. **Gap**: decoding, the chardet encoding guess and BOM handling (file IO). |
| `_extract_header_types` | `677-767` | `extractHeaderTypes` | **Ported**: id/relational, integer/float/monetary/boolean, boolean, float with separator inference (mutating the options), then date/datetime, then text types. The currency search is injected. |
| `_try_match_date_time` | `769-799` | `tryMatchDateTime` | **Ported**: the date patterns then the date x time combinations, storing the matched format. |
| `_extract_headers_types` | `801-831` | `extractHeadersTypes` | **Ported**: per-column extraction with a cache on the header name. |
| `_get_mapping_suggestion` | `833-982` | `getMappingSuggestion` | **Ported**: saved mapping first (distance -1), exact technical name/label/English label, fuzzy match restricted to the header types under 0.2, then the '/'-joined hierarchy with stripped segments. |
| `_get_distance` | `984-991` | `stringDistance` (and `sequenceRatio`) | **Ported**: 1 - difflib ratio. |
| `_get_mapping_suggestions` | `993-1044` | `getMappingSuggestions` | **Ported**: one suggestion per header then deduplication. The `base_import.mapping` read is a caller-supplied dict. |
| `_deduplicate_mapping_suggestions` | `1046-1079` | `deduplicateMappingSuggestions` | **Ported**: smallest distance per field wins, first column on ties, hierarchy mappings kept. Mutates the array (losing entries become null). |
| `parse_preview` | `1081-1223` | `planPreview`, `splitHeader` | **Ported** for the pure decisions: header/language split, translation re-pairing, matches, advanced mode, column examples (50 chars, date formatting, five values max), batch flag, row count and the error result. **Gap**: reading the file and the `debug` group flag. |
| `_convert_import_data` | `1224-1304` | `convertImportData` | **Ported**: import fields without holes, translated columns merged into one dict per language, empty rows dropped, skip applied afterwards, width and no-field errors. File reading and html columns are the caller's. |
| `_remove_currency_symbol` | `1307-1334` | `removeCurrencySymbol` | **Ported**: parenthesis negatives, at most two groups, known symbol on either side. The `res.currency` search is an injected predicate. |
| `_parse_float_from_data` | `1336-1356` | `parseFloatFromData` | **Ported**: separator inference, scientific notation expansion, currency stripping, the per-column error. |
| `_infer_separators` | `1358-1385` | `inferSeparators` | **Ported**: two distinct non-numbers with a unique last one, otherwise the options or ' ' and '.'. |
| `_parse_import_data` | `1387-1392` | `parseImportData` | **Ported**. |
| `_parse_import_data_recursive` | `1394-1440` | `parseImportData` | **Ported** for the date/datetime and float/monetary columns and the relation recursion. **Out of scope**: the binary attachment branch (URL download, image validation, base64 check). |
| `_parse_date_from_data` | `1442-1472` | `parseDateFromData` | **Ported**: datetime format first for datetime fields, then date format, date objects skipped, both error messages with the line number. |
| `_import_file_by_url` | `1474-1518` | none | **Out of scope**: HTTP session, size limit and image processing. |
| `_stringify_date_like_objects` | `1520-1529` | `stringifyDateLikeObjects` | **Ported**: datetime then date formatting with the options or server defaults, optional trim. |
| `execute_import` | `1531-1638` | none | **Out of scope**: savepoints, ORM `load`, dry run, mapping save and name padding. |
| `_extract_binary_filenames` | `1640-1662` | none | **Out of scope**: binary attachments and the URL config. |
| `_handle_multi_mapping` | `1664-1756` | `handleMultiMapping` | **Ported**: concat separators per type, translated dict merge and unwrap, relation path retargeting, properties stringification. Model metadata is injected. |
| `_handle_fallback_values` | `1758-1825` | `handleFallbackValues` | **Ported**: selection labels lowercased into the options, boolean and selection replacement, 'skip' clears. Selection labels are injected. |
| `DATE_FORMATS`, `DATE_PATTERNS`, `TIME_PATTERNS` | `1827-1855` | `DATE_FORMATS`, `DATE_PATTERNS`, `TIME_PATTERNS` | **Ported**: 8 date formats, 40 date patterns, 6 time patterns. Odoo iterates a Python set; the rewrite keeps the construction order. |
| `check_patterns` | `1857-1869` | `checkPatterns` | **Ported**: first pattern matching every non-empty value, date objects skipped. |
| `to_re`, `_replacer`, `_P_TO_RE` | `1871-1895` | `toRe` | **Ported**: metacharacter escaping, whitespace to \\s+, directive replacement, anchored case-insensitive regex. |
| `read_file_failed` | `1898-1904` | none | **Out of scope**: logging and `UserError`. |

### `ir.fields.converter` (`odoo/addons/base/models/ir_fields.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `REFERENCING_FIELDS`, `only_ref_fields`, `exclude_ref_fields` | `15-20` | `REFERENCING_FIELDS`, `onlyRefFields`, `excludeRefFields` | **Ported**. Odoo's `None` display-name key is the empty string. |
| `BOOLEAN_TRANSLATIONS` | `22-27` | none | **Out of scope**: the translation data; `strToBoolean` accepts the translations. |
| `FakeField` | `30-32` | none | **Out of scope**: internal named tuple. |
| `ImportWarning` | `35-37` | `ImportWarning` | **Ported**. |
| `ConversionNotFound` | `39-40` | none | **Out of scope**: declared but unused in the addon. |
| `_format_import_error` | `48-58` | `formatImportError`, `sanitizeErrorParams`, `formatPercent` | **Ported**: sanitizes '%' in the parameters before formatting, keeps the extra info as the second argument. |
| `_get_import_field_path` | `60-95` | `getImportFieldPath` | **Ported**: parent hierarchy prefix and nested list keys. |
| `for_model` | `97-159` | none (the converters are exposed individually) | **Gap**: the record dispatch, field logging and import-file error enrichment are not assembled; each converter is ported. |
| `to_field` | `161-207` | none | **Gap**: the converter dispatch by field type; callers select the converter. |
| `_str_to_json` | `209-214` | `strToJson` | **Ported**. |
| `_str_to_properties_definition` | `216-225` | none | **Out of scope**: properties definitions need `field.convert_to_cache`. |
| `_str_to_properties` | `227-320` | none | **Out of scope**: property definitions, tags and ORM field metadata. |
| `_str_to_boolean` | `322-351` | `strToBoolean` | **Ported**: true/false sets with translations, skipped record returns null, unknown value stays true with an error. |
| `_str_to_integer` | `353-362` | `strToInteger` | **Ported**: Python int for signs, spaces and underscores. |
| `_str_to_float`, `_str_to_monetary` | `364-375` | `strToFloat` | **Ported**: one converter for both, including infinities. |
| `_str_id` and its aliases | `377-381` | none | **Out of scope**: the identity converter for char/text/html/binary/reference. |
| `_str_to_date` | `383-394` | `strToDate` | **Ported**: Date.from_string then the server format, with the format hint error. |
| `_input_tz` | `396-398` | the `timeZone` option | **Ported** as an option. |
| `_str_to_datetime` | `400-415` | `strToDatetime` | **Ported**: naive parse, apply the input time zone (fold=1), return UTC. |
| `_get_boolean_translations` | `417-432` | none | **Out of scope**: installed languages and translation files; injected. |
| `_get_selection_translations` | `434-458` | none | **Out of scope**: the selection translation SQL; injected. |
| `_str_to_selection` | `460-489` | `strToSelection` | **Ported**: value or label (translated, or described for a callable selection) case-insensitively, skip/empty options, error with possible values. |
| `db_id_for` | `491-607` | `dbIdFor` | **Ported** for the decision and error logic: database id, external id (module prefix), name search with the multiple-match warning, optional name_create with its error, set-empty/skip options, action info and message. The searches, creates and flush are injected. |
| `_xmlid_to_record_id` | `609-632` | none | **Out of scope**: SQL on `ir_model_data`; injected as `xmlidToRecordId`. |
| `_referencing_subfield` | `634-656` | `referencingSubfield` | **Ported**: non-reference subfield refusal, ambiguity on several references, empty record unpack error. Odoo's unformatted `%(field)s` in the ambiguous message is kept. |
| `_str_to_many2one` | `658-666` | `strToMany2One` | **Ported**: one record unpacked, reference resolved through the injected resolver. |
| `_str_to_many2one_reference` | `668-670` | `strToMany2OneReference` | **Ported**: integer conversion. |
| `_str_to_many2many` | `672-692` | `strToMany2Many` | **Ported**: comma split, per-reference resolution, warnings, empty/skip handling, set or link commands. |
| `_str_to_one2many` | `694-753` | none | **Out of scope**: recursive field conversion and ORM write commands. |

### Load helpers (`odoo/orm/models.py`, `odoo/orm/fields_temporal.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `fix_import_export_id_paths` | `models.py:138-151` | `fixImportExportIdPaths` | **Ported**: `.id` and `:id` subfields fixed then split on '/'. |
| `load` | `models.py:943-1119` | none | **Out of scope**: savepoints, batching, ORM writes and the message list. |
| `_extract_records` | `models.py:1121-1242` | none | **Gap**: record extraction (o2m row spans, reference sub-records, property columns) is not ported. |
| `_convert_records` | `models.py:1244-1300` | none (individual converters are ported) | **Gap**: the dispatch and error logging wrapper; the converters it calls are ported. |
| `Date.to_date`, `from_string` | `fields_temporal.py:158-183` | `dateFromString` | **Ported**: 10-character cut then %Y-%m-%d. |
| `Date.to_string` | `fields_temporal.py:185-194` | `strftime` | **Ported**. |
| `Datetime.to_datetime`, `from_string` | `fields_temporal.py:247-268` | `datetimeFromString` | **Ported**: partial values with the truncated format, date to midnight. |
| `Datetime.to_string` | `fields_temporal.py:270-280` | `strftime` | **Ported**. |

## Intentional differences

- Client options keep Odoo's snake_case keys (`has_headers`, `date_format`,
  `fallback_values`, ...) because they are the client payload; the package's
  own structures (fields tree, mapping suggestions, model field info) use
  camelCase members.
- Odoo dicts keyed by `(column index, header)` become arrays indexed by
  column; the header is kept separately where it matters.
- Odoo's `None` display-name subfield key is the empty string, since no Odoo
  field is named `''`.
- `ValueError` becomes `ImportConversionError` and `Warning` becomes
  `ImportWarning`. Messages keep Odoo's `%(field)s` placeholder so the caller
  can inject the field label, as `_convert_records._log` does.
- `DATE_FORMATS` order: Odoo iterates a Python set whose order is hash based;
  the rewrite keeps the construction order, so an ambiguous date can get a
  different proposed format.
- `str.casefold` is approximated by lowercasing plus the `ß` to `ss`
  expansion; other multi-character foldings are not covered.
- `str.isdigit` is approximated by the Unicode decimal-digit category
  (`\p{Nd}`); Python also accepts other numeric characters such as
  superscripts.
- `strptime` supports `%Y %y %m %d %H %I %M %S %f %p %j %b %B %a %A %%` with
  English locale names; `%z`, `%Z`, `%U`, `%W`, `%c`, `%x` and `%X` are
  not supported.
- Time-zone conversion uses `Intl`; ambiguous DST times pick the later
  instant (fold=1) and non-existent times use the post-transition offset.
- `json.loads` accepts `NaN` and `Infinity`; `JSON.parse` does not.
- Python integers are arbitrary precision; the rewrite returns JavaScript
  numbers.

## Unknown

- The exact Python set order of `DATE_FORMATS`, and therefore which format is
  proposed for an ambiguous date.
- The spreadsheet readers (xls, xlsx, ods) and their cell date/rich-text
  handling.
- Encoding detection (chardet) and BOM normalization for CSV files.
- Binary attachment URL import and image validation.
- The ORM load pipeline: external id resolution writes, one2many command
  application, savepoint and dry-run behavior.
