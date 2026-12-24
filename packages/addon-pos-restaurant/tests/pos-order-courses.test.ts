import { describe, expect, test } from 'bun:test';

import {
  cleanCourses,
  computeOrderDuration,
  floatingOrderNameAfterPartner,
  formatOrderDuration,
  nextCourseIndex,
  restaurantOrderName,
  sortCourses,
  tableOrderDuration,
} from '../index';
import type { CourseCleanupInput } from '../index';

// Odoo sources: models/pos_order.js, models/pos_order.py and the
// pos_order.test.js unit tests of pos_restaurant.

const MINUTE = 60000;

describe('restaurantOrderName', () => {
  const tables = [
    { id: 1, tableNumber: 1, floorId: 10 },
    { id: 2, tableNumber: 2, floorId: 10 },
    { id: 3, tableNumber: 3, floorId: 10, parentId: 1 },
    { id: 4, tableNumber: 4, floorId: 20, parentId: 1 },
    { id: 5, tableNumber: 5, floorId: 10, parentId: 3 },
  ];

  test('null when the base name applies', () => {
    expect(
      restaurantOrderName({
        isRestaurant: false,
        directSale: false,
        table: tables[0],
        tables,
        trackingNumber: '1001',
      }),
    ).toBeNull();
    expect(
      restaurantOrderName({
        isRestaurant: true,
        directSale: false,
        table: null,
        tables,
        trackingNumber: '1001',
      }),
    ).toBeNull();
  });

  test('direct sale name', () => {
    expect(
      restaurantOrderName({
        isRestaurant: true,
        directSale: true,
        table: null,
        tables,
        trackingNumber: '1001',
      }),
    ).toBe('Direct Sale');
  });

  test('table name lists the children of the same floor', () => {
    expect(
      restaurantOrderName({
        isRestaurant: true,
        directSale: false,
        table: tables[0],
        tables,
        trackingNumber: '1001',
      }),
    ).toBe('T 1 & 3 & 5 - 1001');
    // Table 4 has no child.
    expect(
      restaurantOrderName({
        isRestaurant: true,
        directSale: false,
        table: tables[3],
        tables,
        trackingNumber: '1001',
      }),
    ).toBe('T 4 - 1001');
  });
});

describe('floatingOrderNameAfterPartner', () => {
  test('direct sale follows the partner', () => {
    expect(
      floatingOrderNameAfterPartner({
        isDirectSaleCandidate: true,
        isDirectSale: true,
        floatingOrderName: undefined,
        partnerName: undefined,
        newPartnerName: 'Bob',
      }),
    ).toBe('Bob');
  });

  test('an order named after the previous partner is renamed', () => {
    expect(
      floatingOrderNameAfterPartner({
        isDirectSaleCandidate: true,
        isDirectSale: false,
        floatingOrderName: 'Alice',
        partnerName: 'Alice',
        newPartnerName: 'Bob',
      }),
    ).toBe('Bob');
  });

  test('any other name is kept', () => {
    expect(
      floatingOrderNameAfterPartner({
        isDirectSaleCandidate: true,
        isDirectSale: false,
        floatingOrderName: 'Custom',
        partnerName: 'Alice',
        newPartnerName: 'Bob',
      }),
    ).toBe('Custom');
  });

  test('clearing the partner empties the name', () => {
    expect(
      floatingOrderNameAfterPartner({
        isDirectSaleCandidate: true,
        isDirectSale: true,
        floatingOrderName: 'Bob',
        partnerName: 'Bob',
        newPartnerName: null,
      }),
    ).toBe('');
  });
});

