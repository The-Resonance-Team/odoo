import { describe, expect, test } from 'bun:test';

import {
  calculateAutoScroll,
  calculateBoundsFromTransform,
  calculatePositionWithFixedTopLeft,
  constrainPositionToCanvas,
  expandBoardSize,
  fixedAnchorForHandle,
  inverseRotateVector,
  Matrix2D,
  normDeg,
  rotateVector,
  snapRotationAngle,
  toDeg,
  toRad,
} from '../index';

// Odoo sources: static/src/app/services/floor_plan/utils/{utils,bounds_calculator}.js
// and operations/{move,resize,rotation}.js of pos_restaurant.

describe('angles', () => {
  test('toRad and toDeg round-trip', () => {
    expect(toRad(180)).toBeCloseTo(Math.PI, 12);
    expect(toDeg(Math.PI / 2)).toBeCloseTo(90, 12);
  });

  test('normDeg wraps into 0..360', () => {
    expect(normDeg(0)).toBe(0);
    expect(normDeg(370)).toBe(10);
    expect(normDeg(-10)).toBe(350);
    expect(normDeg()).toBe(0);
  });
});

describe('Matrix2D', () => {
  test('translate, rotate and scale compose in call order', () => {
    const matrix = new Matrix2D();
    matrix.translate(10, 20).rotate(90).translate(5, 0);
    const point = matrix.transformPoint(0, 0);
    expect(point.x).toBeCloseTo(10, 12);
    expect(point.y).toBeCloseTo(25, 12);
  });

  test('reset restores the identity', () => {
    const matrix = new Matrix2D().translate(3, 4).rotate(45);
    matrix.reset();
    expect(matrix.transformPoint(7, 8)).toEqual({ x: 7, y: 8 });
  });

  test('scale defaults to uniform', () => {
    const matrix = new Matrix2D().scale(2);
    expect(matrix.transformPoint(3, 4)).toEqual({ x: 6, y: 8 });
  });
});

describe('calculateBoundsFromTransform', () => {
  test('unrotated element: bounds and rounded corners', () => {
    const bounds = calculateBoundsFromTransform({ left: 10, top: 20, width: 100, height: 50 });
    expect(bounds).toMatchObject({
      left: 10,
      right: 110,
      top: 20,
      bottom: 70,
      width: 100,
      height: 50,
      centerX: 60,
      centerY: 45,
    });
    expect(bounds.corners).toEqual({
      topLeft: { x: 10, y: 20 },
      topRight: { x: 110, y: 20 },
      bottomRight: { x: 110, y: 70 },
      bottomLeft: { x: 10, y: 70 },
    });
  });

  test('90-degree rotation swaps the axis-aligned width and height', () => {
    const bounds = calculateBoundsFromTransform({
      left: 10,
      top: 20,
      width: 100,
      height: 50,
      rotation: 90,
    });
    expect(bounds.left).toBeCloseTo(35, 12);
    expect(bounds.right).toBeCloseTo(85, 12);
    expect(bounds.top).toBeCloseTo(-5, 12);
    expect(bounds.bottom).toBeCloseTo(95, 12);
    expect(bounds.width).toBeCloseTo(50, 12);
    expect(bounds.height).toBeCloseTo(100, 12);
  });

  test('lines rotate around their left-center origin', () => {
    const bounds = calculateBoundsFromTransform({
      left: 10,
      top: 20,
      width: 100,
      height: 10,
      rotation: 90,
      isLine: true,
    });
    expect(bounds.left).toBeCloseTo(5, 12);
    expect(bounds.right).toBeCloseTo(15, 12);
    expect(bounds.top).toBeCloseTo(25, 12);
    expect(bounds.bottom).toBeCloseTo(125, 12);
    expect(bounds.width).toBeCloseTo(10, 12);
    expect(bounds.height).toBeCloseTo(100, 12);
  });

  test('scale grows around the center', () => {
    const bounds = calculateBoundsFromTransform({
      left: 10,
      top: 20,
      width: 100,
      height: 50,
      scale: 2,
    });
    expect(bounds.left).toBeCloseTo(-40, 12);
    expect(bounds.right).toBeCloseTo(160, 12);
    expect(bounds.top).toBeCloseTo(-5, 12);
    expect(bounds.bottom).toBeCloseTo(95, 12);
    expect(bounds.centerX).toBeCloseTo(60, 12);
    expect(bounds.centerY).toBeCloseTo(45, 12);
  });

  test('an output bounds object is reused', () => {
    const out = {
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
      width: 0,
      height: 0,
      centerX: 0,
      centerY: 0,
    };
    const result = calculateBoundsFromTransform({ left: 1, top: 2, width: 3, height: 4 }, out);
    expect(result).toBe(out);
    expect(out.right).toBe(4);
  });
});

