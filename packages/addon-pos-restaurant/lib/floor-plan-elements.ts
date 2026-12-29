// Port of the floor-plan element data and pure decisions
// (odoo-old/addons/pos_restaurant/static/src/app/services/floor_plan/elements/*.js).
// The element classes mix state, DOM and rendering; what remains here are the
// shape table, the default size/rounding rules, the resize capabilities, the
// raw-serialization defaults and the floor-level list helpers.

import type { Bounds } from './floor-plan-geometry';
import { getColorInfo } from './colors';

/** Element shapes (floor_element.js). */
export const SHAPE_TYPES = {
  RECTANGLE: 'rect',
  CIRCLE: 'circle',
  SQUARE: 'square',
  OVAL: 'oval',
  IMAGE: 'image',
  TEXT: 'text',
} as const;

export type ShapeType = (typeof SHAPE_TYPES)[keyof typeof SHAPE_TYPES];

export interface Size {
  width: number;
  height: number;
}

/** Default size of a new element, null when the shape has none. */
export function defaultElementSize(shape: string | undefined): Size | null {
  switch (shape) {
    case SHAPE_TYPES.CIRCLE:
    case SHAPE_TYPES.SQUARE:
      return { width: 130, height: 130 };
    case SHAPE_TYPES.OVAL:
    case SHAPE_TYPES.RECTANGLE:
      return { width: 220, height: 110 };
    default:
      return null;
  }
}

/**
 * Default rounded corner of a table: 5% of its longest side, at least 6px.
 * Only rect and square tables get one; other shapes return null.
 */
export function roundedCornerForTable(
  shape: string | undefined,
  width: number,
  height: number,
): number | null {
  if (shape !== SHAPE_TYPES.RECTANGLE && shape !== SHAPE_TYPES.SQUARE) {
    return null;
  }
  const minSide = Math.max(width || 0, height || 0);
  return Math.round(Math.max(6, minSide * 0.05));
}

/**
 * Counter rotation that keeps a table number upright: a rotation up to 180
 * degrees is negated, beyond that it wraps to 360 - rotation.
 */
export function counterRotationDegrees(rotation: number): number {
  const normalized = ((rotation % 360) + 360) % 360;
  if (normalized === 0) {
    return 0;
  }
  return normalized <= 180 ? -normalized : 360 - normalized;
}

export type ElementKind = 'table' | 'decor' | 'text' | 'line' | 'image' | 'border';

/**
 * Which element class a decoration shape instantiates
 * (floor_plan_service.createDecorFromData order).
 */
export function decorKindForShape(shape: string | undefined, onlyBorder = false): ElementKind {
  if (shape === 'line') {
    return 'line';
  }
  if (shape === 'image') {
    return 'image';
  }
  if (shape === 'text') {
    return 'text';
  }
  if (shape === 'rect' && onlyBorder) {
    return 'border';
  }
  return 'decor';
}

export interface ResizeCapabilities {
  corner: boolean;
  side: boolean;
  vertical: boolean;
  maintainRatio: boolean;
}

/**
 * Resize capabilities per element kind. The base element allows everything and
 * keeps the ratio; subclasses narrow that down (table.js, decor.js, text.js,
 * line.js, image.js, border_decor.js).
 */
export function resizeCapabilities(
  kind: ElementKind,
  options: { editing?: boolean; shape?: string } = {},
): ResizeCapabilities {
  const base: ResizeCapabilities = {
    corner: true,
    side: true,
    vertical: true,
    maintainRatio: true,
  };
  switch (kind) {
    case 'decor':
      return {
        ...base,
        maintainRatio:
          options.shape !== SHAPE_TYPES.RECTANGLE && options.shape !== SHAPE_TYPES.SQUARE,
      };
    case 'text':
      return {
        ...base,
        corner: !options.editing,
        vertical: false,
      };
    case 'line':
      return { ...base, corner: false, side: false };
    case 'image':
      return { ...base, side: false };
    case 'border':
      return { ...base, maintainRatio: false };
    default:
      return base;
  }
}

/** Element transform defaults (floor_element.js). */
export const ELEMENT_TRANSFORM_DEFAULTS = { rotation: 0, scale: 1 } as const;

/** Decoration defaults (decor.js). */
export const DECOR_DEFAULTS = {
  allowText: true,
  allowBackground: true,
  allowBorder: true,
  borderColor: 'black',
  borderStyle: 'solid',
  roundedCorner: 0,
  opacity: 1,
  fontSize: 20,
  textAlign: 'center',
  textcolor: 'black',
} as const;

