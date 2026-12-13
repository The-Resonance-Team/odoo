import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_UPC_EAN_CONVERSION,
  type BarcodeRuleLike,
  type NomenclatureLike,
  matchPattern,
  parseNomenclatureBarcode,
} from '../index';

// Odoo 20 source: odoo-old/addons/barcodes/models/barcode_nomenclature.py
//   UPC_EAN_CONVERSIONS :8-13, sanitize_ean :26-33, sanitize_upc :35-41,
//   match_pattern :43-84, parse_barcode :86-89, parse_nomenclature_barcode
//   :91-142, parse_uri :144-167, URI converters :169-206, _unlink_except_default
//   :208-215.
// Odoo test cases: addons/barcodes/tests/test_barcode_nomenclature.py
//   test_barcode_nomenclature_parse_barcode_ean8_01/03/04,
//   test_barcode_nomenclature_parse_barcode_ean13_01/02, test_barcode_uri_conversion.

function nomenclature(
  rules: readonly BarcodeRuleLike[],
  upcEanConversion = DEFAULT_UPC_EAN_CONVERSION,
): NomenclatureLike {
  return { rules, upcEanConversion };
}

function rule(
  encoding: BarcodeRuleLike['encoding'],
  pattern: string,
  type = 'product',
  alias?: string,
): BarcodeRuleLike {
  return { encoding, pattern, type, alias };
}

describe('parseNomenclatureBarcode: simple EAN-8 rule', () => {
  // test_barcode_nomenclature_parse_barcode_ean8_01.
  const rules = [rule('ean8', '........')];

  test('a too short barcode is an error', () => {
    expect(parseNomenclatureBarcode('0002', nomenclature(rules))).toEqual({
      encoding: '',
      type: 'error',
      code: '0002',
      baseCode: '0002',
      value: 0,
    });
  });

  test('a wrong checksum is an error', () => {
    expect(parseNomenclatureBarcode('12345678', nomenclature(rules))).toEqual({
      encoding: '',
      type: 'error',
      code: '12345678',
      baseCode: '12345678',
      value: 0,
    });
  });

  test('a valid barcode is a product with no value', () => {
    expect(parseNomenclatureBarcode('12345670', nomenclature(rules))).toEqual({
      encoding: 'ean8',
      type: 'product',
      code: '12345670',
      baseCode: '12345670',
      value: 0,
    });
    expect(parseNomenclatureBarcode('02003405', nomenclature(rules))).toEqual({
      encoding: 'ean8',
      type: 'product',
      code: '02003405',
      baseCode: '02003405',
      value: 0,
    });
  });
});

describe('parseNomenclatureBarcode: EAN-8 value rule', () => {
  // test_barcode_nomenclature_parse_barcode_ean8_03_value.
  const rules = [rule('ean8', '{NNNNNNNN}')];

  test('the whole barcode is consumed into the value', () => {
    expect(parseNomenclatureBarcode('12345670', nomenclature(rules))).toEqual({
      encoding: 'ean8',
      type: 'product',
      code: '12345670',
      baseCode: '00000000',
      value: 12345670,
    });
    expect(parseNomenclatureBarcode('02003405', nomenclature(rules))).toEqual({
      encoding: 'ean8',
      type: 'product',
      code: '02003405',
      baseCode: '00000000',
      value: 2003405,
    });
  });
});

describe('parseNomenclatureBarcode: multiple EAN-8 rules', () => {
  // test_barcode_nomenclature_parse_barcode_ean8_04_multiple_rules.
  const rules = [rule('ean8', '11.....{N}'), rule('ean8', '66{NN}....')];

  test('the first matching pattern wins', () => {
    expect(parseNomenclatureBarcode('11012344', nomenclature(rules))).toEqual({
      encoding: 'ean8',
      type: 'product',
      code: '11012344',
      baseCode: '11012340',
      value: 4,
    });
    expect(parseNomenclatureBarcode('66012344', nomenclature(rules))).toEqual({
      encoding: 'ean8',
      type: 'product',
      code: '66012344',
      baseCode: '66002344',
      value: 1,
    });
  });

  test('a barcode matching no rule is an error', () => {
    expect(parseNomenclatureBarcode('16012344', nomenclature(rules))).toEqual({
      encoding: '',
      type: 'error',
      code: '16012344',
      baseCode: '16012344',
      value: 0,
    });
  });
});

