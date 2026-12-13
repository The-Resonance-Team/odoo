import { describe, expect, test } from 'bun:test';

import { BARCODE_RULE_DEFAULTS, BarcodeError, checkPattern } from '../index';

// Odoo 20 source: odoo-old/addons/barcodes/models/barcode_rule.py
//   fields / defaults :15-28
//   _check_pattern    :30-48
// Odoo test cases: addons/barcodes/tests/test_barcode_nomenclature.py
//   test_barcode_nomenclature_parse_barcode_ean8_02_validation_error.

describe('checkPattern', () => {
  test('valid patterns are accepted', () => {
    // '..>>>{ND}' is explicitly allowed by the Odoo test.
    for (const pattern of ['........', '{NNNNNNNN}', '11.....{N}', '66{NN}....', '..>>>{ND}']) {
      expect(() => checkPattern(pattern)).not.toThrow();
    }
  });

  test('empty braces are rejected', () => {
    // test_barcode_nomenclature_parse_barcode_ean8_02_validation_error: '......{}..'.
    expect(() => checkPattern('......{}..')).toThrow(BarcodeError);
    try {
      checkPattern('......{}..');
    } catch (error) {
      expect((error as BarcodeError).code).toBe('empty-braces');
    }
  });

  test('decimal before integer is rejected', () => {
    // '......{DN}' does not match {N*D*}.
    expect(() => checkPattern('......{DN}')).toThrow(BarcodeError);
  });

  test('more than one brace group is rejected', () => {
    // '....{NN}{DD}'.
    expect(() => checkPattern('....{NN}{DD}')).toThrow(BarcodeError);
  });

  test("a lone star is rejected with Odoo's hint", () => {
    // '*': Odoo suggests '.*'.
    expect(() => checkPattern('*')).toThrow("'*' is not a valid Regex Barcode Pattern");
  });

  test('an invalid regular expression is rejected', () => {
    // '**>>>{ND}'.
    expect(() => checkPattern('**>>>{ND}')).toThrow(BarcodeError);
  });

  test('escaped braces do not count as brace groups', () => {
    expect(() => checkPattern('\\{NN\\}')).not.toThrow();
  });
});

describe('BARCODE_RULE_DEFAULTS', () => {
  test('the field defaults match barcode_rule.py:16-28', () => {
    expect(BARCODE_RULE_DEFAULTS).toEqual({
      encoding: 'any',
      type: 'product',
      pattern: '.*',
      alias: '0',
    });
  });
});
