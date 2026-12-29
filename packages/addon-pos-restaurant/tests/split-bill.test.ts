import { describe, expect, test } from 'bun:test';

import {
  allocatePreparationQuantities,
  latestOrderNameStartingWith,
  newOrderPrice,
  nextLineSelection,
  nextSplitOrderName,
  numberOfProducts,
  splitCourseData,
  splitLinePrice,
} from '../index';

// Odoo source: screens/split_bill_screen/split_bill_screen.js of pos_restaurant.

describe('split order names', () => {
  test('latest suffixed name', () => {
    expect(latestOrderNameStartingWith('T 5', ['T 5B', 'T 5D', 'T 5C', 'T 6A'])).toBe('T 5D');
    expect(latestOrderNameStartingWith('T 5', [])).toBe('T 5');
  });

  test('next name: B first, then the next letter', () => {
    expect(nextSplitOrderName('T 5', [])).toBe('T 5B');
    expect(nextSplitOrderName('T 5', ['T 5B'])).toBe('T 5C');
    expect(nextSplitOrderName('T 5', ['T 5B', 'T 5D'])).toBe('T 5E');
  });

  test('past Z the split is refused', () => {
    expect(() => nextSplitOrderName('T 5', ['T 5Z'])).toThrow(
      'You cannot split the order into more than 26 parts!',
    );
  });
});

describe('split totals', () => {
  test('selected quantity and price', () => {
    expect(numberOfProducts({ a: 2, b: 3 })).toBe(5);
    expect(numberOfProducts({})).toBe(0);
    expect(newOrderPrice({ a: 2.5, b: 3 })).toBe(5.5);
    expect(newOrderPrice({})).toBe(0);
  });

  test('line price is the unit price times the selected quantity', () => {
    expect(splitLinePrice(10, 2, 1)).toBe(5);
    expect(splitLinePrice(10, 2, 2)).toBe(10);
  });
});

describe('line selection', () => {
  test('non groupable lines toggle between all and none', () => {
    const base = { maxQty: 3, isPosGroupable: false, isPartOfCombo: false, rootQty: 1, lineQty: 3 };
    expect(nextLineSelection({ ...base, currentQty: 0 })).toBe(3);
    expect(nextLineSelection({ ...base, currentQty: 3 })).toBe(0);
  });

  test('combo lines move by their share of the combo root', () => {
    const base = {
      maxQty: 4,
      isPosGroupable: true,
      isPartOfCombo: true,
      comboParentId: 1,
      rootQty: 2,
      lineQty: 4,
    };
    expect(nextLineSelection({ ...base, currentQty: 0 })).toBe(2);
    expect(nextLineSelection({ ...base, currentQty: 2 })).toBe(4);
    expect(nextLineSelection({ ...base, currentQty: 4 })).toBe(0);
  });

  test('groupable non-combo lines move by one', () => {
    expect(
      nextLineSelection({
        currentQty: 0,
        maxQty: 3,
        isPosGroupable: true,
        isPartOfCombo: false,
        rootQty: 1,
        lineQty: 3,
      }),
    ).toBe(1);
  });
});

describe('split course data', () => {
  test('the new course keeps the original index and name', () => {
    expect(splitCourseData(3)).toEqual({ index: 3, name: 'Course 3' });
  });
});

describe('preparation allocation', () => {
  test('moves prepared quantities line by line', () => {
    const result = allocatePreparationQuantities(
      [
        { uuid: 'a', quantity: 3, cancelled: 1 },
        { uuid: 'b', quantity: 2, cancelled: 0 },
      ],
      3,
    );
    expect(result.allocations).toEqual([
      { uuid: 'a', transferred: 2 },
      { uuid: 'b', transferred: 1 },
    ]);
    expect(result.updated).toEqual([
      { uuid: 'a', quantity: 1 },
      { uuid: 'b', quantity: 1 },
    ]);
    expect(result.remaining).toBe(0);
  });

  test('nothing to transfer processes the first line only', () => {
    const result = allocatePreparationQuantities(
      [
        { uuid: 'a', quantity: 3, cancelled: 0 },
        { uuid: 'b', quantity: 2, cancelled: 0 },
      ],
      0,
    );
    expect(result.allocations).toEqual([]);
    expect(result.updated).toEqual([{ uuid: 'a', quantity: 3 }]);
    expect(result.remaining).toBe(0);
  });

  test('more to transfer than prepared leaves a remainder', () => {
    const result = allocatePreparationQuantities([{ uuid: 'a', quantity: 1, cancelled: 0 }], 5);
    expect(result.allocations).toEqual([{ uuid: 'a', transferred: 1 }]);
    expect(result.remaining).toBe(4);
  });
});
