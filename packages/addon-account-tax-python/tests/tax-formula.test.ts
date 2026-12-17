import { describe, expect, test } from 'bun:test';

import {
  checkAmountTypeCodeFormula,
  checkAndNormalizeFormula,
  evalTaxesComputationPrepareProductFields,
  evalTaxesComputationPrepareProductUomFields,
  fieldPredicate,
  formulaDecodedInfo,
  isFieldSerializable,
} from '../index';

import type { FormulaFieldDefinition, FormulaFieldLookup } from '../index';

// Odoo source cases: odoo-old/addons/account_tax_python/tests/test_taxes_computation.py
// (test_formula, test_invalid_formula, test_ast_transformer_normalizes, test_ast_validator).

const lookup =
  (values: Record<string, FormulaFieldDefinition | undefined>): FormulaFieldLookup =>
  (_model, fieldName) =>
    values[fieldName];

describe('is_field_serializable', () => {
  test('a field must exist and be non-relational (account_tax.py:72-75)', () => {
    expect(isFieldSerializable(undefined)).toBe(false);
    expect(isFieldSerializable({ relational: true })).toBe(false);
    expect(isFieldSerializable({ relational: false })).toBe(true);
  });

  test('the predicate receives the model and the field name', () => {
    const calls: string[] = [];
    const predicate = fieldPredicate((model, field) => {
      calls.push(`${model}.${field}`);
      return { relational: false };
    });
    expect(predicate('product.product', 'volume')).toBe(true);
    expect(calls).toEqual(['product.product.volume']);
  });
});

describe('check_and_normalize_formula', () => {
  test('normalizes attribute access and validates the result', () => {
    const result = checkAndNormalizeFormula('product.volume * 2', {
      fieldPredicate: fieldPredicate(lookup({ volume: { relational: false } })),
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.normalized).toBe("product['volume'] * 2");
      expect(result.info.productFields).toEqual(['volume']);
    }
  });

  test('rejects a relational field (test_invalid_formula: product.product_tmpl_id)', () => {
    const result = checkAndNormalizeFormula('product.product_tmpl_id', {
      fieldPredicate: fieldPredicate(lookup({ product_tmpl_id: { relational: true } })),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('field_not_accessible');
  });

  test('rejects a field the model does not have (test_invalid_formula: product._fields)', () => {
    const result = checkAndNormalizeFormula('product._fields', {
      fieldPredicate: fieldPredicate(lookup({})),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('field_not_accessible');
  });

  test('an empty formula is 0.0 (account_tax.py:79)', () => {
    const result = checkAndNormalizeFormula('');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.normalized).toBe('0.0');
  });
});

describe('check_amount_type_code_formula', () => {
  test('only a code tax is checked (account_tax.py:30-34)', () => {
    expect(
      checkAmountTypeCodeFormula({ amountType: 'percent', formula: 'product.sudo()' }),
    ).toBeNull();
    const result = checkAmountTypeCodeFormula(
      { amountType: 'code', formula: 'product.volume * 2' },
      { fieldPredicate: fieldPredicate(lookup({ volume: { relational: false } })) },
    );
    expect(result?.ok).toBe(true);
  });

  test('a code tax with an invalid formula returns the error', () => {
    const result = checkAmountTypeCodeFormula({ amountType: 'code', formula: 'product()' });
    expect(result?.ok).toBe(false);
  });
});

describe('formula_decoded_info', () => {
  test('only a code tax has decoded info (account_tax.py:50-64)', () => {
    expect(formulaDecodedInfo({ amountType: 'percent', formula: 'price_unit * 0.1' })).toEqual({
      ok: true,
      info: null,
    });
  });

  test('js_formula equals py_formula and the fields are listed', () => {
    const result = formulaDecodedInfo(
      { amountType: 'code', formula: 'product.volume + uom.relative_factor' },
      {
        fieldPredicate: fieldPredicate(
          lookup({ volume: { relational: false }, relative_factor: { relational: false } }),
        ),
      },
    );
    expect(result).toEqual({
      ok: true,
      info: {
        jsFormula: "product['volume'] + uom['relative_factor']",
        pyFormula: "product['volume'] + uom['relative_factor']",
        productFields: ['volume'],
        productUomFields: ['relative_factor'],
      },
    });
  });

  test('a code tax with an invalid formula returns the error', () => {
    const result = formulaDecodedInfo({ amountType: 'code', formula: 'product.sudo()' });
    expect(result.ok).toBe(false);
  });
});

describe('prepare product and uom fields', () => {
  test('the union of the code taxes product fields is added to the base set', () => {
    const fields = evalTaxesComputationPrepareProductFields(new Set(['list_price']), [
      { amountType: 'code', productFields: ['volume', 'weight'] },
      { amountType: 'percent', productFields: ['ignored'] },
      { amountType: 'code', productFields: ['volume'] },
    ]);
    expect([...fields].sort()).toEqual(['list_price', 'volume', 'weight']);
  });

  test('the uom fields are collected separately', () => {
    const fields = evalTaxesComputationPrepareProductUomFields(
      [],
      [
        { amountType: 'code', productUomFields: ['relative_factor'], productFields: ['volume'] },
        { amountType: 'fixed', productUomFields: ['ignored'] },
      ],
    );
    expect([...fields]).toEqual(['relative_factor']);
  });

  test('the base set is copied, never mutated', () => {
    const base = new Set(['a']);
    const fields = evalTaxesComputationPrepareProductFields(base, []);
    expect(fields).toEqual(base);
    expect(fields === base).toBe(false);
  });
});
