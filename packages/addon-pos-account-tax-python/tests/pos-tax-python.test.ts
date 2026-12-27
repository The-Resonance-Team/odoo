import { describe, expect, test } from 'bun:test';

import {
  checkAndNormalizeFormula,
  evalTaxAmountFormula,
  fieldPredicate,
  formulaDecodedInfo,
} from '@odoo/addon-account-tax-python';

import {
  POS_TAX_PYTHON_LOADED_FIELD,
  posTaxPythonLoadedFields,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_account_tax_python/models/account_tax.py
//   _load_pos_data_fields :8-10
// Manifest: odoo-old/addons/pos_account_tax_python/__manifest__.py
// Odoo case: odoo-old/addons/pos_account_tax_python/tests/test_taxes_tax_totals_summary.py
// (test_point_of_sale_custom_tax_with_extra_product_field,
//  test_point_of_sale_custom_tax_with_extra_product_uom_field)

describe('posTaxPythonLoadedFields (_load_pos_data_fields, :8-10)', () => {
  test('appends formula_decoded_info to the super field list', () => {
    expect(posTaxPythonLoadedFields(['name', 'amount_type', 'amount'])).toEqual([
      'name',
      'amount_type',
      'amount',
      'formula_decoded_info',
    ]);
  });

  test('the appended field is the decoded-formula field constant', () => {
    expect(POS_TAX_PYTHON_LOADED_FIELD).toBe('formula_decoded_info');
    expect(posTaxPythonLoadedFields([])).toEqual(['formula_decoded_info']);
  });

  test('does not mutate the base field list and preserves its order', () => {
    const base = ['id', 'name'] as const;
    const extended = posTaxPythonLoadedFields(base);

    expect(extended).toEqual(['id', 'name', 'formula_decoded_info']);
    expect(base).toEqual(['id', 'name']);
    expect(extended).not.toBe(base);
  });
});

describe('python-formula POS bridge intent (manifest + tour cases)', () => {
  // The manifest wires account_tax_python JS helpers into point_of_sale assets
  // so the frontend evaluates python-formula taxes; the Python bridge loads
  // formula_decoded_info. These tests show the decoded formula this addon makes
  // available is the one the POS evaluates (account-tax-python owns evaluation).

  const productField = fieldPredicate(() => ({ relational: false }));

  test('a product-field formula is decoded for POS and evaluates like the tour', () => {
    // test_point_of_sale_custom_tax_with_extra_product_field:
    // formula "product.weight * quantity", weight 4.2, quantity 10 -> 42.
    const decoded = formulaDecodedInfo(
      { amountType: 'code', formula: 'product.weight * quantity' },
      { fieldPredicate: productField },
    );
    expect(decoded).toEqual({
      ok: true,
      info: {
        jsFormula: "product['weight'] * quantity",
        pyFormula: "product['weight'] * quantity",
        productFields: ['weight'],
        productUomFields: [],
      },
    });

    const loaded = posTaxPythonLoadedFields(['name', 'amount_type']);
    expect(loaded).toContain(POS_TAX_PYTHON_LOADED_FIELD);

    if (decoded.ok && decoded.info) {
      const result = evalTaxAmountFormula({
        formula: decoded.info.pyFormula,
        rawBase: 2000,
        priceUnit: 200,
        quantity: 10,
        product: { weight: { type: 'float', value: 4.2 } },
      });
      expect(result).toEqual({ ok: true, value: { kind: 'float', v: 42 } });
    }
  });

  test('a product-uom formula is decoded for POS and evaluates like the tour', () => {
    // test_point_of_sale_custom_tax_with_extra_product_uom_field:
    // formula "uom.relative_factor * quantity", relative_factor 4.2, qty 10 -> 42.
    const decoded = formulaDecodedInfo(
      { amountType: 'code', formula: 'uom.relative_factor * quantity' },
      { fieldPredicate: productField },
    );
    expect(decoded).toEqual({
      ok: true,
      info: {
        jsFormula: "uom['relative_factor'] * quantity",
        pyFormula: "uom['relative_factor'] * quantity",
        productFields: [],
        productUomFields: ['relative_factor'],
      },
    });

    if (decoded.ok && decoded.info) {
      const result = evalTaxAmountFormula({
        formula: decoded.info.pyFormula,
        rawBase: 2000,
        priceUnit: 200,
        quantity: 10,
        uom: { relative_factor: { type: 'float', value: 4.2 } },
      });
      expect(result).toEqual({ ok: true, value: { kind: 'float', v: 42 } });
    }
  });

  test('a non-code tax carries no decoded formula (only code taxes load it)', () => {
    expect(formulaDecodedInfo({ amountType: 'percent', formula: null })).toEqual({
      ok: true,
      info: null,
    });
  });
});
