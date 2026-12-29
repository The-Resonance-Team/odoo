import { describe, expect, test } from 'bun:test';

import {
  discountAmountForOrder,
  discountProductAlert,
  discountTaxKey,
  globalDiscountApplicableLines,
  groupDiscountLinesByTaxKey,
  isDiscountAccountingFieldUpdate,
  linesToMergeForDestination,
  NO_DISCOUNT_PRODUCT_DIALOG,
  planGlobalDiscountLines,
  shouldReapplyDiscountOnLineUpdate,
  shouldReapplyGlobalDiscount,
} from '../index';

describe('tax key grouping', () => {
  // pos_store.js:39-43: ids mapped, sorted ascending and joined with _.
  test('discountTaxKey orders tax ids independently of input order and duplicates', () => {
    expect(discountTaxKey([{ id: 3 }, { id: 1 }, { id: 2 }])).toBe('1_2_3');
    expect(discountTaxKey([{ id: 10 }, { id: 2 }])).toBe('2_10');
    expect(discountTaxKey([])).toBe('');
    expect(discountTaxKey([{ id: 5 }, { id: 5 }])).toBe('5_5');
  });

  // pos_store.js:52-56: discountLinesMap keyed by taxKey, later duplicate wins.
  test('groupDiscountLinesByTaxKey keyed by sorted tax ids', () => {
    const first = { id: 1, taxIds: [{ id: 1 }, { id: 2 }] };
    const replacement = { id: 2, taxIds: [{ id: 2 }, { id: 1 }] };
    const other = { id: 3, taxIds: [{ id: 3 }] };
    const map = groupDiscountLinesByTaxKey([first, other, replacement]);
    expect([...map.keys()].sort()).toEqual(['1_2', '3']);
    expect(map.get('1_2')).toBe(replacement);
    expect(map.get('3')).toBe(other);
    expect(groupDiscountLinesByTaxKey(null).size).toBe(0);
  });

  // pos_store.js:59: only lines where isGlobalDiscountApplicable() is true.
  test('globalDiscountApplicableLines filters tip, discount and service-fee lines', () => {
    const config = { modulePosDiscount: true, discountProductId: 50, tipProductId: 60 };
    const lines = [
      { id: 1, productId: 10, config, isServiceFeeLine: false },
      { id: 2, productId: 50, config, isServiceFeeLine: false },
      { id: 3, productId: 60, config, isServiceFeeLine: false },
      { id: 4, productId: 11, config, isServiceFeeLine: true },
    ];
    expect(globalDiscountApplicableLines(lines).map((line) => line.id)).toEqual([1]);
  });
});

describe('discountAmountForOrder', () => {
  // pos_store.js:72-74 and services/pos_service.test.js
  // "fixed global discount mirrors its sign when refunding".
  test('fixed discounts are negated on refunds; percentages follow the base', () => {
    expect(discountAmountForOrder(5, 'fixed', false)).toBe(5);
    expect(discountAmountForOrder(5, 'fixed', true)).toBe(-5);
    expect(discountAmountForOrder(10, 'percent', false)).toBe(10);
    expect(discountAmountForOrder(10, 'percent', true)).toBe(10);
  });
});

describe('planGlobalDiscountLines', () => {
  // pos_store.js:77-119: create one line per base line, set extra tax data,
  // select the last created line on the first click.
  test('creates lines from prepared base lines and selects the last created', () => {
    const plan = planGlobalDiscountLines({
      value: 10,
      type: 'fixed',
      existingDiscountLines: [],
      baseLines: [
        {
          productId: 50,
          productTemplateId: 500,
          priceUnit: -10,
          quantity: 1,
          taxIds: [{ id: 2 }, { id: 1 }],
          extraTaxData: { special_mode: 'global_discount' },
        },
        {
          productId: 50,
          productTemplateId: 500,
          priceUnit: -5,
          quantity: 1,
          taxIds: [{ id: 3 }],
        },
      ],
    });
    expect(plan.isGlobalDiscountBtnClicked).toBe(true);
    expect(plan.updates).toEqual([]);
    expect(plan.deletions).toEqual([]);
    expect(plan.creations).toEqual([
      {
        taxKey: '1_2',
        productId: 50,
        productTemplateId: 500,
        priceUnit: -10,
        quantity: 1,
        taxLinkCommands: [
          ['link', 2],
          ['link', 1],
        ],
        extraTaxData: {
          special_mode: 'global_discount',
          discount_value: 10,
          discount_type: 'fixed',
        },
      },
      {
        taxKey: '3',
        productId: 50,
        productTemplateId: 500,
        priceUnit: -5,
        quantity: 1,
        taxLinkCommands: [['link', 3]],
        extraTaxData: {
          discount_value: 10,
          discount_type: 'fixed',
        },
      },
    ]);
    expect(plan.lastCreatedTaxKey).toBe('3');
    expect(plan.selectLastCreatedLine).toBe(true);
    expect(plan.numpadMode).toBe('price');
  });

  // pos_store.js:94-103: an existing line with the same tax key updates in place.
  // models/pos_order_line.test.js "Test taxes after fiscal position with discount product":
  // the discount line keeps the tax ids it was grouped with.
  test('updates an existing matching line instead of creating one', () => {
    const plan = planGlobalDiscountLines({
      value: 20,
      type: 'percent',
      existingDiscountLines: [{ id: 77, taxIds: [{ id: 2 }, { id: 1 }] }],
      baseLines: [
        {
          productId: 50,
          productTemplateId: 500,
          priceUnit: -20,
          quantity: 1,
          taxIds: [{ id: 1 }, { id: 2 }],
        },
      ],
    });
    expect(plan.isGlobalDiscountBtnClicked).toBe(false);
    expect(plan.creations).toEqual([]);
    expect(plan.updates).toEqual([
      {
        lineId: 77,
        taxKey: '1_2',
        priceUnit: -20,
        extraTaxData: { discount_value: 20, discount_type: 'percent' },
      },
    ]);
    expect(plan.deletions).toEqual([]);
    expect(plan.lastCreatedTaxKey).toBeNull();
    expect(plan.selectLastCreatedLine).toBe(false);
    expect(plan.numpadMode).toBeNull();
  });

  // pos_store.js:115-117: existing discount lines without a matching base line are deleted.
  test('deletes stale existing lines and does not auto-select when lines pre-existed', () => {
    const plan = planGlobalDiscountLines({
      value: 10,
      type: 'percent',
      existingDiscountLines: [
        { id: 70, taxIds: [{ id: 9 }] },
        { id: 71, taxIds: [{ id: 1 }] },
      ],
      baseLines: [
        {
          productId: 50,
          productTemplateId: 500,
          priceUnit: -10,
          quantity: 1,
          taxIds: [{ id: 1 }],
        },
        {
          productId: 50,
          productTemplateId: 500,
          priceUnit: -4,
          quantity: 1,
          taxIds: [{ id: 2 }],
        },
      ],
    });
    expect(plan.isGlobalDiscountBtnClicked).toBe(false);
    expect(plan.updates.map((update) => update.lineId)).toEqual([71]);
    expect(plan.creations.map((creation) => creation.taxKey)).toEqual(['2']);
    expect(plan.deletions).toEqual([70]);
    expect(plan.lastCreatedTaxKey).toBe('2');
    expect(plan.selectLastCreatedLine).toBe(false);
    expect(plan.numpadMode).toBeNull();
  });
});

