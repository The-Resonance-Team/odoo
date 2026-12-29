// Port of the floor-plan geometry helpers
// (odoo-old/addons/pos_restaurant/static/src/app/services/floor_plan/utils/utils.js,
// bounds_calculator.js and operations/{move,resize,rotation,keydown-move}.js).
// Everything takes plain numbers: DOM elements, stores and event objects stay
// with the caller.

export function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function normDeg(deg = 0): number {
  return ((deg % 360) + 360) % 360;
}

export interface Point {
  x: number;
  y: number;
}

export interface Position {
  left: number;
  top: number;
}

/**
 * Lightweight 2D affine transformation matrix
 * [ a  c  tx ]
 * [ b  d  ty ]
 * [ 0  0  1  ].
 */
export class Matrix2D {
  a = 1;
  b = 0;
  c = 0;
  d = 1;
  tx = 0;
  ty = 0;

  reset(): this {
    this.a = 1;
    this.b = 0;
    this.c = 0;
    this.d = 1;
    this.tx = 0;
    this.ty = 0;
    return this;
  }

  translate(x: number, y: number): this {
    this.tx += this.a * x + this.c * y;
    this.ty += this.b * x + this.d * y;
    return this;
  }

  rotate(degrees: number): this {
    const rad = toRad(degrees);
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    const a = this.a;
    const b = this.b;
    const c = this.c;
    const d = this.d;

    this.a = a * cos + c * sin;
    this.b = b * cos + d * sin;
    this.c = c * cos - a * sin;
    this.d = d * cos - b * sin;

    return this;
  }

  scale(sx: number, sy = sx): this {
    this.a *= sx;
    this.b *= sx;
    this.c *= sy;
    this.d *= sy;
    return this;
  }

  transformPoint(x: number, y: number): Point {
    return {
      x: this.a * x + this.c * y + this.tx,
      y: this.b * x + this.d * y + this.ty,
    };
  }

  transformPointInto(x: number, y: number, out: Point): void {
    Object.assign(out, this.transformPoint(x, y));
  }
}

export interface BoundsCorners {
  topLeft: Point;
  topRight: Point;
  bottomRight: Point;
  bottomLeft: Point;
}

export interface Bounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  corners?: BoundsCorners;
}

export interface TransformElement {
  left: number;
  top: number;
  width: number;
  height: number;
  rotation?: number;
  scale?: number;
  isLine?: boolean;
}

const _matrix = new Matrix2D();
const _p0: Point = { x: 0, y: 0 };
const _p1: Point = { x: 0, y: 0 };
const _p2: Point = { x: 0, y: 0 };
const _p3: Point = { x: 0, y: 0 };

function setBounds(bounds: Bounds, left: number, top: number, right: number, bottom: number): void {
  bounds.left = left;
  bounds.right = right;
  bounds.top = top;
  bounds.bottom = bottom;
  bounds.width = right - left;
  bounds.height = bottom - top;
  bounds.centerX = left + bounds.width / 2;
  bounds.centerY = top + bounds.height / 2;
}

function emptyBounds(): Bounds {
  return {
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    width: 0,
    height: 0,
    centerX: 0,
    centerY: 0,
  };
}

/** Calculate an element's axis-aligned bounds from its transform data. */
export function calculateBoundsFromTransform(
  element: TransformElement,
  outBounds: Bounds | null = null,
): Bounds {
  const { left, top, width, height, rotation = 0, scale = 1, isLine } = element;

  const bounds = outBounds || emptyBounds();

  // Fast path for non-rotated, non-scaled rectangles
  if (rotation === 0 && scale === 1) {
    setBounds(bounds, left, top, left + width, top + height);
    // For non-rotated elements, round corners to whole pixels to avoid sub-pixel gaps
    bounds.corners = {
      topLeft: { x: Math.round(left), y: Math.round(top) },
      topRight: { x: Math.round(left + width), y: Math.round(top) },
      bottomRight: { x: Math.round(left + width), y: Math.round(top + height) },
      bottomLeft: { x: Math.round(left), y: Math.round(top + height) },
    };
    return bounds;
  }

  const matrix = _matrix.reset();

  // Apply transformations in the correct order
  if (isLine) {
    // Lines rotate around left-center origin (transform-origin: left center)
    matrix.translate(left, top + height / 2);
    matrix.rotate(rotation);
    matrix.translate(0, -height / 2);
  } else {
    // Other shapes rotate around center (transform-origin: center center)
    matrix.translate(left + width / 2, top + height / 2);
    matrix.rotate(rotation);
    if (scale !== 1) {
      matrix.scale(scale, scale);
    }
    matrix.translate(-width / 2, -height / 2);
  }

  matrix.transformPointInto(0, 0, _p0);
  matrix.transformPointInto(width, 0, _p1);
  matrix.transformPointInto(width, height, _p2);
  matrix.transformPointInto(0, height, _p3);

  let minX = _p0.x;
  let maxX = _p0.x;
  let minY = _p0.y;
  let maxY = _p0.y;

  for (const point of [_p1, _p2, _p3]) {
    if (point.x < minX) {
      minX = point.x;
    } else if (point.x > maxX) {
      maxX = point.x;
    }
    if (point.y < minY) {
      minY = point.y;
    } else if (point.y > maxY) {
      maxY = point.y;
    }
  }

  setBounds(bounds, minX, minY, maxX, maxY);

  // Round transformed corner points to whole pixels to avoid sub-pixel gaps when snapping
  bounds.corners = {
    topLeft: { x: Math.round(_p0.x), y: Math.round(_p0.y) },
    topRight: { x: Math.round(_p1.x), y: Math.round(_p1.y) },
    bottomRight: { x: Math.round(_p2.x), y: Math.round(_p2.y) },
    bottomLeft: { x: Math.round(_p3.x), y: Math.round(_p3.y) },
  };

  return bounds;
}
