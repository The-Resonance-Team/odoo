// Public entry point: pure ports of Odoo 20 api_doc behavior. Implementation
// lives in lib/ and is private (packages/README.md). The HTTP controller,
// ORM models, views, assets and OWL components are not ported;
// docs/diff/api_doc.md maps every method to ported, gap or out of scope.

export type { ParsedDocstring, RstField } from './lib/rst';
export { firstChildText, parseDocstring, renderRstDocument, renderRstFragment } from './lib/rst';

export type {
  MethodParameterInput,
  MethodSignatureInput,
  ParameterKind,
  RstFieldKind,
  RstRenderer,
  Signature,
  SignatureParam,
  SignatureReturn,
} from './lib/signature';
export {
  DEFAULT_RST_RENDERER,
  NO_DEFAULT,
  RST_INFO_FIELDS,
  cleandoc,
  enhanceSignatureUsingDocstring,
  parseSignature,
  stringifyAnnotation,
} from './lib/signature';

export type {
  ParameterDictionary,
  ReturnDictionary,
  SignatureDictionary,
  StringifyOptions,
} from './lib/signature-dict';
export {
  paramAsDict,
  pythonRepr,
  returnAsDict,
  signatureAsDict,
  signatureStringify,
} from './lib/signature-dict';

export type {
  ClassInfo,
  FieldSortKey,
  MethodSortKey,
  PublicMethodDescriptor,
} from './lib/api-index';
export {
  DOC_API_MAGIC_COLUMNS,
  MAGIC_COLUMNS,
  compareFieldSortKeys,
  compareMethodSortKeys,
  docMethodDictionary,
  fieldSortKey,
  findIntroducingClass,
  isDocumentableField,
  isDocumentableModel,
  isPublicMethod,
  methodSortKey,
} from './lib/api-index';

export {
  docIndexAttachmentName,
  docIndexCacheControl,
  docIndexCacheKey,
  isNoCache,
  isNotModifiedByEtag,
  isStaleDocIndexAttachment,
  matchesDocIndexAttachmentName,
  parseCacheControl,
} from './lib/cache';

export type {
  CrudMethodExample,
  CrudMethodsExamples,
  DocMethodParameter,
  DocModelField,
  DocModelLike,
} from './lib/model-utils';
export {
  DATE_NOW,
  FIELDS_DEFAULT,
  getCreateDict,
  getCrudMethodsExamples,
  getFieldDefaultValue,
  getParameterDefaultValue,
} from './lib/model-utils';

export type {
  DocIndexModelEntry,
  DocSearchFilters,
  DocSearchResult,
  LocaleCompare,
} from './lib/model-search';
export { createLocaleCompare, search, simplifyString, stringMatch } from './lib/model-search';

export type { Language, RequestCodeInput } from './lib/code-gen';
export { LANGUAGES, createRequestCode, noQuotesStringify } from './lib/code-gen';

export type { AddonGroup } from './lib/model-store';
export { groupModelsByAddon, sortDocIndexModels, tryParseJSON } from './lib/model-store';

export type { SortOrder, TableCell, TableCellObject } from './lib/doc-table';
export {
  TABLE_TYPES,
  compareTableRows,
  tableRowClass,
  tableRowValue,
  tableSortIcon,
} from './lib/doc-table';

export type { DocFieldData, FieldTypeData, RequestableMethod } from './lib/doc-model';
export {
  CRUD_METHOD_ORDER,
  TYPE_COLORS,
  buildMethodRequest,
  collectDocModules,
  compareDocMethods,
  displayParameterDefault,
  getTypeColor,
  getTypeData,
  sortDocMethods,
} from './lib/doc-model';

export type { VirtualWindow, VirtualWindowInput } from './lib/doc-search';
export { computeVirtualWindow } from './lib/doc-search';

export type { DocPanelState, DocUILayout, DocUrlModel, DocUrlTarget } from './lib/doc-client';
export {
  closePanels,
  docUILayout,
  hasOverlayOpen,
  isMedium,
  isSmall,
  selectUrlTarget,
  shouldClosePanelsOnEscape,
} from './lib/doc-client';
