import { describe, expect, test } from 'bun:test';

import {
  BarcodeError,
  DEFAULT_UPC_EAN_CONVERSION,
  UPC_EAN_CONVERSIONS,
  type BarcodeRuleLike,
  type NomenclatureLike,
  type ParsedBarcode,
  checkNomenclatureNotDefault,
  parseBarcode,
  parseUri,
  sanitizeEan,
  sanitizeUpc,
} from '../index';

// Odoo 20 source: odoo-old/addons/barcodes/models/barcode_nomenclature.py
//   UPC_EAN_CONVERSIONS :8-13, sanitize_ean :26-33, sanitize_upc :35-41,
//   parse_barcode :86-89, parse_uri :144-167, URI converters :169-206,
//   _unlink_except_default :208-215.
// Odoo test cases: addons/barcodes/tests/test_barcode_nomenclature.py
//   test_barcode_uri_conversion.

function nomenclature(rules: readonly BarcodeRuleLike[]): NomenclatureLike {
  return { rules, upcEanConversion: DEFAULT_UPC_EAN_CONVERSION };
}

function asList(result: ReturnType<typeof parseBarcode>): ParsedBarcode[] {
  return result as ParsedBarcode[];
}

describe('parseUri and parseBarcode', () => {
  test('a non-urn barcode is returned unchanged', () => {
    expect(parseUri('12345670')).toBe('12345670');
  });

  test('lgtin becomes a product and a lot', () => {
    // test_barcode_uri_conversion.
    const [productPart, lotPart] = asList(
      parseBarcode('urn:epc:class:lgtin : 4012345.012345.998877', nomenclature([])),
    );
    expect(productPart.type).toBe('product');
    expect(productPart.value).toBe('04012345123456');
    expect(lotPart.type).toBe('lot');
    expect(lotPart.value).toBe('998877');
  });

  test('sgtin becomes a product and a lot', () => {
    const [productPart, lotPart] = asList(
      parseBarcode('urn:epc:id:sgtin:9521141.012345.4711', nomenclature([])),
    );
    expect(productPart.value).toBe('09521141123454');
    expect(lotPart.value).toBe('4711');
  });

  test('sgtin-96 drops the filter field', () => {
    const [productPart, lotPart] = asList(
      parseBarcode('urn:epc:tag:sgtin-96 : 1.358378.0728089.620776', nomenclature([])),
    );
    expect(productPart.value).toBe('03583787280898');
    expect(lotPart.value).toBe('620776');
  });

  test('sscc becomes a package', () => {
    const [packagePart] = asList(
      parseBarcode('urn:epc:id:sscc:952656789012.03456', nomenclature([])),
    );
    expect(packagePart.type).toBe('package');
    expect(packagePart.value).toBe('095265678901234568');
  });
});

describe('sanitizeEan and sanitizeUpc', () => {
  test('a short EAN is zero padded and gets its check digit', () => {
    // :32-33: ean[0:13].zfill(13).
    expect(sanitizeEan('123456789012')).toBe('0123456789012');
  });

  test('a full EAN keeps its check digit', () => {
    expect(sanitizeEan('1020034051259')).toBe('1020034051259');
  });

  test('UPC-A is sanitized through a leading-zero EAN', () => {
    // :41: sanitize_ean('0' + upc)[1:].
    expect(sanitizeUpc('123456789012')).toBe('123456789012');
  });
});

describe('UPC_EAN_CONVERSIONS', () => {
  test('the selection and default match the field', () => {
    expect(UPC_EAN_CONVERSIONS).toHaveLength(4);
    expect(DEFAULT_UPC_EAN_CONVERSION).toBe('always');
  });
});

describe('checkNomenclatureNotDefault', () => {
  test('the default nomenclature cannot be deleted', () => {
    // :208-215.
    expect(() => checkNomenclatureNotDefault(true, 'Default Nomenclature')).toThrow(BarcodeError);
  });

  test('another nomenclature can be deleted', () => {
    expect(() => checkNomenclatureNotDefault(false, 'Other')).not.toThrow();
  });
});