describe('constrainPositionToCanvas', () => {
  const canvasWidth = 500;
  const canvasHeight = 400;

  test('keeps at least 50px of the element inside the canvas', () => {
    const bounds = {
      left: -60,
      top: 10,
      width: 100,
      height: 50,
      right: 40,
      bottom: 60,
      centerX: 0,
      centerY: 35,
    };
    expect(constrainPositionToCanvas(100, 100, bounds, canvasWidth, canvasHeight)).toEqual({
      left: 110,
      top: 100,
    });
  });

  test('constrains the right and bottom edges too', () => {
    const bounds = {
      left: 480,
      top: 390,
      width: 100,
      height: 50,
      right: 580,
      bottom: 440,
      centerX: 530,
      centerY: 415,
    };
    expect(constrainPositionToCanvas(480, 390, bounds, canvasWidth, canvasHeight)).toEqual({
      left: 450,
      top: 350,
    });
  });

  test('an element smaller than 50px is kept fully visible', () => {
    const bounds = {
      left: 0,
      top: 0,
      width: 20,
      height: 10,
      right: 20,
      bottom: 10,
      centerX: 10,
      centerY: 5,
    };
    const result = constrainPositionToCanvas(0, 0, bounds, canvasWidth, canvasHeight);
    expect(result).toEqual({ left: 0, top: 0 });
  });
});

describe('calculateAutoScroll', () => {
  test('scrolls up near the start and down near the end only when possible', () => {
    expect(calculateAutoScroll(5, 0, 600, 100, 500)).toBe(-5);
    expect(calculateAutoScroll(595, 0, 600, 100, 500)).toBe(5);
    expect(calculateAutoScroll(300, 0, 600, 100, 500)).toBe(0);
    // At the start there is nothing to scroll up to.
    expect(calculateAutoScroll(5, 0, 600, 0, 500)).toBe(0);
    // At the end there is nothing to scroll down to.
    expect(calculateAutoScroll(595, 0, 600, 500, 500)).toBe(0);
  });
});

describe('expandBoardSize', () => {
  test('grows the board by the required edge plus 5px padding', () => {
    expect(expandBoardSize(300, 200, 296, 190)).toEqual({ width: 301, height: 200, changed: true });
    expect(expandBoardSize(300, 200, 100, 100)).toEqual({
      width: 300,
      height: 200,
      changed: false,
    });
  });
});

describe('snapRotationAngle', () => {
  test('snaps to the nearest 45 degrees within 5 degrees', () => {
    expect(snapRotationAngle(43)).toBe(45);
    expect(snapRotationAngle(38)).toBe(38);
    expect(snapRotationAngle(358)).toBe(360);
    expect(snapRotationAngle(400)).toBe(45);
    expect(snapRotationAngle(10, 5, 90)).toBe(10);
    expect(snapRotationAngle(85, 5, 90)).toBe(90);
  });
});

describe('calculatePositionWithFixedTopLeft', () => {
  test('unrotated element keeps its top-left corner', () => {
    expect(
      calculatePositionWithFixedTopLeft({
        left: 10,
        top: 20,
        oldWidth: 100,
        oldHeight: 50,
        newWidth: 120,
        newHeight: 60,
      }),
    ).toEqual({ left: 10, top: 20 });
  });

  test('rotated element shifts so the visual top-left corner stays fixed', () => {
    const result = calculatePositionWithFixedTopLeft({
      left: 10,
      top: 20,
      oldWidth: 100,
      oldHeight: 50,
      newWidth: 120,
      newHeight: 60,
      rotation: 90,
    });
    expect(result.left).toBeCloseTo(-5, 12);
    expect(result.top).toBeCloseTo(25, 12);
  });
});

describe('fixedAnchorForHandle', () => {
  test('the opposite corner or edge midpoint stays fixed', () => {
    expect(fixedAnchorForHandle('se', 100, 50)).toEqual({ x: 0, y: 0 });
    expect(fixedAnchorForHandle('nw', 100, 50)).toEqual({ x: 100, y: 50 });
    expect(fixedAnchorForHandle('e', 100, 50)).toEqual({ x: 0, y: 25 });
    expect(fixedAnchorForHandle('n', 100, 50)).toEqual({ x: 50, y: 50 });
    expect(fixedAnchorForHandle('unknown', 100, 50)).toEqual({ x: 0, y: 0 });
  });
});

describe('vector rotation', () => {
  test('rotates to screen space and back', () => {
    const screen = rotateVector(10, 0, 90);
    expect(screen.x).toBeCloseTo(0, 12);
    expect(screen.y).toBeCloseTo(10, 12);
    const back = inverseRotateVector(screen.x, screen.y, 90);
    expect(back.x).toBeCloseTo(10, 12);
    expect(back.y).toBeCloseTo(0, 12);
  });

  test('zero rotation is the identity', () => {
    expect(rotateVector(3, 4, 0)).toEqual({ x: 3, y: 4 });
    expect(inverseRotateVector(3, 4, 0)).toEqual({ x: 3, y: 4 });
  });
});
