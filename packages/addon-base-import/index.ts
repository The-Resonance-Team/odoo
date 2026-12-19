// Public entry point: pure ports of Odoo 20 base_import behavior.
// Implementation lives in lib/ and is private (packages/README.md).

export type { ErrorParams, ImportValidationErrorDict } from './lib/import-error';
export {
  formatImportError,
  formatPercent,
  ImportConversionError,
  ImportValidationError,
  ImportWarning,
  sanitizeErrorParams,
} from './lib/import-error';

export { sequenceRatio, stringDistance } from './lib/distance';

export type { DateParts, DateTimeParts } from './lib/date-parts';
export { DATE_FORMAT, DATETIME_FORMAT, isDateParts, isDateTimeParts } from './lib/date-parts';
export { dateFromString, datetimeFromString, strftime } from './lib/date-format';
export { StrptimeError, strptime } from './lib/strptime';

export type { CheckPatternValue } from './lib/date-patterns';
export {
  checkPatterns,
  DATE_FORMATS,
  DATE_PATTERNS,
  TIME_PATTERNS,
  toRe,
} from './lib/date-patterns';

export { removeCurrencySymbol } from './lib/currency-symbol';

export type { HeaderTypesDeps, ImportCell, ImportOptions } from './lib/header-types';
export { extractHeadersTypes, extractHeaderTypes, tryMatchDateTime } from './lib/header-types';

export type { FieldStringLookup, ImportField, MappingSuggestion } from './lib/mapping';
export {
  deduplicateMappingSuggestions,
  filterFieldsByTypes,
  FUZZY_MATCH_DISTANCE,
  getMappingSuggestion,
  getMappingSuggestions,
} from './lib/mapping';

export { fixImportExportIdPaths } from './lib/field-paths';

export type {
  PreviewDeps,
  PreviewError,
  PreviewInput,
  PreviewPlan,
  PreviewResult,
} from './lib/preview';
export { LANGUAGE_SEPARATOR, planPreview, splitHeader } from './lib/preview';

export type {
  ConvertedCell,
  ConvertedImportData,
  ConvertedRow,
  ConvertImportDataOptions,
  ImportValue,
  TranslatedValue,
} from './lib/convert-data';
export { convertImportData } from './lib/convert-data';

export type { DataMatrix, ParseValuesDeps } from './lib/parse-values';
export {
  dateToString,
  datetimeToString,
  inferSeparators,
  parseDateFromData,
  parseFloatFromData,
  stringifyDateLikeObjects,
} from './lib/parse-values';

export type {
  ModelFieldInfo,
  ModelFieldsLookup,
  MultiMappingOptions,
  MultiMappingResult,
} from './lib/multi-mapping';
export { CONCAT_SEPARATOR_IMPORT, handleMultiMapping } from './lib/multi-mapping';

export type { FallbackValueOption, FallbackValues, SelectionEntry } from './lib/fallback-values';
export { handleFallbackValues } from './lib/fallback-values';

export type { ParseModelFieldInfo, ParseModelFieldsLookup } from './lib/parse-import-data';
export { parseImportData } from './lib/parse-import-data';

export type {
  ConversionIssue,
  ConversionResult,
  FieldValueOptions,
  SelectionItem,
} from './lib/fields-values';
export {
  pythonInt,
  strToBoolean,
  strToDate,
  strToDatetime,
  strToFloat,
  strToInteger,
  strToJson,
  strToSelection,
} from './lib/fields-values';

export type { DbIdForDeps, StrToMany2ManyOptions, X2ManyCommand } from './lib/fields-references';
export {
  dbIdFor,
  DISPLAY_NAME_SUBFIELD,
  excludeRefFields,
  getImportFieldPath,
  onlyRefFields,
  REFERENCING_FIELDS,
  referencingSubfield,
  strToMany2Many,
  strToMany2One,
  strToMany2OneReference,
} from './lib/fields-references';

export type { CsvReadOptions, CsvReadResult } from './lib/csv';
export {
  CSV_SEPARATOR_CANDIDATES,
  filterCsvRows,
  guessCsvSeparator,
  parseCsvRows,
  readCsv,
  validateQuoting,
} from './lib/csv';
