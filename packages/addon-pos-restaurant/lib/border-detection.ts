// Port of the floor-plan border hit-testing
// (odoo-old/addons/pos_restaurant/static/src/app/screens/floor_screen/floor_plan_editor/utils/border_detection.js).
// The DOM rect is not read here: the shape's center, size, rotation, scale and
// hidden border sides are plain configuration values.

export interface ShapeConfig {
  /** Center X of the shape in screen space. */
  x: number;
  /** Center Y of the shape in screen space. */
  y: number;
  width: number;
  height: number;
  borderRadius: number;
  borderThickness?: number;
  rotation?: number;
  scale?: number;
  hiddenBordersSet?: ReadonlySet<string>;
}

export interface LocalPoint {
  x: number;
  y: number;
}

/** Transform a point from screen space to the element's local space. */
export function transformPointToLocal(
  screenX: number,
  screenY: number,
  config: Pick<ShapeConfig, 'x' | 'y' | 'rotation' | 'scale'>,
): LocalPoint {
  const { x, y, rotation = 0, scale = 1 } = config;

  let localX = screenX - x;
  let localY = screenY - y;

  localX /= scale;
  localY /= scale;

  const angle = (-rotation * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  const rotatedX = localX * cos - localY * sin;
  const rotatedY = localX * sin + localY * cos;

  return { x: rotatedX, y: rotatedY };
}

function shapeRadii(config: Pick<ShapeConfig, 'width' | 'height' | 'borderRadius'>): {
  halfW: number;
  halfH: number;
  radius: number;
  maxRadius: number;
} {
  const halfW = config.width / 2;
  const halfH = config.height / 2;
  // Clamp border radius to match CSS behavior
  const maxRadius = Math.min(halfW, halfH);
  const radius = Math.min(config.borderRadius, maxRadius);
  return { halfW, halfH, radius, maxRadius };
}

/** Check if a point in local space is inside the (rounded) shape. */
export function isPointInsideShape(
  x: number,
  y: number,
  config: Pick<ShapeConfig, 'width' | 'height' | 'borderRadius'>,
): boolean {
  const { halfW, halfH, radius, maxRadius } = shapeRadii(config);

  if (radius === 0) {
    // Simple rectangle
    return Math.abs(x) <= halfW && Math.abs(y) <= halfH;
  } else if (halfW === halfH && radius >= maxRadius) {
    // Perfect circle only
    const dist = Math.sqrt(x * x + y * y);
    return dist <= halfW;
  }
  // Rounded rectangle
  const absX = Math.abs(x);
  const absY = Math.abs(y);
  const cornerCenterX = halfW - radius;
  const cornerCenterY = halfH - radius;

  if (absX <= cornerCenterX || absY <= cornerCenterY) {
    // In the rectangular part
    return absX <= halfW && absY <= halfH;
  }
  // In the corner region - check distance to corner center
  const dx = absX - cornerCenterX;
  const dy = absY - cornerCenterY;
  const distToCornerCenter = Math.sqrt(dx * dx + dy * dy);
  return distToCornerCenter <= radius;
}

/** Distance from a point in local space to the nearest border edge. */
export function distanceToBorder(
  localX: number,
  localY: number,
  config: Pick<ShapeConfig, 'width' | 'height' | 'borderRadius'>,
): number {
  const { halfW, halfH, radius: effectiveRadius, maxRadius } = shapeRadii(config);

  const absX = Math.abs(localX);
  const absY = Math.abs(localY);

  // No rounding - simple rectangle
  if (effectiveRadius === 0) {
    const distToVertEdge = halfW - absX;
    const distToHorizEdge = halfH - absY;
    return Math.min(distToVertEdge, distToHorizEdge);
  }

  // Perfect circle (width === height and fully rounded)
  if (halfW === halfH && effectiveRadius >= maxRadius) {
    const dist = Math.sqrt(localX * localX + localY * localY);
    return Math.abs(dist - halfW);
  }

  // Rounded rectangle (includes stadium/pill shapes)
  const cornerCenterX = halfW - effectiveRadius;
  const cornerCenterY = halfH - effectiveRadius;

  if (absX > cornerCenterX && absY > cornerCenterY) {
    // Corner region - distance to the circular arc
    const dx = absX - cornerCenterX;
    const dy = absY - cornerCenterY;
    const distToCornerCenter = Math.sqrt(dx * dx + dy * dy);
    return Math.abs(distToCornerCenter - effectiveRadius);
  }
  // Straight edge region
  const distToVertEdge = halfW - absX;
  const distToHorizEdge = halfH - absY;
  return Math.min(distToVertEdge, distToHorizEdge);
}

/**
 * True when a click is on the border of a shape (the border lies entirely
 * inside the shape), ignoring hidden border sides.
 */
export function isClickOnBorder(screenX: number, screenY: number, config: ShapeConfig): boolean {
  const { borderThickness = 0, width, height, hiddenBordersSet } = config;

  const local = transformPointToLocal(screenX, screenY, config);
  const isInside = isPointInsideShape(local.x, local.y, config);

  if (!isInside) {
    return false;
  }

  // Point is inside, now check if it's in the border region
  const distToBorder = distanceToBorder(local.x, local.y, config);
  const isOnBorder = distToBorder <= borderThickness;

  if (!isOnBorder) {
    return false;
  }

  // If no hidden borders, all borders are clickable
  if (!hiddenBordersSet || hiddenBordersSet.size === 0) {
    return true;
  }

  const halfW = width / 2;
  const halfH = height / 2;

  const distToTop = halfH - Math.abs(local.y);
  const distToBottom = halfH - Math.abs(local.y);
  const distToLeft = halfW - Math.abs(local.x);
  const distToRight = halfW - Math.abs(local.x);

  // Determine which edges we're closest to
  const isNearTop = local.y < 0 && distToTop <= borderThickness;
  const isNearBottom = local.y > 0 && distToBottom <= borderThickness;
  const isNearLeft = local.x < 0 && distToLeft <= borderThickness;
  const isNearRight = local.x > 0 && distToRight <= borderThickness;

  // If borderRadius > 0, don't allow clicks on hidden borders at all
  if (config.borderRadius > 0) {
    if (
      (isNearTop && hiddenBordersSet.has('top')) ||
      (isNearBottom && hiddenBordersSet.has('bottom')) ||
      (isNearLeft && hiddenBordersSet.has('left')) ||
      (isNearRight && hiddenBordersSet.has('right'))
    ) {
      return false;
    }
    return true;
  }

  // borderRadius === 0: allow corners even if one border is hidden,
  // only reject if ALL touching borders are hidden.
  if (isNearTop && isNearLeft) {
    return !hiddenBordersSet.has('top') || !hiddenBordersSet.has('left');
  }
  if (isNearTop && isNearRight) {
    return !hiddenBordersSet.has('top') || !hiddenBordersSet.has('right');
  }
  if (isNearBottom && isNearLeft) {
    return !hiddenBordersSet.has('bottom') || !hiddenBordersSet.has('left');
  }
  if (isNearBottom && isNearRight) {
    return !hiddenBordersSet.has('bottom') || !hiddenBordersSet.has('right');
  }

  // On a single edge (not corner)
  if (isNearTop && hiddenBordersSet.has('top')) {
    return false;
  }
  if (isNearBottom && hiddenBordersSet.has('bottom')) {
    return false;
  }
  if (isNearLeft && hiddenBordersSet.has('left')) {
    return false;
  }
  if (isNearRight && hiddenBordersSet.has('right')) {
    return false;
  }

  return true;
}
