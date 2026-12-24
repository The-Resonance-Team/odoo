// Port of the floor-plan canvas helpers
// (odoo-old/addons/pos_restaurant/static/src/app/screens/floor_screen/floor_plan_editor/operations/move.js
// and rotation.js). Canvas dimensions replace the DOM elements.

import { normDeg, type Bounds, type Position } from './floor-plan-geometry';

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** The smallest part of an element that must stay inside the canvas. */
export const MIN_VISIBLE_SIZE = 50;

/** Keep an element at least MIN_VISIBLE_SIZE inside the canvas. */
export function constrainPositionToCanvas(
  logicalLeft: number,
  logicalTop: number,
  bounds: Bounds,
  canvasWidth: number,
  canvasHeight: number,
): Position {
  const visibleWidth = Math.min(MIN_VISIBLE_SIZE, bounds.width);
  const visibleHeight = Math.min(MIN_VISIBLE_SIZE, bounds.height);

  const minBoundLeft = -(bounds.width - visibleWidth);
  const maxBoundLeft = canvasWidth - visibleWidth;
  const minBoundTop = -(bounds.height - visibleHeight);
  const maxBoundTop = canvasHeight - visibleHeight;

  const constrainedBoundLeft = clamp(bounds.left, minBoundLeft, maxBoundLeft);
  const constrainedBoundTop = clamp(bounds.top, minBoundTop, maxBoundTop);

  // Calculate the adjustment needed for the logical position
  const deltaLeft = constrainedBoundLeft - bounds.left;
  const deltaTop = constrainedBoundTop - bounds.top;

  return {
    left: logicalLeft + deltaLeft,
    top: logicalTop + deltaTop,
  };
}

/** Auto-scroll zone and speed of the floor-plan editor (move.js). */
export const SCROLL_ZONE = 20;
export const MAX_SCROLL_SPEED = 5;

/** Target scroll speed when the pointer nears the container edge. */
export function calculateAutoScroll(
  pointerPos: number,
  min: number,
  max: number,
  currentScroll: number,
  maxScroll: number,
): number {
  const distFromStart = pointerPos - min;
  const distFromEnd = max - pointerPos;

  let targetSpeed = 0;

  if (distFromStart < SCROLL_ZONE && currentScroll > 0) {
    targetSpeed = -MAX_SCROLL_SPEED;
  } else if (distFromEnd < SCROLL_ZONE && currentScroll < maxScroll) {
    targetSpeed = MAX_SCROLL_SPEED;
  }

  return targetSpeed;
}

/** Padding added to the canvas when an element is dragged past its edge. */
export const EXPAND_PAD = 5;

export interface BoardSize {
  width: number;
  height: number;
  changed: boolean;
}

/** Grow the board so a dragged element stays reachable (move.expandBoard). */
export function expandBoardSize(
  width: number,
  height: number,
  requiredRight: number,
  requiredBottom: number,
): BoardSize {
  let boardWidth = width;
  let boardHeight = height;
  let changed = false;

  if (requiredRight + EXPAND_PAD > boardWidth) {
    boardWidth = Math.ceil(requiredRight + EXPAND_PAD);
    changed = true;
  }

  if (requiredBottom + EXPAND_PAD > boardHeight) {
    boardHeight = Math.ceil(requiredBottom + EXPAND_PAD);
    changed = true;
  }

  return { width: boardWidth, height: boardHeight, changed };
}

/** Snap an angle to the nearest SNAP_ANGLE multiple within a threshold. */
export function snapRotationAngle(degrees: number, threshold = 5, snapAngle = 45): number {
  const normalized = normDeg(degrees);
  const nearestSnapAngle = Math.round(normalized / snapAngle) * snapAngle;
  const distance = Math.abs(normalized - nearestSnapAngle);
  if (distance <= threshold) {
    return nearestSnapAngle;
  }
  return normalized;
}
