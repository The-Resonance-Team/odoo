// Odoo 20 source: odoo-old/addons/sale_gelato_stock/models/sale_order_line.py.
// The only behavior: _action_launch_stock_rule excludes lines whose product has
// a gelato_product_uid before delegating stock rule launch to sale_stock.
import { describe, expect, test } from 'bun:test';

import { isGelatoProductLine, selectStockRuleLaunchLines } from '../index';

describe('isGelatoProductLine (sale_gelato_stock.sale_order_line)', () => {
  test('a product with a Gelato UID is a Gelato line', () => {
    expect(isGelatoProductLine({ product: { gelatoProductUid: 'gelato-uid-123' } })).toBe(true);
  });

  test('an empty UID is not a Gelato line (Odoo falsy Char)', () => {
    expect(isGelatoProductLine({ product: { gelatoProductUid: '' } })).toBe(false);
  });

  test('a missing UID is not a Gelato line', () => {
    expect(isGelatoProductLine({ product: { gelatoProductUid: null } })).toBe(false);
    expect(isGelatoProductLine({ product: { gelatoProductUid: undefined } })).toBe(false);
    expect(isGelatoProductLine({ product: {} })).toBe(false);
  });

  test('a false UID is not a Gelato line (Odoo False Char)', () => {
    expect(isGelatoProductLine({ product: { gelatoProductUid: false } })).toBe(false);
  });

  test('a missing product is not a Gelato line', () => {
    expect(isGelatoProductLine({ product: null })).toBe(false);
    expect(isGelatoProductLine({ product: undefined })).toBe(false);
  });
});

describe('selectStockRuleLaunchLines (_action_launch_stock_rule override)', () => {
  test('keeps only non-Gelato lines for stock rule launch', () => {
    const regular = { id: 1, product: { gelatoProductUid: null } };
    const gelato = { id: 2, product: { gelatoProductUid: 'GEL-001' } };
    const regular2 = { id: 3, product: { gelatoProductUid: '' } };

    expect(selectStockRuleLaunchLines([regular, gelato, regular2])).toEqual([regular, regular2]);
  });

  test('excludes all Gelato lines and preserves non-Gelato order', () => {
    const a = { id: 'a', product: { gelatoProductUid: 'u1' } };
    const b = { id: 'b', product: { gelatoProductUid: null } };
    const c = { id: 'c', product: { gelatoProductUid: 'u2' } };
    const d = { id: 'd', product: null };

    expect(selectStockRuleLaunchLines([a, b, c, d])).toEqual([b, d]);
  });

  test('returns an empty list when every line is Gelato', () => {
    const lines = [
      { id: 1, product: { gelatoProductUid: 'x' } },
      { id: 2, product: { gelatoProductUid: 'y' } },
    ];
    expect(selectStockRuleLaunchLines(lines)).toEqual([]);
  });

  test('returns all lines when none are Gelato', () => {
    const lines = [
      { id: 1, product: { gelatoProductUid: null } },
      { id: 2, product: null },
    ];
    expect(selectStockRuleLaunchLines(lines)).toEqual(lines);
  });

  test('returns an empty list for empty input', () => {
    expect(selectStockRuleLaunchLines([])).toEqual([]);
  });

  test('does not mutate the input', () => {
    const lines = [{ id: 1, product: { gelatoProductUid: 'g' } }];
    const copy = [...lines];
    selectStockRuleLaunchLines(lines);
    expect(lines).toEqual(copy);
  });
});