describe('courses', () => {
  test('next index is the highest index plus one', () => {
    expect(nextCourseIndex([{ index: 1 }, { index: 2 }])).toBe(3);
    expect(nextCourseIndex([{ index: 3 }])).toBe(4);
    expect(nextCourseIndex([])).toBe(1);
  });

  test('sort: backend sequences first, then index', () => {
    const sorted = sortCourses([
      { index: 2, sequence: 1 },
      { index: 1, sequence: 2 },
      { index: 4 },
      { index: 3 },
    ]);
    expect(sorted.map((course) => course.index)).toEqual([2, 1, 3, 4]);
  });

  test('sort: one sequenced course does not force the other to the top', () => {
    const sorted = sortCourses([{ index: 3 }, { index: 1, sequence: 9 }]);
    expect(sorted.map((course) => course.index)).toEqual([1, 3]);
  });

  const course = (overrides: Partial<CourseCleanupInput>): CourseCleanupInput => ({
    uuid: 'course',
    index: 1,
    fired: false,
    name: 'Course 1',
    backendCourseId: null,
    lineIds: [],
    ...overrides,
  });

  test('clean removes empty courses after the last fired one and reindexes', () => {
    const fired = course({ uuid: 'fired', index: 1, fired: true });
    const empty = course({ uuid: 'empty', index: 2, lineIds: [] });
    const withLine = course({ uuid: 'line', index: 3, lineIds: ['l1'] });
    const result = cleanCourses([fired, empty, withLine], [{ courseUuid: 'line' }], {
      useCourseAllocation: false,
    });
    expect(result.removed).toEqual([empty]);
    expect(result.courses).toEqual([fired, withLine]);
    expect(result.coursesChanged).toBe(true);
    expect(withLine.index).toBe(2);
    expect(withLine.name).toBe('Course 2');
    // The fired course keeps index 1.
    expect(fired.index).toBe(1);
  });

  test('clean renames courses after their new index (pos_order.test.js)', () => {
    const first = course({ uuid: 'first', index: 1, lineIds: [] });
    const second = course({ uuid: 'second', index: 2, lineIds: ['l2'] });
    const result = cleanCourses([first, second], [{ courseUuid: 'second' }], {
      useCourseAllocation: false,
    });
    expect(result.courses).toEqual([second]);
    expect(second.index).toBe(1);
    expect(second.name).toBe('Course 1');
    expect(nextCourseIndex([second])).toBe(2);
  });

  test('backend courses keep their name (pos_order.test.js)', () => {
    const backend = course({
      uuid: 'backend',
      backendCourseId: 7,
      name: 'Default Course 1',
      lineIds: ['l'],
    });
    cleanCourses([backend], [{ courseUuid: 'backend' }], { useCourseAllocation: false });
    expect(backend.name).toBe('Default Course 1');
  });

  test('course allocation keeps the names (pos_order.test.js)', () => {
    const second = course({ uuid: 'second', index: 2, name: 'Course 2', lineIds: ['l2'] });
    cleanCourses(
      [course({ uuid: 'first', index: 1, lineIds: [] }), second],
      [{ courseUuid: 'second' }],
      {
        useCourseAllocation: true,
      },
    );
    expect(second.index).toBe(1);
    expect(second.name).toBe('Course 2');
  });

  test('combo child lines do not keep a course alive', () => {
    const empty = course({ uuid: 'empty', lineIds: [] });
    const result = cleanCourses([empty], [{ courseUuid: 'empty', comboParentId: 3 }], {
      useCourseAllocation: false,
    });
    expect(result.removed).toEqual([empty]);
  });

  test('no course is a no-op', () => {
    expect(cleanCourses([], [], { useCourseAllocation: false })).toEqual({
      courses: [],
      removed: [],
      coursesChanged: false,
    });
  });
});

describe('order duration', () => {
  test('format: hours and minutes, hours, or minutes', () => {
    expect(formatOrderDuration(0, 90 * MINUTE)).toBe("1h30'");
    expect(formatOrderDuration(0, 60 * MINUTE)).toBe('1h');
    expect(formatOrderDuration(0, 30 * MINUTE)).toBe("30'");
    expect(formatOrderDuration(0, 59 * MINUTE + 59999)).toBe("59'");
    expect(formatOrderDuration(0, 0)).toBeNull();
    expect(formatOrderDuration(0, -MINUTE)).toBeNull();
  });

  test('Python compute: table only, draft uses now, otherwise the order date', () => {
    expect(
      computeOrderDuration({
        hasTable: true,
        state: 'draft',
        createDate: 0,
        dateOrder: 0,
        now: 90 * MINUTE,
      }),
    ).toBe("1h30'");
    expect(
      computeOrderDuration({
        hasTable: false,
        state: 'draft',
        createDate: 0,
        dateOrder: 0,
        now: 90 * MINUTE,
      }),
    ).toBe('');
    expect(
      computeOrderDuration({
        hasTable: true,
        state: 'paid',
        createDate: 0,
        dateOrder: 45 * MINUTE,
        now: 90 * MINUTE,
      }),
    ).toBe("45'");
    expect(
      computeOrderDuration({
        hasTable: true,
        state: 'paid',
        createDate: 0,
        dateOrder: null,
        now: 90 * MINUTE,
      }),
    ).toBe('');
    expect(
      computeOrderDuration({
        hasTable: true,
        state: 'draft',
        createDate: null,
        dateOrder: null,
        now: 90 * MINUTE,
      }),
    ).toBe('');
  });

  test('table duration returns false when there is nothing to show', () => {
    expect(tableOrderDuration(null, null, 0, 'draft')).toBe(false);
    expect(tableOrderDuration(0, 0, 90 * MINUTE, 'draft')).toBe("1h30'");
    expect(tableOrderDuration(0, 45 * MINUTE, 90 * MINUTE, 'paid')).toBe("45'");
    expect(tableOrderDuration(0, 0, 0, 'paid')).toBe(false);
  });
});
