import { describe, expect, test } from 'bun:test';

import {
  checkFloorPlanImageMimetype,
  computeFloorPlan,
  DEFAULT_FLOOR_PLAN_TABLE_LAYOUT,
  defaultFloorValues,
  defaultTableValues,
  FLOOR_PLAN_SUPPORTED_IMAGE_MIMETYPES,
  floorPlanImageDomain,
  floorPlanImageError,
  floorPlanImageGcCutoff,
  floorPlanImageName,
  floorWriteBlockedByOpenSession,
  forbiddenChangeFields,
  nextCourseSequence,
  shouldClearFloorIds,
  shouldDefaultIfacePrintbill,
  splitLayoutServerData,
} from '../index';

// Odoo sources: models/pos_config.py, models/pos_restaurant.py, models/pos_course.py.

describe('computeFloorPlan', () => {
  test('null for a non restaurant config', () => {
    expect(computeFloorPlan({ isRestaurant: false, settings: null, floors: [] })).toBeNull();
  });

  test('settings, active floors and active tables with their layouts', () => {
    const plan = computeFloorPlan({
      isRestaurant: true,
      settings: null,
      floors: [
        {
          id: 1,
          active: true,
          layout: { left: 5, bgColor: 'green' },
          tables: [
            { id: 10, active: true, layout: { top: 1 } },
            { id: 11, active: false, layout: { top: 2 } },
          ],
        },
        { id: 2, active: false, layout: {}, tables: [{ id: 20, active: true }] },
      ],
    });
    expect(plan).toEqual({
      settings: {},
      floors: [{ id: 1, left: 5, bgColor: 'green', tables: [{ id: 10, top: 1 }] }],
    });
  });

  test('the settings are kept', () => {
    expect(
      computeFloorPlan({ isRestaurant: true, settings: { defaultTableColor: 'red' }, floors: [] })
        ?.settings,
    ).toEqual({ defaultTableColor: 'red' });
  });
});

describe('splitLayoutServerData', () => {
  test('model keys are stored, excluded keys are dropped, the rest is layout', () => {
    const result = splitLayoutServerData(
      { id: 1, name: 'A', tables: [], left: 10, newImages: [] },
      ['name'],
      ['id', 'tables', 'newImages'],
    );
    expect(result).toEqual({ modelData: { name: 'A' }, layoutData: { left: 10 } });
  });

  test('model keys are excluded from the layout even when not listed', () => {
    const result = splitLayoutServerData({ name: 'A', left: 10 }, ['name'], []);
    expect(result.layoutData).toEqual({ left: 10 });
  });

  test('present keys with undefined values are kept as model data', () => {
    const result = splitLayoutServerData<Record<string, unknown>>(
      { name: undefined },
      ['name'],
      [],
    );
    expect('name' in result.modelData).toBe(true);
  });
});

describe('config decisions', () => {
  test('forbidden change fields include floor_ids', () => {
    expect(forbiddenChangeFields(['journal_id'])).toEqual(['journal_id', 'floor_ids']);
  });

  test('a new restaurant config defaults iface_printbill', () => {
    expect(shouldDefaultIfacePrintbill(true, false)).toBe(true);
    expect(shouldDefaultIfacePrintbill(true, true)).toBe(false);
    expect(shouldDefaultIfacePrintbill(false, false)).toBe(false);
  });

  test('disabling the restaurant module clears the floors', () => {
    expect(shouldClearFloorIds(false)).toBe(true);
    expect(shouldClearFloorIds(true)).toBe(false);
    expect(shouldClearFloorIds(undefined)).toBe(false);
  });

  test('floor and table defaults', () => {
    expect(defaultFloorValues('ACME')).toEqual({ name: 'ACME' });
    expect(defaultTableValues()).toEqual({
      table_number: 1,
      seats: 1,
      floor_plan_layout: DEFAULT_FLOOR_PLAN_TABLE_LAYOUT,
    });
    expect(DEFAULT_FLOOR_PLAN_TABLE_LAYOUT).toEqual({
      top: 100,
      left: 100,
      width: 130,
      height: 130,
      color: 'green',
      shape: 'square',
    });
  });

  test('next course sequence', () => {
    expect(nextCourseSequence([1, 5, 2])).toBe(6);
    expect(nextCourseSequence([])).toBe(1);
  });

  test('a floor write is blocked while a session is open', () => {
    expect(floorWriteBlockedByOpenSession(true, true)).toBe(true);
    expect(floorWriteBlockedByOpenSession(true, false)).toBe(false);
    expect(floorWriteBlockedByOpenSession(false, true)).toBe(false);
  });
});

describe('floor plan images', () => {
  test('the supported mimetypes', () => {
    expect(FLOOR_PLAN_SUPPORTED_IMAGE_MIMETYPES).toEqual({
      'image/gif': '.gif',
      'image/jpe': '.jpe',
      'image/jpeg': '.jpeg',
      'image/jpg': '.jpg',
      'image/png': '.png',
      'image/svg+xml': '.svg',
      'image/webp': '.webp',
    });
  });

  test('validate a mimetype', () => {
    expect(checkFloorPlanImageMimetype('image/png')).toEqual({ valid: true, extension: '.png' });
    expect(checkFloorPlanImageMimetype('image/bmp')).toEqual({ valid: false });
  });

  test('the error lists every supported extension', () => {
    expect(floorPlanImageError()).toBe(
      "Uploaded image's format is not supported. Try with: .gif, .jpe, .jpeg, .jpg, .png, .svg, .webp",
    );
  });

  test('the name falls back to 6 uuid characters and the extension', () => {
    expect(floorPlanImageName('plan.png', 'image/png', 'abcdefgh')).toBe('plan.png');
    expect(floorPlanImageName('', 'image/png', 'abcdefgh')).toBe('abcdef.png');
    expect(floorPlanImageName(null, 'image/svg+xml', '12345678')).toBe('123456.svg');
    expect(floorPlanImageName(undefined, 'image/bmp', '12345678')).toBe('123456');
  });

  test('the deduplication domain', () => {
    expect(
      floorPlanImageDomain({
        name: 'a.png',
        resModel: 'restaurant.floor',
        resId: 3,
        checksum: 'abc',
      }),
    ).toEqual([
      ['name', '=', 'a.png'],
      ['res_model', '=', 'restaurant.floor'],
      ['res_id', '=', 3],
      ['checksum', '=', 'abc'],
    ]);
  });

  test('the garbage collection cutoff is one day ago', () => {
    expect(floorPlanImageGcCutoff(100000000)).toBe(100000000 - 86400000);
  });
});
