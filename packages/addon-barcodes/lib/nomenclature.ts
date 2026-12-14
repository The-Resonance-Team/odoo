// Pure ports of the barcode nomenclature decisions.
// Sources: odoo-old/addons/barcodes/models/barcode_nomenclature.py
//   UPC_EAN_CONVERSIONS                          :8-13
//   sanitize_ean                                 :26-33
//   sanitize_upc                                 :35-41
//   match_pattern                                :43-84
//   parse_barcode                                :86-89
//   parse_nomenclature_barcode                   :91-142
//   parse_uri                                    :144-167
//   _convert_uri_gtin_data_into_tracking_number   :169-191
//   _convert_uri_sscc_data_into_package           :193-206
//   _unlink_except_default                       :208-215
// The ORM recordsets, the rule_ids ordering (barcode.rule `_order`) and the
// writes stay in the caller; this module takes plain rule data.

import { BarcodeError } from './errors';
import { type BarcodeEncoding, checkBarcodeEncoding, getBarcodeCheckDigit } from './gs1';

export type UpcEanConversion = 'none' | 'ean2upc' | 'upc2ean' | 'always';

/** `UPC_EAN_CONVERSIONS` (:8-13): value and untranslated label. */
export const UPC_EAN_CONVERSIONS = [
  ['none', 'Never'],
  ['ean2upc', 'EAN-13 to UPC-A'],
  ['upc2ean', 'UPC-A to EAN-13'],
  ['always', 'Always'],
] as const;

/** The `upc_ean_conv` field default (:22-24). */
export const DEFAULT_UPC_EAN_CONVERSION: UpcEanConversion = 'always';

/** The `barcode.rule` fields the parse needs. */
export interface BarcodeRuleLike {
  readonly encoding: BarcodeEncoding;
  readonly pattern: string;
  readonly type: string;
  readonly alias?: string | null;
}

/** The `barcode.nomenclature` fields the parse needs. */
export interface NomenclatureLike {
  /** `rule_ids`, already ordered by sequence then id (barcode.rule `_order`). */
  readonly rules: readonly BarcodeRuleLike[];
  readonly upcEanConversion: UpcEanConversion;
}

/** Odoo's parsed dict; `base_code` is camel-cased here. */
export interface ParsedBarcode {
  encoding: BarcodeEncoding | '';
  type: string;
  code: string;
  baseCode: string;
  value: number | string;
}

/** Odoo's `match_pattern` dict; `base_code` is camel-cased here. */
export interface BarcodePatternMatch {
  value: number;
  baseCode: string;
  match: boolean;
}

/** `sanitize_ean` (:26-33): zero-pad to 13 digits and recompute the check digit. */
export function sanitizeEan(ean: string): string {
  const padded = ean.slice(0, 13).padStart(13, '0');
  return padded.slice(0, -1) + String(getBarcodeCheckDigit(padded));
}

/** `sanitize_upc` (:35-41): sanitize as EAN with a leading zero, then drop it. */
export function sanitizeUpc(upc: string): string {
  return sanitizeEan('0' + upc).slice(1);
}

/**
 * `match_pattern` (:43-84): escape the barcode for a regex, pull the
 * `{N...D...}` numeric content out of the pattern, encode it as value, replace
 * it with zeros in the base code and pattern, then regex-match the base code.
 */
export function matchPattern(barcode: string, pattern: string): BarcodePatternMatch {
  const match: BarcodePatternMatch = { value: 0, baseCode: barcode, match: false };

  const escaped = barcode
    .split('\\')
    .join('\\\\')
    .split('{')
    .join('\\{')
    .split('}')
    .join('\\}')
    .split('.')
    .join('\\.');
  let regexPattern = pattern;
  const numericalContent = /[{][N]*[D]*[}]/.exec(regexPattern);
  if (numericalContent) {
    const numStart = numericalContent.index;
    const numEnd = numStart + numericalContent[0].length;
    const valueString = escaped.slice(numStart, numEnd - 2);

    // The numerical content is `{N*D*}`, so both groups always match.
    const wholePartMatch = /[{][N]*[D}]/.exec(numericalContent[0])!;
    const decimalPartMatch = /[{N][D]*[}]/.exec(numericalContent[0])!;
    const wholeEnd = wholePartMatch.index + wholePartMatch[0].length;
    const decimalStart = decimalPartMatch.index;
    const decimalEnd = decimalStart + decimalPartMatch[0].length;
    let wholePart = valueString.slice(0, wholeEnd - 2);
    const decimalPart = '0.' + valueString.slice(decimalStart, decimalEnd - 1);
    if (wholePart === '') {
      wholePart = '0';
    }
    if (/^\d+$/.test(wholePart)) {
      match.value = Number.parseInt(wholePart, 10) + Number.parseFloat(decimalPart);
      match.baseCode = (
        escaped.slice(0, numStart) +
        '0'.repeat(numEnd - numStart - 2) +
        escaped.slice(numEnd - 2)
      )
        .split('\\\\')
        .join('\\')
        .split('\\{')
        .join('{')
        .split('\\}')
        .join('}')
        .split('\\.')
        .join('.');
      regexPattern =
        regexPattern.slice(0, numStart) +
        '0'.repeat(numEnd - numStart - 2) +
        regexPattern.slice(numEnd);
    }
  }
  // Python re.match anchors at the start only.
  match.match = new RegExp('^(?:' + regexPattern + ')').test(
    match.baseCode.slice(0, regexPattern.length),
  );
  return match;
}

/**
 * `parse_nomenclature_barcode` (:91-142): the first matching rule wins.
 * An alias rule rewrites the barcode and keeps looking; a product rule
 * returns the parsed result.
 */
