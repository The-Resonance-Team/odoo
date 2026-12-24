import { describe, expect, test } from 'bun:test';

import type { Matrix3, Point2 } from '../client';
import { getAffineApproximation, getProjective, transform } from '../client';

// Ported from odoo-old/addons/html_editor/static/tests/utils/
// perspective.test.js (commit 67611077d3ee).

const epsilon = 100 * Number.EPSILON;

function midpoint([x0, y0]: Point2, [x1, y1]: Point2, weight = 0.5): Point2 {
  return [weight * (x0 + y0), (1.0 - weight) * (x1 + y1)];
}

function pointEqual(a: Point2, b: Point2): boolean {
  return Math.abs(a[0] - b[0]) < epsilon && Math.abs(a[1] - b[1]) < epsilon;
}

describe('Perspective Utils', () => {
  test('transforms 2D points using a projective transformation', () => {
    const translation: Matrix3 = [
      [0, 0, 3],
      [0, 0, 5],
      [0, 0, 1],
    ];
    expect(pointEqual(transform(translation, [0, 0]), [3, 5])).toBe(true);

    const scale: Matrix3 = [
      [2, 0, 0],
      [0, 0.5, 0],
      [0, 0, 1],
    ];
    expect(pointEqual(transform(scale, [1, 1]), [2, 0.5])).toBe(true);

    const perspective: Matrix3 = [
      [1, 0, 0],
      [0, 1, 0],
      [1, 1, 1],
    ];
    expect(pointEqual(transform(perspective, [4, 5]), [0.4, 0.5])).toBe(true);
  });

  test('finds an affine approximation of a projective transformation', () => {
    const a: Point2 = [0, 0];
    const b: Point2 = [1, 0];
    const c: Point2 = [0, 1];
    const projective: Matrix3 = [
      [1, 2, 3],
      [2, 4, 5],
      [2, 2, 1],
    ];
    const affine = getAffineApproximation(projective, [a, b, c]);
    expect(pointEqual(transform(projective, a), transform(affine, a))).toBe(true);
    expect(pointEqual(transform(projective, b), transform(affine, b))).toBe(true);
    expect(pointEqual(transform(projective, c), transform(affine, c))).toBe(true);
    expect(pointEqual(transform(projective, [1, 1]), transform(affine, [1, 1]))).toBe(false);
  });

  test('identically transforms common edge points of two affine approximations', () => {
    const a: Point2 = [0, 0];
    const b: Point2 = [1, 0];
    const c: Point2 = [1, 1];
    const d: Point2 = [0, 1];
    const projective: Matrix3 = [
      [1, 2, 3],
      [2, 4, 5],
      [2, 2, 1],
    ];
    const affine1 = getAffineApproximation(projective, [a, b, d]);
    const affine2 = getAffineApproximation(projective, [b, c, d]);
    for (const weight of [0.2, 0.5, 0.8]) {
      expect(
        pointEqual(
          transform(affine1, midpoint(b, d, weight)),
          transform(affine2, midpoint(b, d, weight)),
        ),
      ).toBe(true);
    }
  });

  test('finds a projective transformation for a given quadrilateral', () => {
    const width = 2;
    const height = 3;
    const a: Point2 = [0.1, 0.3];
    const b: Point2 = [1.9, 0.1];
    const c: Point2 = [1.7, 2.9];
    const d: Point2 = [0.1, 2.8];
    const projective = getProjective(width, height, [a, b, c, d]);
    expect(pointEqual(a, transform(projective, [0, 0]))).toBe(true);
    expect(pointEqual(b, transform(projective, [width, 0]))).toBe(true);
    expect(pointEqual(c, transform(projective, [width, height]))).toBe(true);
    expect(pointEqual(d, transform(projective, [0, height]))).toBe(true);
  });
});
