import { describe, expect, test } from 'bun:test';

import {
  distanceToBorder,
  isClickOnBorder,
  isPointInsideShape,
  transformPointToLocal,
} from '../index';

// Odoo source: floor_plan_editor/utils/border_detection.js of pos_restaurant.

describe('transformPointToLocal', () => {
  test('subtracts the shape center', () => {
    expect(transformPointToLocal(110, 130, { x: 100, y: 100 })).toEqual({ x: 10, y: 30 });
  });

  test('divides by the scale then unrotates', () => {
    const local = transformPointToLocal(102, 100, { x: 100, y: 100, rotation: 90, scale: 2 });
    expect(local.x).toBeCloseTo(0, 12);
    expect(local.y).toBeCloseTo(-1, 12);
  });
});

describe('isPointInsideShape', () => {
  test('rectangle', () => {
    const config = { width: 100, height: 100, borderRadius: 0 };
    expect(isPointInsideShape(0, 0, config)).toBe(true);
    expect(isPointInsideShape(50, 50, config)).toBe(true);
    expect(isPointInsideShape(60, 0, config)).toBe(false);
  });

  test('circle when width equals height and radius is maximal', () => {
    const config = { width: 100, height: 100, borderRadius: 50 };
    expect(isPointInsideShape(40, 0, config)).toBe(true);
    expect(isPointInsideShape(51, 0, config)).toBe(false);
  });

  test('rounded rectangle corners', () => {
    const config = { width: 100, height: 100, borderRadius: 10 };
    expect(isPointInsideShape(45, 45, config)).toBe(true);
    expect(isPointInsideShape(49, 49, config)).toBe(false);
    expect(isPointInsideShape(0, 49, config)).toBe(true);
  });

  test('border radius is clamped to half the shortest side', () => {
    const config = { width: 100, height: 50, borderRadius: 80 };
    expect(isPointInsideShape(0, 25, config)).toBe(true);
    expect(isPointInsideShape(0, 26, config)).toBe(false);
  });
});

describe('distanceToBorder', () => {
  test('rectangle: distance to the nearest edge', () => {
    const config = { width: 100, height: 100, borderRadius: 0 };
    expect(distanceToBorder(0, 0, config)).toBe(50);
    expect(distanceToBorder(40, 0, config)).toBe(10);
  });

  test('circle: distance to the circumference', () => {
    const config = { width: 100, height: 100, borderRadius: 50 };
    expect(distanceToBorder(0, 0, config)).toBe(50);
    expect(distanceToBorder(40, 0, config)).toBe(10);
  });

  test('rounded rectangle corner region', () => {
    const config = { width: 100, height: 100, borderRadius: 10 };
    expect(distanceToBorder(49, 49, config)).toBeCloseTo(Math.sqrt(162) - 10, 12);
  });
});

describe('isClickOnBorder', () => {
  const base = { x: 0, y: 0, width: 100, height: 100, borderRadius: 0, borderThickness: 5 };

  test('inside the border ring only', () => {
    expect(isClickOnBorder(49, 0, base)).toBe(true);
    expect(isClickOnBorder(0, 0, base)).toBe(false);
    expect(isClickOnBorder(60, 0, base)).toBe(false);
  });

  test('hidden borders are rejected, corners need one visible touching border', () => {
    const hiddenTop = new Set(['top']);
    expect(isClickOnBorder(0, -49, { ...base, hiddenBordersSet: hiddenTop })).toBe(false);
    expect(isClickOnBorder(49, -49, { ...base, hiddenBordersSet: hiddenTop })).toBe(true);
    // (49, -49) is the top-right corner: hiding top and left still leaves it clickable.
    expect(isClickOnBorder(49, -49, { ...base, hiddenBordersSet: new Set(['top', 'left']) })).toBe(
      true,
    );
    // The top-left corner needs top or left visible.
    expect(isClickOnBorder(-49, -49, { ...base, hiddenBordersSet: new Set(['top', 'left']) })).toBe(
      false,
    );
  });

  test('a rounded shape rejects a click on any hidden border', () => {
    expect(
      isClickOnBorder(0, -49, { ...base, borderRadius: 10, hiddenBordersSet: new Set(['top']) }),
    ).toBe(false);
  });
});