/** Line defaults (line.js). */
export const LINE_DEFAULTS = {
  rounded: false,
  allowText: false,
  allowBorder: false,
  allowBackground: false,
  borderStyle: 'solid',
  color: 'black',
} as const;

/** Image defaults (image.js). */
export const IMAGE_DEFAULTS = {
  allowText: false,
  allowBorder: false,
  allowBackground: false,
} as const;

/** Border-only decoration defaults (border_decor.js). */
export const ONLY_BORDER_DEFAULTS = {
  allowBackground: false,
  allowBorder: true,
  allowText: false,
} as const;

/** Floor defaults (floor.js). */
export const FLOOR_DEFAULTS = { bgColor: 'white', bgColorOpacity: 0.3 } as const;

/** Table free/busy opacity (table.js). */
export const TABLE_FREE_OPACITY = 0.3;

/**
 * Inline color style of a table: border in the base color, background in the
 * same color at full opacity when occupied and 0.3 when free, white text when
 * the color is dark.
 */
export function tableColorStyle(color: string | null | undefined, occupied: boolean): string {
  if (!color) {
    return '';
  }
  const colorInfo = getColorInfo(color, occupied ? 1 : TABLE_FREE_OPACITY);
  const textColor = colorInfo.isDark ? ';color:#fff' : '';
  return 'border-color:' + colorInfo.rgb + ';background-color:' + colorInfo.rgba + textColor + ';';
}

/** The highest table number of a floor, 0 when there is none. */
export function getMaxTableNumber(tableNumbers: readonly number[]): number {
  let maxTableNumber = 0;
  for (const tableNumber of tableNumbers) {
    if (tableNumber > maxTableNumber) {
      maxTableNumber = tableNumber;
    }
  }
  return maxTableNumber;
}

export type LayerDirection = 'up' | 'top' | 'down' | 'bottom';

/**
 * New index of a decoration after a layer move, null when the move is
 * impossible (floor.moveDecor). 'up' swaps with the next decoration, 'top'
 * moves to the end, 'down' swaps with the previous one, 'bottom' to the start.
 */
export function moveDecorIndex(index: number, length: number, direction: string): number | null {
  switch (direction.toLowerCase()) {
    case 'up':
      return index === length - 1 ? null : index + 1;
    case 'top':
      return index === length - 1 ? null : length - 1;
    case 'down':
      return index === 0 ? null : index - 1;
    case 'bottom':
      return index === 0 ? null : 0;
    default:
      return null;
  }
}

/** Whether a background color can carry an opacity (white and textures cannot). */
export function isColorHasBgOpacity(color: string): boolean {
  return color !== 'white' && !color.startsWith('texture-');
}

/** Whether the floor background opacity applies to its color. */
export function hasBgOpacity(bgColorOpacity: number | null | undefined, color: string): boolean {
  return bgColorOpacity != null && isColorHasBgOpacity(color);
}

export interface FloorElementBounds {
  readonly bounds: Bounds;
  readonly isTable?: boolean;
}

export interface FloorSize {
  width: number;
  height: number;
  /** Index of the topmost-leftmost table in the input, null when there is none. */
  firstVisibleTableIndex: number | null;
  minLeft: number;
  minTop: number;
}

/**
 * Size of the floor canvas: the furthest element edge, extended by the
 * background image, plus the first visible table used for initial scrolling
 * (floor.getSize).
 */
export function computeFloorSize(
  elements: readonly FloorElementBounds[],
  bgImage: Size | null = null,
): FloorSize {
  let maxW = 0;
  let maxH = 0;
  let minLeft = Infinity;
  let minTop = Infinity;
  let firstVisibleTableIndex: number | null = null;

  elements.forEach((floorElem, index) => {
    const { bounds } = floorElem;
    const elementRight = Math.ceil(bounds.left + bounds.width);
    const elementBottom = Math.ceil(bounds.top + bounds.height);
    maxW = Math.max(maxW, elementRight);
    maxH = Math.max(maxH, elementBottom);

    // Track the topmost-leftmost element (first visible)
    if (
      floorElem.isTable &&
      (bounds.left < minLeft || (bounds.left === minLeft && bounds.top < minTop))
    ) {
      minLeft = bounds.left;
      minTop = bounds.top;
      firstVisibleTableIndex = index;
    }
  });

  if (bgImage) {
    maxW = Math.max(maxW, bgImage.width || 0);
    maxH = Math.max(maxH, bgImage.height || 0);
  }

  return {
    width: maxW,
    height: maxH,
    firstVisibleTableIndex,
    minLeft: minLeft === Infinity ? 0 : minLeft,
    minTop: minTop === Infinity ? 0 : minTop,
  };
}
