// Public entry point: pure ports of Odoo 20 barcode nomenclature behavior.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// records, rule ordering, controllers, views, assets and DML are not ported;
// docs/diff/barcodes.md maps every method to ported, out of scope or unknown.

export type { BarcodeErrorCode } from './lib/errors';
export { BarcodeError } from './lib/errors';

export type { BarcodeEncoding } from './lib/gs1';
export { checkBarcodeEncoding, getBarcodeCheckDigit } from './lib/gs1';

export type {
  BarcodePatternMatch,
  BarcodeRuleLike,
  NomenclatureLike,
  ParsedBarcode,
  ParsedBarcodeResult,
  UpcEanConversion,
} from './lib/nomenclature';
export {
  DEFAULT_UPC_EAN_CONVERSION,
  UPC_EAN_CONVERSIONS,
  checkNomenclatureNotDefault,
  convertUriGtinDataIntoTrackingNumber,
  convertUriSsccDataIntoPackage,
  matchPattern,
  parseBarcode,
  parseNomenclatureBarcode,
  parseUri,
  sanitizeEan,
  sanitizeUpc,
} from './lib/nomenclature';

export { BARCODE_RULE_DEFAULTS, checkPattern } from './lib/rule';

export type { BarcodeSessionInfo } from './lib/defaults';
export {
  DEFAULT_MAX_TIME_BETWEEN_KEYS_IN_MS,
  DEFAULT_NOMENCLATURE_XML_ID,
  barcodeSessionInfo,
} from './lib/defaults';