describe('pos store update listeners', () => {
  // pos_store.js:14-22: draft orders with a truthy globalDiscountPc.value reapply.
  test('shouldReapplyGlobalDiscount checks order state and truthy value', () => {
    expect(shouldReapplyGlobalDiscount({ state: 'draft', globalDiscountValue: 10 })).toBe(true);
    expect(shouldReapplyGlobalDiscount({ state: 'paid', globalDiscountValue: 10 })).toBe(false);
    expect(shouldReapplyGlobalDiscount({ state: 'draft', globalDiscountValue: 0 })).toBe(false);
    expect(shouldReapplyGlobalDiscount({ state: 'draft', globalDiscountValue: null })).toBe(false);
    expect(shouldReapplyGlobalDiscount(null)).toBe(false);
    expect(shouldReapplyGlobalDiscount(undefined)).toBe(false);
  });

  // pos_store.js:24-32: discount lines are ignored, other lines trigger.
  test('shouldReapplyDiscountOnLineUpdate ignores discount and service fee lines', () => {
    expect(shouldReapplyDiscountOnLineUpdate(null)).toBe(false);
    expect(
      shouldReapplyDiscountOnLineUpdate({ isDiscountLine: true, isServiceFeeLine: false }),
    ).toBe(false);
    expect(
      shouldReapplyDiscountOnLineUpdate({ isDiscountLine: false, isServiceFeeLine: true }),
    ).toBe(false);
    expect(
      shouldReapplyDiscountOnLineUpdate({ isDiscountLine: false, isServiceFeeLine: false }),
    ).toBe(true);
  });

  // pos_store.js:34-43 and pos_service.test.js "changing fiscal positions reapplies".
  test('isDiscountAccountingFieldUpdate checks intersection with accounting fields', () => {
    const accounting = new Set(['amount_tax', 'amount_total', 'price_subtotal']);
    expect(isDiscountAccountingFieldUpdate(['state', 'amount_total'], accounting)).toBe(true);
    expect(isDiscountAccountingFieldUpdate(['state'], accounting)).toBe(false);
    expect(isDiscountAccountingFieldUpdate(null, accounting)).toBe(false);
    expect(isDiscountAccountingFieldUpdate(undefined, accounting)).toBe(false);
  });
});

describe('getLinesToMerge', () => {
  // pos_store.js:32-38: when destination keeps a discount, discount lines are not merged.
  test('filters discount lines only when the destination has a global discount', () => {
    const lines = [
      { id: 1, isDiscountLine: false },
      { id: 2, isDiscountLine: true },
    ];
    expect(linesToMergeForDestination(lines, 10).map((line) => line.id)).toEqual([1]);
    expect(linesToMergeForDestination(lines, 0)).toBe(lines);
    expect(linesToMergeForDestination(lines, null)).toBe(lines);
    expect(linesToMergeForDestination(lines, undefined)).toBe(lines);
  });
});

describe('missing discount product dialog', () => {
  // pos_store.js:68-77: product === undefined shows the misconfiguration alert.
  test('discountProductAlert returns the dialog only for undefined', () => {
    expect(discountProductAlert(undefined)).toBe(NO_DISCOUNT_PRODUCT_DIALOG);
    expect(discountProductAlert(null)).toBeNull();
    expect(discountProductAlert({ id: 50 })).toBeNull();
    expect(NO_DISCOUNT_PRODUCT_DIALOG).toEqual({
      title: 'No discount product found',
      body:
        "The discount product seems misconfigured. Make sure it is flagged as 'Can be Sold' and " +
        "'Available in Point of Sale'.",
    });
  });
});
