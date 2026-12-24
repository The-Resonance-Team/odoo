// Port of the floor-plan snapping engine
// (odoo-old/addons/pos_restaurant/static/src/app/screens/floor_screen/floor_plan_editor/utils/snapping.js
// and the snap-resolution part of operations/move.js). The DOM, the store and
// the guide elements are removed: elements are plain bounds, and visibility is
// a separate predicate the caller applies to targets.

import type { Bounds } from './floor-plan-geometry';

export const SNAP_THRESHOLD = 5;

export interface SnapMovingElement {
  uuid: string;
  isText?: boolean;
  isTable?: boolean;
  rotation?: number;
}

export interface SnapTarget {
  uuid: string;
  isText?: boolean;
  isTable?: boolean;
  rotation?: number;
  bounds: Bounds;
}

export interface SnapCandidate {
  distance: number;
  movingValue: number;
  targetValue: number;
  targetBounds: Bounds;
}

export interface SnapResult {
  xSnaps: SnapCandidate[];
  ySnaps: SnapCandidate[];
}

function cornerAndCenterX(bounds: Bounds, rotated: boolean): number[] {
  const c = bounds.corners;
  return rotated && c
    ? [c.topLeft.x, c.topRight.x, c.bottomLeft.x, c.bottomRight.x, bounds.centerX]
    : [bounds.left, bounds.right, bounds.centerX];
}

function cornerAndCenterY(bounds: Bounds, rotated: boolean): number[] {
  const c = bounds.corners;
  return rotated && c
    ? [c.topLeft.y, c.topRight.y, c.bottomLeft.y, c.bottomRight.y, bounds.centerY]
    : [bounds.top, bounds.bottom, bounds.centerY];
}

/**
 * All x/y snap candidates between the moving element and the target elements.
 * Targets must already be filtered for visibility; elements of a different
 * kind (table vs decor) never snap to each other, and the moving element
 * itself is skipped.
 */
export function findSnaps(
  moving: SnapMovingElement,
  movingBounds: Bounds,
  targets: readonly SnapTarget[],
  threshold = SNAP_THRESHOLD,
): SnapResult {
  const xSnaps: SnapCandidate[] = [];
  const ySnaps: SnapCandidate[] = [];

  // Text elements only snap by center
  const movingIsText = moving.isText;
  let movingXValues: number[];
  let movingYValues: number[];

  if (movingIsText) {
    movingXValues = [movingBounds.centerX];
    movingYValues = [movingBounds.centerY];
  } else {
    const movingRotated = !!moving.rotation && moving.rotation % 360 !== 0;
    movingXValues = cornerAndCenterX(movingBounds, movingRotated);
    movingYValues = cornerAndCenterY(movingBounds, movingRotated);
  }

  for (const target of targets) {
    if (target.uuid === moving.uuid) {
      continue;
    }
    // Only snap tables to tables, and decor to decor
    if (!!moving.isTable !== !!target.isTable) {
      continue;
    }

    const bounds = target.bounds;
    const targetIsText = target.isText;
    let targetXValues: number[];
    let targetYValues: number[];

    if (targetIsText) {
      targetXValues = [bounds.centerX];
      targetYValues = [bounds.centerY];
    } else {
      const targetRotated = !!target.rotation && target.rotation % 360 !== 0;
      targetXValues = cornerAndCenterX(bounds, targetRotated);
      targetYValues = cornerAndCenterY(bounds, targetRotated);
    }

    for (const movingX of movingXValues) {
      for (const targetX of targetXValues) {
        const distance = Math.abs(movingX - targetX);
        if (distance < threshold) {
          xSnaps.push({
            distance,
            movingValue: movingX,
            targetValue: targetX,
            targetBounds: bounds,
          });
        }
      }
    }

    for (const movingY of movingYValues) {
      for (const targetY of targetYValues) {
        const distance = Math.abs(movingY - targetY);
        if (distance < threshold) {
          ySnaps.push({
            distance,
            movingValue: movingY,
            targetValue: targetY,
            targetBounds: bounds,
          });
        }
      }
    }
  }

  return { xSnaps, ySnaps };
}

export interface SnapGuide {
  value: number;
  targetBounds: Bounds;
}

export interface ResolvedSnaps {
  left: number;
  top: number;
  xGuides: SnapGuide[];
  yGuides: SnapGuide[];
}

/**
 * Apply the closest snap on each axis and collect every guide tied with it
 * (within 0.1px), the way MoveOperation.doMove resolves snap results.
 */
export function resolveSnaps(
  xSnaps: readonly SnapCandidate[],
  ySnaps: readonly SnapCandidate[],
  left: number,
  top: number,
): ResolvedSnaps {
  let newLeft = left;
  let newTop = top;
  const xGuides: SnapGuide[] = [];
  const yGuides: SnapGuide[] = [];

  const sortedX = [...xSnaps].sort((a, b) => a.distance - b.distance);
  const sortedY = [...ySnaps].sort((a, b) => a.distance - b.distance);

  const bestX = sortedX[0];
  if (bestX) {
    newLeft = left + (bestX.targetValue - bestX.movingValue);
    for (const snap of sortedX) {
      if (Math.abs(snap.distance - bestX.distance) < 0.1) {
        xGuides.push({ value: snap.targetValue, targetBounds: snap.targetBounds });
      }
    }
  }

  const bestY = sortedY[0];
  if (bestY) {
    newTop = top + (bestY.targetValue - bestY.movingValue);
    for (const snap of sortedY) {
      if (Math.abs(snap.distance - bestY.distance) < 0.1) {
        yGuides.push({ value: snap.targetValue, targetBounds: snap.targetBounds });
      }
    }
  }

  return { left: newLeft, top: newTop, xGuides, yGuides };
}

export interface VisibleArea {
  width: number;
  height: number;
  scrollLeft: number;
  scrollTop: number;
}

/** Whether bounds intersect the visible part of the scroll container. */
export function isElementVisible(bounds: Bounds, visible: VisibleArea): boolean {
  const visibleLeft = visible.scrollLeft;
  const visibleRight = visible.scrollLeft + visible.width;
  const visibleTop = visible.scrollTop;
  const visibleBottom = visible.scrollTop + visible.height;

  return (
    bounds.right >= visibleLeft &&
    bounds.left <= visibleRight &&
    bounds.bottom >= visibleTop &&
    bounds.top <= visibleBottom
  );
}
