import { describe, expect, test } from 'bun:test';

import { findSnaps, isElementVisible, resolveSnaps, SNAP_THRESHOLD } from '../index';
import type { Bounds, SnapTarget } from '../index';

// Odoo sources: floor_plan_editor/utils/snapping.js and operations/move.js.

const bounds = (left: number, top: number, width: number, height: number): Bounds => ({
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
  centerX: left + width / 2,
  centerY: top + height / 2,
});

describe('findSnaps', () => {
  const movingBounds = bounds(0, 0, 100, 50);
  const target: SnapTarget = { uuid: 'target', isTable: true, bounds: bounds(103, 52, 100, 50) };

  test('default threshold', () => {
    expect(SNAP_THRESHOLD).toBe(5);
  });

  test('matches near edges on both axes', () => {
    const { xSnaps, ySnaps } = findSnaps({ uuid: 'moving', isTable: true }, movingBounds, [target]);
    expect(xSnaps).toHaveLength(1);
    expect(xSnaps[0]).toMatchObject({ distance: 3, movingValue: 100, targetValue: 103 });
    expect(ySnaps).toHaveLength(1);
    expect(ySnaps[0]).toMatchObject({ distance: 2, movingValue: 50, targetValue: 52 });
  });

  test('skips itself and elements of the other kind', () => {
    expect(
      findSnaps({ uuid: 'target', isTable: true }, movingBounds, [target]).xSnaps,
    ).toHaveLength(0);
    expect(
      findSnaps({ uuid: 'moving', isTable: false }, movingBounds, [target]).xSnaps,
    ).toHaveLength(0);
  });

  test('text elements snap by center only', () => {
    const rotatedTarget: SnapTarget = {
      uuid: 'rotated',
      isTable: false,
      rotation: 45,
      bounds: {
        ...bounds(0, 0, 100, 100),
        centerX: 55,
        corners: {
          topLeft: { x: 10, y: 0 },
          topRight: { x: 90, y: 0 },
          bottomRight: { x: 80, y: 100 },
          bottomLeft: { x: 20, y: 100 },
        },
      },
    };
    const movingTextBounds = { ...bounds(0, 500, 100, 20), centerX: 50, centerY: 510 };
    // The text center does not match any target value.
    expect(
      findSnaps({ uuid: 'text', isText: true }, movingTextBounds, [rotatedTarget]).xSnaps,
    ).toHaveLength(0);
    // A non-text element also snaps its left edge to the rotated target's corner.
    const movingRect = { ...bounds(10, 500, 100, 20), centerX: 60 };
    const { xSnaps } = findSnaps({ uuid: 'rect' }, movingRect, [rotatedTarget]);
    expect(xSnaps.some((snap) => snap.targetValue === 10 && snap.movingValue === 10)).toBe(true);
  });

  test('only distances strictly below the threshold', () => {
    const atThreshold = { ...target, bounds: bounds(95, 0, 100, 50) };
    // moving right edge 100 vs target left 95 -> distance 5, not < 5
    const { xSnaps } = findSnaps({ uuid: 'moving', isTable: true }, movingBounds, [atThreshold]);
    expect(xSnaps).toHaveLength(0);
    const justBelow = { ...target, bounds: bounds(96, 0, 100, 50) };
    expect(
      findSnaps({ uuid: 'moving', isTable: true }, movingBounds, [justBelow]).xSnaps,
    ).toHaveLength(1);
  });
});

describe('resolveSnaps', () => {
  const targetBounds = bounds(0, 0, 10, 10);

  test('applies the closest snap per axis and collects tied guides', () => {
    const result = resolveSnaps(
      [
        { distance: 4, movingValue: 20, targetValue: 24, targetBounds },
        { distance: 4, movingValue: 30, targetValue: 34, targetBounds },
        { distance: 9, movingValue: 50, targetValue: 59, targetBounds },
      ],
      [{ distance: 2, movingValue: 5, targetValue: 3, targetBounds }],
      100,
      200,
    );
    expect(result.left).toBe(104);
    expect(result.top).toBe(198);
    expect(result.xGuides).toEqual([
      { value: 24, targetBounds },
      { value: 34, targetBounds },
    ]);
    expect(result.yGuides).toEqual([{ value: 3, targetBounds }]);
  });

  test('no candidates leaves the position untouched', () => {
    expect(resolveSnaps([], [], 12, 34)).toEqual({
      left: 12,
      top: 34,
      xGuides: [],
      yGuides: [],
    });
  });
});

describe('isElementVisible', () => {
  const element = bounds(10, 10, 30, 30);

  test('intersects the visible scroll area', () => {
    expect(
      isElementVisible(element, { width: 100, height: 100, scrollLeft: 0, scrollTop: 0 }),
    ).toBe(true);
    expect(
      isElementVisible(element, { width: 100, height: 100, scrollLeft: 20, scrollTop: 20 }),
    ).toBe(true);
    expect(
      isElementVisible(element, { width: 100, height: 100, scrollLeft: 41, scrollTop: 0 }),
    ).toBe(false);
    expect(
      isElementVisible(element, { width: 100, height: 100, scrollLeft: 0, scrollTop: 41 }),
    ).toBe(false);
  });

  test('touching edges count as visible', () => {
    expect(
      isElementVisible(element, { width: 100, height: 100, scrollLeft: 40, scrollTop: 40 }),
    ).toBe(true);
  });
});
