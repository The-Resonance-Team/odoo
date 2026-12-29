// Pure port of the perspective helpers.
// Source: odoo-old/addons/html_editor/static/src/utils/perspective_utils.js
// (commit 67611077d3ee). getElementHoveredEdge needs the DOM and is not
// ported.

export type Matrix3 = [
  [number, number, number],
  [number, number, number],
  [number, number, number],
];
export type Point2 = [number, number];

/** Transform a 2D point with a projective transformation matrix. */
export function transform([[a, b, c], [d, e, f], [g, h, i]]: Matrix3, [x, y]: Point2): Point2 {
  const z = g * x + h * y + i;
  return [(a * x + b * y + c) / z, (d * x + e * y + f) / z];
}

/** Inverse of an invertible 3x3 matrix. */
export function invert([[a, b, c], [d, e, f], [g, h, i]]: Matrix3): Matrix3 {
  const determinant = a * e * i - a * f * h - b * d * i + b * f * g + c * d * h - c * e * g;
  return [
    [(e * i - h * f) / determinant, (h * c - b * i) / determinant, (b * f - e * c) / determinant],
    [(g * f - d * i) / determinant, (a * i - g * c) / determinant, (d * c - a * f) / determinant],
    [(d * h - g * e) / determinant, (g * b - a * h) / determinant, (a * e - d * b) / determinant],
  ];
}

/** Multiply two 3x3 matrices. */
export function multiply(a: Matrix3, b: Matrix3): Matrix3 {
  const [[a0, a1, a2], [a3, a4, a5], [a6, a7, a8]] = a;
  const [[b0, b1, b2], [b3, b4, b5], [b6, b7, b8]] = b;
  return [
    [a0 * b0 + a1 * b3 + a2 * b6, a0 * b1 + a1 * b4 + a2 * b7, a0 * b2 + a1 * b5 + a2 * b8],
    [a3 * b0 + a4 * b3 + a5 * b6, a3 * b1 + a4 * b4 + a5 * b7, a3 * b2 + a4 * b5 + a5 * b8],
    [a6 * b0 + a7 * b3 + a8 * b6, a6 * b1 + a7 * b4 + a8 * b7, a6 * b2 + a7 * b5 + a8 * b8],
  ];
}

/** Projective transformation mapping a width x height rectangle to a quadrilateral. */
export function getProjective(
  width: number,
  height: number,
  [[x0, y0], [x1, y1], [x2, y2], [x3, y3]]: [Point2, Point2, Point2, Point2],
): Matrix3 {
  const denominator = x3 * (y1 - y2) + x1 * (y2 - y3) + x2 * (y3 - y1);
  const a = (x0 * (y2 - y3) + x2 * (y3 - y0) + x3 * (y0 - y2)) / denominator;
  const b = (x0 * (y3 - y1) + x3 * (y1 - y0) + x1 * (y0 - y3)) / denominator;
  const c = (x0 * (y1 - y2) + x1 * (y2 - y0) + x2 * (y0 - y1)) / denominator;
  const reverse = invert([
    [width, -width, 0],
    [0, -height, height],
    [1, -1, 1],
  ]);
  const forward: Matrix3 = [
    [a * x1, b * x2, c * x3],
    [a * y1, b * y2, c * y3],
    [a, b, c],
  ];
  return multiply(forward, reverse);
}

/** Affine approximation of a projective transformation on a triangle. */
export function getAffineApproximation(
  projective: Matrix3,
  [[x0, y0], [x1, y1], [x2, y2]]: [Point2, Point2, Point2],
): Matrix3 {
  const a = transform(projective, [x0, y0]);
  const b = transform(projective, [x1, y1]);
  const c = transform(projective, [x2, y2]);
  return multiply(
    [
      [a[0], b[0], c[0]],
      [a[1], b[1], c[1]],
      [1, 1, 1],
    ],
    invert([
      [x0, x1, x2],
      [y0, y1, y2],
      [1, 1, 1],
    ]),
  );
}
