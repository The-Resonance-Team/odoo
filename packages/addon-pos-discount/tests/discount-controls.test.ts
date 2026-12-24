import { describe, expect, test } from 'bun:test';

import {
  DISCOUNT_LINE_DISABLED_NUMPAD_VALUES,
  DISCOUNT_LINE_EDIT_ERROR,
  discountStartingValue,
  discountTypeOptions,
  formatDiscountDisplayedValue,
  getNumpadButtonsForDiscount,
  isDiscountLineSelection,
  LAST_DISCOUNT_TYPE_KEY_PREFIX,
  lastDiscountTypeUsed,
  lastDiscountTypeUsedKey,
  normalizeDiscountValue,
  planDiscountLineKeyEdit,
  refundDiscountPlan,
  shouldBlockFinalizedDiscountLineClick,
} from '../index';

describe('control buttons discount popup', () => {
  // control_buttons.js:10-13: localStorage key is per pos config.
  test('lastDiscountTypeUsedKey embeds the pos config id', () => {
    expect(lastDiscountTypeUsedKey(7)).toBe('pos_discount_last_type_used_7');
    expect(LAST_DISCOUNT_TYPE_KEY_PREFIX).toBe('pos_discount_last_type_used_');
    expect(lastDiscountTypeUsedKey('abc')).toBe('pos_discount_last_type_used_abc');
  });

  // control_buttons.js:14-16: stored value or percent.
  test('lastDiscountTypeUsed falls back to percent', () => {
    expect(lastDiscountTypeUsed('fixed')).toBe('fixed');
    expect(lastDiscountTypeUsed('percent')).toBe('percent');
    expect(lastDiscountTypeUsed(null)).toBe('percent');
    expect(lastDiscountTypeUsed(undefined)).toBe('percent');
    expect(lastDiscountTypeUsed('')).toBe('percent');
  });

  // control_buttons.js:24-27: fixed uses the currency symbol, percent uses %.
  test('discountTypeOptions builds the popup type selection map', () => {
    expect(discountTypeOptions('$')).toEqual([
      { name: 'fixed', symbol: '$' },
      { name: 'percent', symbol: '%' },
    ]);
  });

  // control_buttons.test.js "global discount startingValue uses locale decimal separator":
  // discount_pc 8.33 must start at 8.33, not fall back to 0.
  test('discountStartingValue keeps configured values and defaults falsy to 0', () => {
    expect(discountStartingValue(8.33)).toBe(8.33);
    expect(discountStartingValue(10)).toBe(10);
    expect(discountStartingValue(0)).toBe(0);
    expect(discountStartingValue(null)).toBe(0);
    expect(discountStartingValue(undefined)).toBe(0);
  });

  // control_buttons.js:29-39 and pos_discount_flow scenario: percent clamped to 0..100,
  // fixed left unchanged.
  test('normalizeDiscountValue clamps only percentages', () => {
    expect(normalizeDiscountValue(8.33, 'percent')).toBe(8.33);
    expect(normalizeDiscountValue(150, 'percent')).toBe(100);
    expect(normalizeDiscountValue(-5, 'percent')).toBe(0);
    expect(normalizeDiscountValue(150, 'fixed')).toBe(150);
    expect(normalizeDiscountValue(-5, 'fixed')).toBe(-5);
  });

  // control_buttons.js:40-47: display formatting branches.
  test('formatDiscountDisplayedValue formats fixed and percent', () => {
    expect(formatDiscountDisplayedValue('10', 'fixed', (amount) => `$ ${amount.toFixed(2)}`)).toBe(
      '$ 10.00',
    );
    expect(formatDiscountDisplayedValue(20, 'percent', () => 'ignored')).toBe('20 %');
    expect(formatDiscountDisplayedValue('raw', 'other', () => 'ignored')).toBe('raw');
  });
});