describe('parseNomenclatureBarcode: EAN-13 value rule', () => {
  // test_barcode_nomenclature_parse_barcode_ean13_01.
  const rules = [rule('ean13', '1........{NND}.')];

  test('only the numeric content becomes the value', () => {
    expect(parseNomenclatureBarcode('1020034051259', nomenclature(rules))).toEqual({
      encoding: 'ean13',
      type: 'product',
      code: '1020034051259',
      baseCode: '1020034050009',
      value: 12.5,
    });
  });
});

describe('parseNomenclatureBarcode: rule sequence', () => {
  // test_barcode_nomenclature_parse_barcode_ean13_02_sequence: rule_ids is
  // ordered by sequence then id (barcode_rule.py:10), which the caller does.
  const firstCreated = rule('ean13', '.....{NNNDDDD}.');
  const secondCreated = rule('ean13', '22......{NNDD}.');

  test('the lower sequence rule wins when both match', () => {
    expect(
      parseNomenclatureBarcode('2212345610259', nomenclature([secondCreated, firstCreated])),
    ).toEqual({
      encoding: 'ean13',
      type: 'product',
      code: '2212345610259',
      baseCode: '2212345600007',
      value: 10.25,
    });
  });

  test('after re-sequencing the other rule wins', () => {
    expect(
      parseNomenclatureBarcode('2212345610259', nomenclature([firstCreated, secondCreated])),
    ).toEqual({
      encoding: 'ean13',
      type: 'product',
      code: '2212345610259',
      baseCode: '2212300000002',
      value: 456.1025,
    });
  });

  test('a barcode matching only one rule uses it', () => {
    expect(
      parseNomenclatureBarcode('2012345610255', nomenclature([secondCreated, firstCreated])),
    ).toEqual({
      encoding: 'ean13',
      type: 'product',
      code: '2012345610255',
      baseCode: '2012300000008',
      value: 456.1025,
    });
  });
});

describe('parseNomenclatureBarcode: alias rules', () => {
  test('an alias rewrites the barcode and parsing continues', () => {
    // :126-128: alias sets barcode = rule.alias and keeps the loop going.
    const rules = [rule('any', '.*', 'alias', '02003405'), rule('ean8', '........')];
    expect(parseNomenclatureBarcode('12345670', nomenclature(rules))).toEqual({
      encoding: 'ean8',
      type: 'product',
      code: '02003405',
      baseCode: '02003405',
      value: 0,
    });
  });
});

describe('parseNomenclatureBarcode: UPC/EAN conversion', () => {
  test('the conversion branches are gated on the original barcode', () => {
    // :116-121: the gate checks the original barcode against the rule
    // encoding, so a 12-digit UPC-A can never pass an EAN-13 rule gate and a
    // 13-digit EAN-13 can never pass a UPC-A gate. Ported as written.
    expect(
      parseNomenclatureBarcode('123456789012', nomenclature([rule('ean13', '.*')], 'always')),
    ).toEqual({
      encoding: '',
      type: 'error',
      code: '123456789012',
      baseCode: '123456789012',
      value: 0,
    });
  });
});

describe('matchPattern', () => {
  test('a pattern without numeric content keeps the barcode as base code', () => {
    expect(matchPattern('12345670', '........')).toEqual({
      value: 0,
      baseCode: '12345670',
      match: true,
    });
  });

  test('a non-matching pattern is reported', () => {
    expect(matchPattern('12345670', '99......')).toEqual({
      value: 0,
      baseCode: '12345670',
      match: false,
    });
  });
});