export function parseNomenclatureBarcode(
  barcode: string,
  nomenclature: NomenclatureLike,
): ParsedBarcode {
  let code = barcode;
  const parsed: ParsedBarcode = {
    encoding: '',
    type: 'error',
    code,
    baseCode: code,
    value: 0,
  };

  for (const rule of nomenclature.rules) {
    let curBarcode = code;
    if (
      rule.encoding === 'ean13' &&
      checkBarcodeEncoding(code, 'upca') &&
      (nomenclature.upcEanConversion === 'upc2ean' || nomenclature.upcEanConversion === 'always')
    ) {
      curBarcode = '0' + curBarcode;
    } else if (
      rule.encoding === 'upca' &&
      checkBarcodeEncoding(code, 'ean13') &&
      code[0] === '0' &&
      (nomenclature.upcEanConversion === 'ean2upc' || nomenclature.upcEanConversion === 'always')
    ) {
      curBarcode = curBarcode.slice(1);
    }

    if (!checkBarcodeEncoding(code, rule.encoding)) {
      continue;
    }

    const match = matchPattern(curBarcode, rule.pattern);
    if (match.match) {
      if (rule.type === 'alias') {
        code = rule.alias ?? '';
        parsed.code = code;
      } else {
        parsed.encoding = rule.encoding;
        parsed.type = rule.type;
        parsed.value = match.value;
        parsed.code = curBarcode;
        parsed.baseCode =
          rule.encoding === 'ean13'
            ? sanitizeEan(match.baseCode)
            : rule.encoding === 'upca'
              ? sanitizeUpc(match.baseCode)
              : match.baseCode;
        return parsed;
      }
    }
  }
  return parsed;
}

/** Every shape `parse_barcode` can return: a parsed dict, URI data, or an unchanged string. */
export type ParsedBarcodeResult = ParsedBarcode | ParsedBarcode[] | string;

/** `parse_barcode` (:86-89): `urn:` URIs go to parse_uri, the rest to the rules. */
export function parseBarcode(barcode: string, nomenclature: NomenclatureLike): ParsedBarcodeResult {
  if (/^urn:/.test(barcode)) {
    return parseUri(barcode);
  }
  return parseNomenclatureBarcode(barcode, nomenclature);
}

/**
 * `parse_uri` (:144-167): convert a GS1 URI (lgtin, sgtin, sgtin-96,
 * sgtin-198, sscc, sscc-96) into barcode data; anything else is unchanged.
 */
export function parseUri(barcode: string): string | ParsedBarcode[] {
  if (!/^urn:/.test(barcode)) {
    return barcode;
  }
  const parts = barcode.split(':');
  const identifier = (parts[parts.length - 2] ?? '').trim();
  const dataPart = (parts[parts.length - 1] ?? '').trim();
  const data = dataPart.split('.');
  switch (identifier) {
    case 'lgtin':
    case 'sgtin':
      return convertUriGtinDataIntoTrackingNumber(barcode, data);
    case 'sgtin-96':
    case 'sgtin-198':
      // Same as SGTIN but the filter is removed.
      return convertUriGtinDataIntoTrackingNumber(barcode, data.slice(1));
    case 'sscc':
      return convertUriSsccDataIntoPackage(barcode, data);
    case 'sscc-96':
      // Same as SSCC but the filter is removed.
      return convertUriSsccDataIntoPackage(barcode, data.slice(1));
    default:
      return barcode;
  }
}

/**
 * `_convert_uri_gtin_data_into_tracking_number` (:169-191): rebuild the GTIN
 * from indicator, company prefix and item reference, append its check digit,
 * and return the product plus the tracking number as the lot.
 */
export function convertUriGtinDataIntoTrackingNumber(
  baseCode: string,
  data: readonly string[],
): ParsedBarcode[] {
  const [gs1CompanyPrefix, itemRefAndIndicator, trackingNumber] = data;
  const indicator = itemRefAndIndicator[0];
  const itemRef = itemRefAndIndicator.slice(1);
  const productBarcode =
    indicator +
    gs1CompanyPrefix +
    itemRef +
    String(getBarcodeCheckDigit(indicator + gs1CompanyPrefix + itemRef + '0'));
  return [
    { baseCode, code: productBarcode, encoding: '', type: 'product', value: productBarcode },
    { baseCode, code: trackingNumber, encoding: '', type: 'lot', value: trackingNumber },
  ];
}

/**
 * `_convert_uri_sscc_data_into_package` (:193-206): rebuild the SSCC from
 * extension, company prefix and serial reference, append its check digit, and
 * return the package barcode.
 */
export function convertUriSsccDataIntoPackage(
  baseCode: string,
  data: readonly string[],
): ParsedBarcode[] {
  const [gs1CompanyPrefix, serialReference] = data;
  const extension = serialReference[0];
  const serialRef = serialReference.slice(1);
  const sscc =
    extension +
    gs1CompanyPrefix +
    serialRef +
    String(getBarcodeCheckDigit(extension + gs1CompanyPrefix + serialRef + '0'));
  return [{ baseCode, code: sscc, encoding: '', type: 'package', value: sscc }];
}

/**
 * `_unlink_except_default` (:208-215): the default nomenclature cannot be
 * deleted. The caller decides whether this record is the default one.
 */
export function checkNomenclatureNotDefault(isDefault: boolean, displayName: string): void {
  if (isDefault) {
    throw new BarcodeError(
      'default-nomenclature',
      `You cannot delete '${displayName}' because it's the default barcode nomenclature.`,
    );
  }
}
