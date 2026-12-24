// Port of the floor-plan vector and text geometry
// (odoo-old/addons/pos_restaurant/static/src/app/screens/floor_screen/floor_plan_editor/operations/resize.js
// and utils/text.js). DOM measuring stays with the caller.

import { Matrix2D, toRad, type Point, type Position } from './floor-plan-geometry';

export interface FixedTopLeftInput {
  left: number;
  top: number;
  oldWidth: number;
  oldHeight: number;
  newWidth: number;
  newHeight: number;
  rotation?: number;
  scale?: number;
}

/**
 * New left/top of a rotated/scaled element whose dimensions change, keeping
 * the visual top-left corner fixed (floor_plan_editor/utils/text.js).
 */
export function calculatePositionWithFixedTopLeft({
  left,
  top,
  oldWidth,
  oldHeight,
  newWidth,
  newHeight,
  rotation = 0,
  scale = 1,
}: FixedTopLeftInput): Position {
  // Create transformation matrix for the OLD element
  const oldMatrix = new Matrix2D();
  oldMatrix.translate(left + oldWidth / 2, top + oldHeight / 2);
  oldMatrix.rotate(rotation);
  if (scale !== 1) {
    oldMatrix.scale(scale, scale);
  }

  // Get the visual top-left corner position in screen space
  const oldTopLeft = oldMatrix.transformPoint(-oldWidth / 2, -oldHeight / 2);

  const newMatrix = new Matrix2D();
  newMatrix.rotate(rotation);
  if (scale !== 1) {
    newMatrix.scale(scale, scale);
  }

  // Get the rotated/scaled offset from center to top-left for new dimensions
  const newLocalTopLeft = newMatrix.transformPoint(-newWidth / 2, -newHeight / 2);

  const newCenterX = oldTopLeft.x - newLocalTopLeft.x;
  const newCenterY = oldTopLeft.y - newLocalTopLeft.y;
  const newLeft = newCenterX - newWidth / 2;
  const newTop = newCenterY - newHeight / 2;

  return { left: newLeft, top: newTop };
}

/**
 * The anchor point kept fixed while resizing through a handle, in element
 * coordinates (resize.getFixedAnchorInElement).
 */
export function fixedAnchorForHandle(position: string, width: number, height: number): Point {
  switch (position) {
    case 'se':
      return { x: 0, y: 0 };
    case 'sw':
      return { x: width, y: 0 };
    case 'ne':
      return { x: 0, y: height };
    case 'nw':
      return { x: width, y: height };
    case 'e':
      return { x: 0, y: height / 2 };
    case 'w':
      return { x: width, y: height / 2 };
    case 's':
      return { x: width / 2, y: 0 };
    case 'n':
      return { x: width / 2, y: height };
    default:
      return { x: 0, y: 0 };
  }
}

/** Rotate a vector from element space to screen space (resize.js). */
export function rotateVector(x: number, y: number, rotationDeg: number): Point {
  if (rotationDeg === 0) {
    return { x, y };
  }
  const radians = toRad(rotationDeg);
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return { x: cos * x - sin * y, y: sin * x + cos * y };
}

/** Rotate a vector from screen space back to element space (resize.js). */
export function inverseRotateVector(x: number, y: number, rotationDeg: number): Point {
  if (rotationDeg === 0) {
    return { x, y };
  }
  const radians = toRad(rotationDeg);
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return { x: cos * x + sin * y, y: -sin * x + cos * y };
}
