import { describe, expect, test } from 'bun:test';

import {
  computeFloorSize,
  counterRotationDegrees,
  DECOR_DEFAULTS,
  decorKindForShape,
  defaultElementSize,
  FLOOR_DEFAULTS,
  getMaxTableNumber,
  hasBgOpacity,
  isColorHasBgOpacity,
  moveDecorIndex,
  resizeCapabilities,
  roundedCornerForTable,
  SHAPE_TYPES,
  tableColorStyle,
} from '../index';

// Odoo sources: floor_plan/elements/*.js and floor.js of pos_restaurant.

describe('SHAPE_TYPES', () => {
  test('the shape table', () => {
    expect(SHAPE_TYPES).toEqual({
      RECTANGLE: 'rect',
      CIRCLE: 'circle',
      SQUARE: 'square',
      OVAL: 'oval',
      IMAGE: 'image',
      TEXT: 'text',
    });
  });
});

describe('defaultElementSize', () => {
  test('circle and square are 130x130, oval and rect 220x110', () => {
    expect(defaultElementSize('circle')).toEqual({ width: 130, height: 130 });
    expect(defaultElementSize('square')).toEqual({ width: 130, height: 130 });
    expect(defaultElementSize('oval')).toEqual({ width: 220, height: 110 });
    expect(defaultElementSize('rect')).toEqual({ width: 220, height: 110 });
    expect(defaultElementSize('text')).toBeNull();
    expect(defaultElementSize(undefined)).toBeNull();
  });
});

describe('roundedCornerForTable', () => {
  test('5% of the longest side, at least 6px, rect and square only', () => {
    expect(roundedCornerForTable('rect', 100, 50)).toBe(6);
    expect(roundedCornerForTable('square', 200, 100)).toBe(10);
    expect(roundedCornerForTable('circle', 100, 100)).toBeNull();
  });
});

describe('counterRotationDegrees', () => {
  test('keeps the table number upright', () => {
    expect(counterRotationDegrees(0)).toBe(0);
    expect(counterRotationDegrees(90)).toBe(-90);
    expect(counterRotationDegrees(180)).toBe(-180);
    expect(counterRotationDegrees(270)).toBe(90);
    expect(counterRotationDegrees(350)).toBe(10);
    expect(counterRotationDegrees(370)).toBe(-10);
  });
});

describe('decorKindForShape', () => {
  test('the createDecorFromData dispatch order', () => {
    expect(decorKindForShape('line')).toBe('line');
    expect(decorKindForShape('image')).toBe('image');
    expect(decorKindForShape('text')).toBe('text');
    expect(decorKindForShape('rect', true)).toBe('border');
    expect(decorKindForShape('rect')).toBe('decor');
    expect(decorKindForShape('circle')).toBe('decor');
    expect(decorKindForShape(undefined)).toBe('decor');
  });
});

describe('resizeCapabilities', () => {
  test('base element allows everything and keeps the ratio', () => {
    expect(resizeCapabilities('table')).toEqual({
      corner: true,
      side: true,
      vertical: true,
      maintainRatio: true,
    });
  });

  test('decor keeps the ratio only for non rectangular shapes', () => {
    expect(resizeCapabilities('decor', { shape: 'rect' }).maintainRatio).toBe(false);
    expect(resizeCapabilities('decor', { shape: 'square' }).maintainRatio).toBe(false);
    expect(resizeCapabilities('decor', { shape: 'circle' }).maintainRatio).toBe(true);
  });

  test('text: no corner while editing, no vertical resize', () => {
    expect(resizeCapabilities('text', { editing: true })).toEqual({
      corner: false,
      side: true,
      vertical: false,
      maintainRatio: true,
    });
    expect(resizeCapabilities('text', { editing: false }).corner).toBe(true);
  });

  test('line, image and border-only decorations', () => {
    expect(resizeCapabilities('line')).toMatchObject({ corner: false, side: false });
    expect(resizeCapabilities('image')).toMatchObject({ corner: true, side: false });
    expect(resizeCapabilities('border').maintainRatio).toBe(false);
  });
});

