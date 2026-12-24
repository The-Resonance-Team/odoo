// Public entry point: pure ports of Odoo 20 barcodes_gs1_nomenclature.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// records, rule ordering, controllers, views, assets and DML are not ported;
// docs/diff/barcodes_gs1_nomenclature.md maps every method to ported, out of
// scope or unknown.

export type { BarcodeGs1ErrorCode } from './lib/errors';
export { BarcodeGs1Error } from './lib/errors';

export {
  BARCODE_NOMENCLATURE_FIELDS,
  BARCODE_RULE_FIELDS,
  DEFAULT_GS1_SEPARATOR_FNC1,
  FNC1_CHAR,
  GS1_CONTENT_TYPES,
  GS1_ENCODING,
  GS1_RULE_DEFAULTS,
  GS1_RULE_TYPES,
} from './lib/constants';
export type { Gs1ContentType } from './lib/constants';

export type {
  Gs1BarcodeRuleLike,
  Gs1NomenclatureLike,
  Gs1ParsedResult,
} from './lib/gs1Nomenclature';
export {
  cleanBarcode,
  convertGs1Separators,
  gs1DateToDate,
  gs1DecomposeExtended,
  parseGs1NomenclatureBarcode,
  parseGs1RulePattern,
} from './lib/gs1Nomenclature';

export { FIELD_TEMPLATE, PARTITION, SCHEME_TEMPLATE } from './lib/epcModel';

export { decode, getGs1Checksum, isValidEpcFormat } from './lib/epc';

export {
  checkFnc1Separator,
  checkGs1Pattern,
  checkGs1RulePattern,
  checkGs1Separator,
  checkRulePattern,
  checkSeparator,
  defaultEncoding,
  getDefaultEncoding,
} from './lib/validation';
