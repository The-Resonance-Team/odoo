import { describe, expect, test } from 'bun:test';

import {
  flattenTaxesHierarchy,
  hasPriceIncludedTax,
  type L10nInTaxRef,
} from '@odoo/addon-l10n-in-purchase-stock';

// Ported from odoo-old/addons/account/models/account_tax.py:877-903 and
// :4863-4864 (Odoo 20 @ 67611077d3ee), the flatten read by
// l10n_in_purchase_stock/models/stock_move.py:15.

const tax = (
  id: number,
  sequence: number,
  priceInclude = false,
  children?: L10nInTaxRef[],
): L10nInTaxRef => ({ id, sequence, priceInclude, amountType: 'percent', children });

const group = (
  id: number,
  sequence: number,
  children: L10nInTaxRef[],
  priceInclude = false,
): L10nInTaxRef => ({ id, sequence, priceInclude, amountType: 'group', children });

describe('flattenTaxesHierarchy (_flatten_taxes_and_sort_them, :877-903)', () => {
  test('an empty recordset flattens to nothing', () => {
    expect(flattenTaxesHierarchy([])).toEqual([]);
  });

  test('plain taxes are unioned in (sequence, id) order', () => {
    const t1 = tax(1, 10);
    const t2 = tax(2, 5);
    const t3 = tax(3, 5);
    expect(flattenTaxesHierarchy([t1, t2, t3]).map((t) => t.id)).toEqual([2, 3, 1]);
  });

  test('a group is replaced by its sorted children and is not kept', () => {
    const late = tax(7, 20);
    const early = tax(8, 1);
    const g = group(10, 2, [late, early]);
    expect(flattenTaxesHierarchy([g]).map((t) => t.id)).toEqual([8, 7]);
  });

  test('the recordset union keeps a tax once, at its first position', () => {
    const child = tax(3, 1);
    const g = group(10, 2, [child]);
    expect(flattenTaxesHierarchy([child, g]).map((t) => t.id)).toEqual([3]);
    expect(flattenTaxesHierarchy([g, child]).map((t) => t.id)).toEqual([3]);
  });

  test('only one level is expanded: a group child stays a group', () => {
    const leaf = tax(4, 1);
    const inner = group(11, 1, [leaf]);
    const outer = group(12, 2, [inner]);
    expect(flattenTaxesHierarchy([outer]).map((t) => t.id)).toEqual([11]);
  });
});

describe('hasPriceIncludedTax (stock_move.py:15)', () => {
  test('no taxes means no price-included tax', () => {
    expect(hasPriceIncludedTax([])).toBe(false);
  });

  test('a plain tax reports its own price_include', () => {
    expect(hasPriceIncludedTax([tax(1, 1, false)])).toBe(false);
    expect(hasPriceIncludedTax([tax(1, 1, true)])).toBe(true);
  });

  test('a group child price_include counts', () => {
    const included = tax(2, 1, true);
    expect(hasPriceIncludedTax([group(10, 2, [included])])).toBe(true);
  });

  test("a group's own price_include is not read when it has children", () => {
    const excluded = tax(2, 1, false);
    expect(hasPriceIncludedTax([group(10, 2, [excluded], true)])).toBe(false);
  });

  test('a nested group is not expanded, so its price_include is read', () => {
    const inner = group(11, 1, [tax(3, 1, false)], true);
    const outer = group(12, 2, [inner]);
    expect(hasPriceIncludedTax([outer])).toBe(true);
  });
});