describe('tableColorStyle', () => {
  test('occupied table uses full opacity and white text on a dark color', () => {
    expect(tableColorStyle('black', true)).toBe(
      'border-color:rgb(20,20,20);background-color:rgba(20,20,20,1);color:#fff;',
    );
  });

  test('free table uses 0.3 opacity and no text override on a light color', () => {
    expect(tableColorStyle('green', false)).toBe(
      'border-color:rgb(60,160,90);background-color:rgba(60,160,90,0.3);',
    );
  });

  test('no color, no style', () => {
    expect(tableColorStyle(null, true)).toBe('');
    expect(tableColorStyle(undefined, false)).toBe('');
  });
});

describe('getMaxTableNumber', () => {
  test('highest number, 0 when empty', () => {
    expect(getMaxTableNumber([1, 5, 3])).toBe(5);
    expect(getMaxTableNumber([])).toBe(0);
  });
});

describe('moveDecorIndex', () => {
  test('up and down swap, top and bottom jump', () => {
    expect(moveDecorIndex(1, 3, 'up')).toBe(2);
    expect(moveDecorIndex(2, 3, 'up')).toBeNull();
    expect(moveDecorIndex(1, 3, 'top')).toBe(2);
    expect(moveDecorIndex(2, 3, 'top')).toBeNull();
    expect(moveDecorIndex(1, 3, 'down')).toBe(0);
    expect(moveDecorIndex(0, 3, 'down')).toBeNull();
    expect(moveDecorIndex(1, 3, 'bottom')).toBe(0);
    expect(moveDecorIndex(0, 3, 'bottom')).toBeNull();
    expect(moveDecorIndex(1, 3, 'sideways')).toBeNull();
  });
});

describe('background opacity', () => {
  test('white and textures never carry an opacity', () => {
    expect(isColorHasBgOpacity('green')).toBe(true);
    expect(isColorHasBgOpacity('white')).toBe(false);
    expect(isColorHasBgOpacity('texture-wood-h')).toBe(false);
  });

  test('opacity applies only when set and supported by the color', () => {
    expect(hasBgOpacity(0.3, 'green')).toBe(true);
    expect(hasBgOpacity(null, 'green')).toBe(false);
    expect(hasBgOpacity(0.3, 'white')).toBe(false);
  });

  test('floor defaults are white at 0.3', () => {
    expect(FLOOR_DEFAULTS).toEqual({ bgColor: 'white', bgColorOpacity: 0.3 });
  });
});

describe('computeFloorSize', () => {
  const bounds = (left: number, top: number, width: number, height: number) => ({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    centerX: left + width / 2,
    centerY: top + height / 2,
  });

  test('furthest edges and the first visible table', () => {
    const size = computeFloorSize([
      { bounds: bounds(10, 20, 100, 50), isTable: true },
      { bounds: bounds(200, 10, 50, 50) },
    ]);
    expect(size.width).toBe(250);
    expect(size.height).toBe(70);
    expect(size.firstVisibleTableIndex).toBe(0);
    expect(size.minLeft).toBe(10);
    expect(size.minTop).toBe(20);
  });

  test('the topmost-leftmost table wins, background image extends the canvas', () => {
    const size = computeFloorSize(
      [
        { bounds: bounds(10, 20, 100, 50), isTable: true },
        { bounds: bounds(5, 30, 100, 50), isTable: true },
      ],
      { width: 300, height: 100 },
    );
    expect(size.width).toBe(300);
    expect(size.height).toBe(100);
    expect(size.firstVisibleTableIndex).toBe(1);
    expect(size.minLeft).toBe(5);
  });

  test('no table: index null and zero minima', () => {
    const size = computeFloorSize([{ bounds: bounds(10, 20, 100, 50) }]);
    expect(size.firstVisibleTableIndex).toBeNull();
    expect(size.minLeft).toBe(0);
    expect(size.minTop).toBe(0);
  });
});

describe('DECOR_DEFAULTS', () => {
  test('the decoration defaults', () => {
    expect(DECOR_DEFAULTS.borderColor).toBe('black');
    expect(DECOR_DEFAULTS.fontSize).toBe(20);
    expect(DECOR_DEFAULTS.textAlign).toBe('center');
  });
});
