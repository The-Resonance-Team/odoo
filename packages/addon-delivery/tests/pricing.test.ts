// Odoo 20 sources:
//   odoo-old/addons/delivery/models/delivery_price_rule.py
import { describe, expect, test } from 'bun:test';

import {
  computePriceRuleName,
  computeVariableUnit,
  formatPythonFloat2,
  VARIABLE_SELECTION,
} from '../index';

describe('formatPythonFloat2 (%.2f)', () => {
  test('two decimals, half to even on exact ties', () => {
    expect(formatPythonFloat2(10)).toBe('10.00');
    expect(formatPythonFloat2(0.5)).toBe('0.50');
    expect(formatPythonFloat2(1.125)).toBe('1.12');
    expect(formatPythonFloat2(2.675)).toBe('2.67');
    expect(formatPythonFloat2(-0)).toBe('-0.00');
    expect(formatPythonFloat2(1.005)).toBe('1.00');
  });
});

describe('_compute_name (delivery_price_rule.py:29-54)', () => {
  test('times clause when only list_price is set', () => {
    expect(
      computePriceRuleName({
        variable: 'weight',
        operator: '<=',
        maxValue: 10,
        variableUnit: 'kg',
        hasCurrency: false,
        listBasePrice: 0,
        listPrice: 5,
        variableFactor: 'weight',
      }),
    ).toBe('if weight <= 10.00 kg then 5.00 times weight');
  });

  test('fixed clause when only list_base_price is set', () => {
    expect(
      computePriceRuleName({
        variable: 'quantity',
        operator: '>=',
        maxValue: 1,
        hasCurrency: false,
        listBasePrice: 5,
        listPrice: 0,
        variableFactor: 'quantity',
      }),
    ).toBe('if quantity >= 1.00  then fixed price 5.00');
  });

  test('both clauses otherwise, including both zero', () => {
    expect(
      computePriceRuleName({
        variable: 'volume',
        operator: '<',
        maxValue: 2,
        hasCurrency: false,
        listBasePrice: 5,
        listPrice: 2,
        variableFactor: 'volume',
      }),
    ).toBe('if volume < 2.00  then fixed price 5.00 plus 2.00 times volume');
    expect(
      computePriceRuleName({
        variable: 'volume',
        operator: '<',
        maxValue: 2,
        hasCurrency: false,
        listBasePrice: 0,
        listPrice: 0,
        variableFactor: 'volume',
      }),
    ).toBe('if volume < 2.00  then fixed price 0.00 plus 0.00 times volume');
  });

  test('a currency formats both amounts through format_amount', () => {
    expect(
      computePriceRuleName({
        variable: 'price',
        operator: '>=',
        maxValue: 0,
        variableUnit: '$',
        hasCurrency: true,
        listBasePrice: 1,
        listPrice: 2,
        variableFactor: 'weight',
        formatAmount: (amount) => `$${amount.toFixed(2)}`,
      }),
    ).toBe('if price >= 0.00 $ then fixed price $1.00 plus $2.00 times weight');
  });
});

describe('_compute_variable_unit (delivery_price_rule.py:81-97)', () => {
  const base = { weightUomName: 'kg', volumeUomName: 'm³' };
  test('each variable maps to its unit', () => {
    expect(computeVariableUnit({ ...base, variable: 'weight' })).toBe('kg');
    expect(computeVariableUnit({ ...base, variable: 'volume' })).toBe('m³');
    expect(computeVariableUnit({ ...base, variable: 'wv' })).toBe('kg * m³');
    expect(computeVariableUnit({ ...base, variable: 'quantity' })).toBeNull();
  });

  test('price uses the currency symbol, then its name, then empty', () => {
    expect(
      computeVariableUnit({ ...base, variable: 'price', currencySymbol: '$', currencyName: 'USD' }),
    ).toBe('$');
    expect(computeVariableUnit({ ...base, variable: 'price', currencyName: 'USD' })).toBe('USD');
    expect(computeVariableUnit({ ...base, variable: 'price' })).toBe('');
  });

  test('the selection is the Odoo one', () => {
    expect(VARIABLE_SELECTION.map((choice) => choice.value)).toEqual([
      'weight',
      'volume',
      'wv',
      'price',
      'quantity',
    ]);
  });
});
