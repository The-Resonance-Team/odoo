// Pure ports of the ordering helpers of Odoo 20 website_slides.
// Sources: odoo-old/addons/website_slides/models/slide_slide.py
// (_compute_category_id) and slide_channel.py (_get_categorized_slides,
// _move_category_slides, _get_next_category). The sequence writes stay in the
// ORM; the ordering decisions are ported.

/**
 * `_compute_category_id` (slide_slide.py:196-220): slides are walked in
 * `(sequence, not is_category)` order (stable, so a category precedes a slide
 * with the same sequence) and each content slide belongs to the last category
 * seen, or to no category before the first one.
 */
export function assignCategoryIds(
  slides: readonly {
    readonly id: bigint;
    readonly sequence: number;
    readonly isCategory: boolean;
  }[],
): { readonly slideId: bigint; readonly categoryId: bigint | null }[] {
  const sorted = [...slides].sort((left, right) => {
    if (left.sequence !== right.sequence) return left.sequence - right.sequence;
    // Python key: (sequence, not is_category) -> a category sorts first.
    return Number(!left.isCategory) - Number(!right.isCategory);
  });
  const result: { slideId: bigint; categoryId: bigint | null }[] = [];
  let currentCategoryId: bigint | null = null;
  for (const slide of sorted) {
    if (slide.isCategory) {
      currentCategoryId = slide.id;
    } else {
      result.push({ slideId: slide.id, categoryId: currentCategoryId });
    }
  }
  return result;
}

/** One category group of `_get_categorized_slides`. */
export interface CategorizedSlidesGroup {
  readonly categoryId: bigint | null;
  readonly id: bigint | null;
  readonly name: string;
  readonly slugName: string;
  readonly totalSlides: number;
  readonly slideIds: readonly bigint[];
}

/**
 * `_get_categorized_slides` (slide_channel.py:975-1018): the channel
 * structure is the list of its categories in natural order, each with its
 * slides sliced by the same offset/limit, and the uncategorized slides first
 * (they have the lowest sequences). Empty categories are kept only when
 * `forceVoid` is set. Odoo's slice end `limit + offset or len` means "all"
 * when the sum is zero.
 */
export function categorizeSlides(values: {
  readonly categories: readonly {
    readonly id: bigint;
    readonly name: string;
    readonly slugName: string;
  }[];
  readonly slides: readonly { readonly id: bigint; readonly categoryId: bigint | null }[];
  readonly forceVoid?: boolean;
  readonly limit?: number | null;
  readonly offset?: number | null;
}): CategorizedSlidesGroup[] {
  const forceVoid = values.forceVoid ?? true;
  const offset = values.offset ?? 0;
  const limit = values.limit ?? 0;
  const slice = (ids: readonly bigint[]): readonly bigint[] => {
    const start = offset;
    const end = limit + offset || ids.length;
    return ids.slice(start, end);
  };

  const groups: CategorizedSlidesGroup[] = values.categories
    .map((category) => {
      const slideIds = values.slides
        .filter((slide) => slide.categoryId === category.id)
        .map((slide) => slide.id);
      return {
        categoryId: category.id,
        id: category.id,
        name: category.name,
        slugName: category.slugName,
        totalSlides: slideIds.length,
        slideIds: slice(slideIds),
      };
    })
    .filter((group) => forceVoid || group.totalSlides > 0);

  const uncategorizedIds = values.slides
    .filter((slide) => slide.categoryId === null)
    .map((slide) => slide.id);
  if (uncategorizedIds.length > 0 || forceVoid) {
    groups.unshift({
      categoryId: null,
      id: null,
      name: 'Uncategorized',
      slugName: 'Uncategorized',
      totalSlides: uncategorizedIds.length,
      slideIds: slice(uncategorizedIds),
    });
  }
  return groups;
}

/**
 * `_get_next_category` (slide_slide.py:1321-1333): the first category when
 * all uncategorized slides are done, or the category after the current one
 * when it is done, or nothing.
 */
export function nextCategoryId(values: {
  readonly channelCategoryIds: readonly bigint[];
  readonly categoryId: bigint | null;
  readonly userHasCompletedCategory: boolean;
  readonly uncategorizedSlidesCompleted: boolean;
}): bigint | null {
  const categoryIds = values.channelCategoryIds;
  if (categoryIds.length === 0) return null;
  if (values.categoryId === null && values.uncategorizedSlidesCompleted) {
    return categoryIds[0] as bigint;
  }
  if (
    values.userHasCompletedCategory &&
    values.categoryId !== null &&
    categoryIds.includes(values.categoryId) &&
    values.categoryId !== categoryIds[categoryIds.length - 1]
  ) {
    return categoryIds[categoryIds.indexOf(values.categoryId) + 1] as bigint;
  }
  return null;
}

/**
 * `_move_category_slides` (slide_channel.py:1020-1030): the category's slides
 * are inserted before the new category in the channel order (or at the front
 * when there is no new category). The caller writes the sequences; this
 * returns the ordered slide ids. Odoo raises when the new category is not in
 * the channel order; this port throws an Error instead.
 */
export function moveCategorySlides(values: {
  readonly allSlideIds: readonly bigint[];
  readonly categorySlideIds: readonly bigint[];
  readonly newCategoryId: bigint | null;
}): readonly bigint[] {
  if (values.categorySlideIds.length === 0) return values.allSlideIds;
  const categoryIds = new Set(values.categorySlideIds);
  const truncated = values.allSlideIds.filter((slideId) => !categoryIds.has(slideId));
  if (values.newCategoryId === null) {
    return [...values.categorySlideIds, ...truncated];
  }
  const placeIndex = truncated.indexOf(values.newCategoryId);
  if (placeIndex < 0) {
    throw new Error(`Category ${values.newCategoryId} is not in the channel slide order`);
  }
  return [
    ...truncated.slice(0, placeIndex),
    ...values.categorySlideIds,
    ...truncated.slice(placeIndex),
  ];
}
