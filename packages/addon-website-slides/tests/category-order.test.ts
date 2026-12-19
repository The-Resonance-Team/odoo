import { describe, expect, test } from 'bun:test';

import { assignCategoryIds, categorizeSlides, moveCategorySlides, nextCategoryId } from '../index';

// Odoo 20 source: website_slides/models/slide_slide.py:196-220,1321-1333 and
// slide_channel.py:975-1030. Odoo cases: tests/test_slide_slide.py
// (category completion) and test_statistics.py (category statistics).

describe('assignCategoryIds (_compute_category_id, slide_slide.py:196-220)', () => {
  test('a slide belongs to the last category before it in (sequence, category first) order', () => {
    expect(
      assignCategoryIds([
        { id: 1n, sequence: 1, isCategory: true },
        { id: 2n, sequence: 2, isCategory: false },
        { id: 3n, sequence: 3, isCategory: false },
        { id: 4n, sequence: 3, isCategory: true },
        { id: 5n, sequence: 4, isCategory: false },
      ]),
    ).toEqual([
      { slideId: 2n, categoryId: 1n },
      // The category (3, False) sorts before the slide (3, True).
      { slideId: 3n, categoryId: 4n },
      { slideId: 5n, categoryId: 4n },
    ]);
  });

  test('slides before the first category are uncategorized', () => {
    expect(
      assignCategoryIds([
        { id: 1n, sequence: 1, isCategory: false },
        { id: 2n, sequence: 2, isCategory: true },
      ]),
    ).toEqual([{ slideId: 1n, categoryId: null }]);
  });
});

describe('categorizeSlides (_get_categorized_slides, slide_channel.py:975-1018)', () => {
  const categories = [
    { id: 10n, name: 'A', slugName: 'a-10' },
    { id: 20n, name: 'B', slugName: 'b-20' },
    { id: 30n, name: 'C', slugName: 'c-30' },
  ];
  const slides = [
    { id: 1n, categoryId: null },
    { id: 2n, categoryId: 10n },
    { id: 3n, categoryId: 10n },
    { id: 4n, categoryId: 20n },
  ];

  test('uncategorized slides come first, then the categories in order', () => {
    expect(categorizeSlides({ categories, slides })).toEqual([
      {
        categoryId: null,
        id: null,
        name: 'Uncategorized',
        slugName: 'Uncategorized',
        totalSlides: 1,
        slideIds: [1n],
      },
      { categoryId: 10n, id: 10n, name: 'A', slugName: 'a-10', totalSlides: 2, slideIds: [2n, 3n] },
      { categoryId: 20n, id: 20n, name: 'B', slugName: 'b-20', totalSlides: 1, slideIds: [4n] },
      { categoryId: 30n, id: 30n, name: 'C', slugName: 'c-30', totalSlides: 0, slideIds: [] },
    ]);
  });

  test('empty categories are dropped when forceVoid is false', () => {
    const groups = categorizeSlides({ categories, slides, forceVoid: false });
    expect(groups.map((group) => group.categoryId)).toEqual([null, 10n, 20n]);
  });

  test('limit and offset slice every group like Python', () => {
    const groups = categorizeSlides({ categories, slides, limit: 1, offset: 1 });
    expect(groups).toEqual([
      {
        categoryId: null,
        id: null,
        name: 'Uncategorized',
        slugName: 'Uncategorized',
        totalSlides: 1,
        slideIds: [],
      },
      { categoryId: 10n, id: 10n, name: 'A', slugName: 'a-10', totalSlides: 2, slideIds: [3n] },
      { categoryId: 20n, id: 20n, name: 'B', slugName: 'b-20', totalSlides: 1, slideIds: [] },
      { categoryId: 30n, id: 30n, name: 'C', slugName: 'c-30', totalSlides: 0, slideIds: [] },
    ]);
  });
});

describe('nextCategoryId (_get_next_category, slide_slide.py:1321-1333)', () => {
  const base = {
    channelCategoryIds: [10n, 20n],
    categoryId: null as bigint | null,
    userHasCompletedCategory: false,
    uncategorizedSlidesCompleted: false,
  };

  test('without categories there is no next one', () => {
    expect(nextCategoryId({ ...base, channelCategoryIds: [] })).toBeNull();
  });

  test('all uncategorized slides done opens the first category', () => {
    expect(nextCategoryId({ ...base, uncategorizedSlidesCompleted: true })).toBe(10n);
    expect(nextCategoryId(base)).toBeNull();
  });

  test('a completed category opens the next one', () => {
    expect(nextCategoryId({ ...base, categoryId: 10n, userHasCompletedCategory: true })).toBe(20n);
    expect(nextCategoryId({ ...base, categoryId: 20n, userHasCompletedCategory: true })).toBeNull();
    expect(
      nextCategoryId({ ...base, categoryId: 10n, userHasCompletedCategory: false }),
    ).toBeNull();
  });
});

describe('moveCategorySlides (slide_channel.py:1020-1030)', () => {
  test('the category block is inserted before the new category', () => {
    expect(
      moveCategorySlides({
        allSlideIds: [1n, 2n, 3n, 4n],
        categorySlideIds: [2n, 3n],
        newCategoryId: 4n,
      }),
    ).toEqual([1n, 2n, 3n, 4n]);
    expect(
      moveCategorySlides({
        allSlideIds: [1n, 2n, 3n, 4n],
        categorySlideIds: [2n, 3n],
        newCategoryId: 1n,
      }),
    ).toEqual([2n, 3n, 1n, 4n]);
  });

  test('without a new category the block goes first', () => {
    expect(
      moveCategorySlides({
        allSlideIds: [1n, 2n, 3n],
        categorySlideIds: [2n, 3n],
        newCategoryId: null,
      }),
    ).toEqual([2n, 3n, 1n]);
  });

  test('an empty category changes nothing', () => {
    expect(
      moveCategorySlides({ allSlideIds: [1n], categorySlideIds: [], newCategoryId: 1n }),
    ).toEqual([1n]);
  });

  test('a category outside the channel order is an error', () => {
    expect(() =>
      moveCategorySlides({ allSlideIds: [1n, 2n], categorySlideIds: [2n], newCategoryId: 9n }),
    ).toThrow();
  });
});