describe('product screen numpad', () => {
  // product_screen.js:8-20 shows quantity, discount, price and '-' disabled.
  test('disables the four restricted buttons on a selected discount line', () => {
    expect([...DISCOUNT_LINE_DISABLED_NUMPAD_VALUES]).toEqual([
      'quantity',
      'discount',
      'price',
      '-',
    ]);
    const buttons = [
      { value: 'quantity' },
      { value: 'discount' },
      { value: 'price' },
      { value: '-' },
      { value: '1' },
    ];
    const result = getNumpadButtonsForDiscount(buttons, true);
    expect(result.map((button) => 'disabled' in button && button.disabled === true)).toEqual([
      true,
      true,
      true,
      true,
      false,
    ]);
    expect(buttons.every((button) => !('disabled' in button))).toBe(true);
  });

  test('returns the original buttons when the selected line is not a discount line', () => {
    const buttons = [{ value: 'quantity' }, { value: '1' }];
    expect(getNumpadButtonsForDiscount(buttons, false)).toBe(buttons);
  });
});

describe('order summary key handling', () => {
  // order_summary.js:6-20: non-discount lines delegate; discount lines reset the buffer
  // and only Backspace/Delete act (removing on sale, error on refund).
  test('non-discount selection delegates', () => {
    expect(
      planDiscountLineKeyEdit({
        selectedOrderlineIsDiscountLine: false,
        key: 'Backspace',
        isRefund: false,
      }),
    ).toEqual({ action: 'delegate' });
  });

  test('digit keys on a discount line are ignored', () => {
    expect(
      planDiscountLineKeyEdit({
        selectedOrderlineIsDiscountLine: true,
        key: '5',
        isRefund: false,
      }),
    ).toEqual({ action: 'ignore' });
  });

  test('Backspace/Delete removes a sale discount line and returns to quantity mode', () => {
    expect(
      planDiscountLineKeyEdit({
        selectedOrderlineIsDiscountLine: true,
        key: 'Backspace',
        isRefund: false,
      }),
    ).toEqual({ action: 'remove', numpadMode: 'quantity' });
    expect(
      planDiscountLineKeyEdit({
        selectedOrderlineIsDiscountLine: true,
        key: 'Delete',
        isRefund: false,
      }),
    ).toEqual({ action: 'remove', numpadMode: 'quantity' });
  });

  test('Backspace/Delete on a refund discount line raises the edit error', () => {
    expect(
      planDiscountLineKeyEdit({
        selectedOrderlineIsDiscountLine: true,
        key: 'Backspace',
        isRefund: true,
      }),
    ).toEqual({ action: 'error' });
  });
});

describe('ticket screen guards', () => {
  // ticket_screen.js:24-32: editing a selected discount line is refused.
  test('isDiscountLineSelection finds the selected line and its discount flag', () => {
    const lines = [
      { id: 1, isDiscountLine: false },
      { id: 2, isDiscountLine: true },
    ];
    expect(isDiscountLineSelection(lines, 2)).toBe(true);
    expect(isDiscountLineSelection(lines, 1)).toBe(false);
    expect(isDiscountLineSelection(lines, 99)).toBe(false);
  });

  // ticket_screen.js:34-45: finalized + selected + discount product click is refused.
  test('shouldBlockFinalizedDiscountLineClick requires all three conditions', () => {
    const base = {
      finalized: true,
      selectedOrderlineId: 4,
      orderlineId: 4,
      productId: 50,
      discountProductId: 50,
    };
    expect(shouldBlockFinalizedDiscountLineClick(base)).toBe(true);
    expect(shouldBlockFinalizedDiscountLineClick({ ...base, finalized: false })).toBe(false);
    expect(shouldBlockFinalizedDiscountLineClick({ ...base, selectedOrderlineId: 5 })).toBe(false);
    expect(shouldBlockFinalizedDiscountLineClick({ ...base, productId: 51 })).toBe(false);
    expect(shouldBlockFinalizedDiscountLineClick({ ...base, discountProductId: null })).toBe(false);
  });

  // ticket_screen.js:8-20: refund carries the discount when the refunded order had one.
  test('refundDiscountPlan copies value and type only with lines and a destination', () => {
    expect(refundDiscountPlan(2, true, { value: 25, type: 'percent' })).toEqual({
      value: 25,
      type: 'percent',
    });
    expect(refundDiscountPlan(0, true, { value: 25, type: 'percent' })).toBeNull();
    expect(refundDiscountPlan(null, true, { value: 25, type: 'percent' })).toBeNull();
    expect(refundDiscountPlan(1, false, { value: 25, type: 'percent' })).toBeNull();
  });

  test('discount line edit error payload', () => {
    expect(DISCOUNT_LINE_EDIT_ERROR).toEqual({
      title: 'Oh snap !',
      body: 'You cannot edit a discount line.',
    });
  });
});
