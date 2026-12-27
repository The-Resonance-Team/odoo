import { describe, expect, test } from 'bun:test';

import { stampRewardLinesWithLastCourse } from '../index';

describe('stampRewardLinesWithLastCourse', () => {
  test('assigns the last course to every reward line when the order has courses', () => {
    // Odoo pos_restaurant_loyalty/loyalty_reward.js: when hasCourses(),
    // each line gets course_id = order.getLastCourse().
    const lines = [
      { product_id: 1, price_unit: -0.22, reward_id: 7 },
      { product_id: 1, price_unit: -0.22, reward_id: 7 },
    ];

    const result = stampRewardLinesWithLastCourse(lines, {
      hasCourses: true,
      lastCourseId: 3,
    });

    expect(result).toEqual([
      { product_id: 1, price_unit: -0.22, reward_id: 7, course_id: 3 },
      { product_id: 1, price_unit: -0.22, reward_id: 7, course_id: 3 },
    ]);
  });

  test('leaves reward lines unchanged when the order has no courses', () => {
    const lines = [{ product_id: 1, price_unit: -0.22, reward_id: 7 }];

    const result = stampRewardLinesWithLastCourse(lines, {
      hasCourses: false,
      lastCourseId: 3,
    });

    expect(result).toEqual([{ product_id: 1, price_unit: -0.22, reward_id: 7 }]);
    expect('course_id' in result[0]!).toBe(false);
  });

  test('returns new line objects and does not mutate the input', () => {
    const original = { product_id: 5, reward_id: 9 };
    const lines = [original];

    const result = stampRewardLinesWithLastCourse(lines, {
      hasCourses: true,
      lastCourseId: 'course-2',
    });

    expect(result[0]).not.toBe(original);
    expect(result[0]).toEqual({ product_id: 5, reward_id: 9, course_id: 'course-2' });
    expect(original).toEqual({ product_id: 5, reward_id: 9 });
  });

  test('handles an empty reward line list', () => {
    expect(
      stampRewardLinesWithLastCourse([], { hasCourses: true, lastCourseId: 1 }),
    ).toEqual([]);
  });

  test('assigns an undefined last course when courses are active but no course is resolved', () => {
    // Mirrors the JS patch shape: course_id is set from getLastCourse() whenever
    // hasCourses() is true; the bridge does not invent a fallback.
    const result = stampRewardLinesWithLastCourse([{ id: 1 }], {
      hasCourses: true,
      lastCourseId: undefined,
    });

    expect(result).toEqual([{ id: 1, course_id: undefined }]);
    expect('course_id' in result[0]!).toBe(true);
  });

  test('preserves all existing line fields while adding course_id', () => {
    const line = {
      uuid: 'u1',
      product_id: 10,
      qty: 1,
      price_unit: -1.5,
      reward_id: 2,
      coupon_id: 99,
      is_reward_line: true,
    };

    const [result] = stampRewardLinesWithLastCourse([line], {
      hasCourses: true,
      lastCourseId: 42,
    });

    expect(result).toEqual({ ...line, course_id: 42 });
  });
});
