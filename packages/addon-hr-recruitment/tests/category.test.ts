import { describe, expect, test } from 'bun:test';
import {
  CATEGORY_COLOR_MAX,
  CATEGORY_COLOR_MIN,
  CATEGORY_NAME_UNIQUE_MESSAGE,
  checkCategoryNameUnique,
  computeCategoryDefaultColor,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment/models/hr_applicant_category.py
//   _get_default_color :13-14, color field :17, _name_uniq :19-22.
// Odoo case: tests/test_recruitment_talent_pools.py:196-217
//   test_tags_are_added_to_talent creates one tag and checks the talent link.

describe('computeCategoryDefaultColor (_get_default_color, :13-14)', () => {
  test('the draw maps onto randint(1, 11), both bounds included', () => {
    expect(computeCategoryDefaultColor(0)).toBe(1);
    expect(computeCategoryDefaultColor(0.5)).toBe(6);
    expect(computeCategoryDefaultColor(10 / 11)).toBe(11);
    expect(computeCategoryDefaultColor(0.999999)).toBe(11);
  });

  test('the randint range counts 11 colors', () => {
    expect(CATEGORY_COLOR_MAX - CATEGORY_COLOR_MIN + 1).toBe(11);
    const colors = new Set<number>();
    for (let draw = 0; draw < 1; draw += 0.01) {
      colors.add(computeCategoryDefaultColor(draw));
    }
    expect(colors.size).toBe(11);
  });
});

describe('checkCategoryNameUnique (_name_uniq, :19-22)', () => {
  test('a duplicate tag name is rejected', () => {
    expect(checkCategoryNameUnique('Trainee', ['Trainee'])).toBe(CATEGORY_NAME_UNIQUE_MESSAGE);
  });

  test('a new tag name is accepted', () => {
    expect(checkCategoryNameUnique('Trainee', ['Remote', 'Senior'])).toBeNull();
    expect(checkCategoryNameUnique('Trainee', [])).toBeNull();
  });
});
