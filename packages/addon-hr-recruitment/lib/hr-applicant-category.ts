// Pure port of Odoo 20 hr.applicant.category field behavior.
// Source: odoo-old/addons/hr_recruitment/models/hr_applicant_category.py
// (pinned 67611077d3ee). The random source and the SQL unique index stay in
// the caller.

/** `randint(1, 11)` bounds (:13-14), both included. */
export const CATEGORY_COLOR_MIN = 1;
export const CATEGORY_COLOR_MAX = 11;

/**
 * `_get_default_color` (:13-14) draws `randint(1, 11)`, with the random
 * source as an input: `random` is a uniform draw in [0, 1) and the result is
 * the integer `randint(1, 11)` would return for it.
 */
export function computeCategoryDefaultColor(random: number): number {
  return CATEGORY_COLOR_MIN + Math.floor(random * (CATEGORY_COLOR_MAX - CATEGORY_COLOR_MIN + 1));
}

export const CATEGORY_NAME_UNIQUE_MESSAGE = 'Tag name already exists!';

/**
 * `_name_uniq` (:19-22): `unique (name)`. `existingNames` are the other rows;
 * the caller excludes the record itself.
 */
export function checkCategoryNameUnique(
  name: string,
  existingNames: Iterable<string>,
): string | null {
  for (const existing of existingNames) {
    if (existing === name) {
      return CATEGORY_NAME_UNIQUE_MESSAGE;
    }
  }
  return null;
}
