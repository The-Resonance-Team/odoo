import { describe, expect, test } from 'bun:test';

import {
  courseCategoryFilter,
  extendLoadFields,
  orderCourseLoadDomain,
  POS_CATEGORY_LOAD_FIELDS,
  POS_COURSE_LOAD_FIELDS,
  POS_ORDER_LINE_LOAD_FIELDS,
  POS_PRESET_LOAD_FIELDS,
  posSessionModels,
  RESTAURANT_FLOOR_LOAD_FIELDS,
  RESTAURANT_ORDER_COURSE_LOAD_DEPENDENCIES,
  RESTAURANT_ORDER_COURSE_LOAD_FIELDS,
  RESTAURANT_POS_SESSION_MODELS,
  RESTAURANT_TABLE_LOAD_FIELDS,
  restaurantFloorLoadDomain,
  restaurantTableLoadDomain,
} from '../index';

// Odoo source: the _load_pos_data_fields/_domain/_models methods of
// addons/pos_restaurant/models/*.py.

describe('load field lists', () => {
  test('the fields each model adds', () => {
    expect(POS_CATEGORY_LOAD_FIELDS).toEqual(['course_id']);
    expect(POS_ORDER_LINE_LOAD_FIELDS).toEqual(['course_id']);
    expect(POS_PRESET_LOAD_FIELDS).toEqual(['use_guest']);
    expect(POS_COURSE_LOAD_FIELDS).toEqual(['name', 'sequence', 'category_ids']);
    expect(RESTAURANT_FLOOR_LOAD_FIELDS).toEqual([
      'name',
      'table_ids',
      'sequence',
      'pos_config_ids',
    ]);
    expect(RESTAURANT_TABLE_LOAD_FIELDS).toEqual([
      'table_number',
      'parent_id',
      'parent_side',
      'floor_id',
      'seats',
      'active',
    ]);
    expect(RESTAURANT_ORDER_COURSE_LOAD_FIELDS).toEqual([
      'name',
      'course_id',
      'uuid',
      'fired',
      'order_id',
      'line_ids',
      'index',
      'write_date',
    ]);
  });

  test('extendLoadFields appends to the base list', () => {
    expect(extendLoadFields(['a'], ['b', 'c'])).toEqual(['a', 'b', 'c']);
    expect(extendLoadFields([], [])).toEqual([]);
  });
});

describe('session models', () => {
  test('restaurant models are appended when enabled', () => {
    expect(RESTAURANT_POS_SESSION_MODELS).toEqual([
      'restaurant.floor',
      'restaurant.table',
      'restaurant.order.course',
      'pos.course',
    ]);
    expect(posSessionModels(['pos.order'], true)).toEqual([
      'pos.order',
      'restaurant.floor',
      'restaurant.table',
      'restaurant.order.course',
      'pos.course',
    ]);
    expect(posSessionModels(['pos.order'], false)).toEqual(['pos.order']);
  });

  test('order course depends on pos.order', () => {
    expect(RESTAURANT_ORDER_COURSE_LOAD_DEPENDENCIES).toEqual(['pos.order']);
  });
});

describe('load domains', () => {
  test('courses use the available categories when limited, all otherwise', () => {
    expect(courseCategoryFilter([1, 2], [1, 2, 3])).toEqual([1, 2]);
    expect(courseCategoryFilter([], [1, 2, 3])).toEqual([1, 2, 3]);
  });

  test('floors, tables and order courses', () => {
    expect(restaurantFloorLoadDomain(7)).toEqual([['pos_config_ids', '=', 7]]);
    expect(restaurantTableLoadDomain([1, 2])).toEqual([
      ['active', '=', true],
      ['floor_id', 'in', [1, 2]],
    ]);
    expect(orderCourseLoadDomain([3])).toEqual([['order_id', 'in', [3]]]);
  });

  test('domains copy the id lists', () => {
    const ids = [1, 2];
    const domain = restaurantTableLoadDomain(ids);
    ids.push(3);
    expect(domain[1][2]).toEqual([1, 2]);
  });
});
