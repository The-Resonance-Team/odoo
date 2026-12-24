// Port of the POS data loading declarations
// (odoo-old/addons/pos_restaurant/models/*.py). The ORM methods that consume
// them stay with the caller; these are the field lists, domains, model lists
// and dependencies added by the restaurant addon to the base point_of_sale
// ones.

/** Extra pos.category fields (pos_category.py). */
export const POS_CATEGORY_LOAD_FIELDS = ['course_id'] as const;

/** Extra pos.order.line fields (pos_order_line.py). */
export const POS_ORDER_LINE_LOAD_FIELDS = ['course_id'] as const;

/** Extra pos.preset fields (pos_preset.py). */
export const POS_PRESET_LOAD_FIELDS = ['use_guest'] as const;

/** pos.course fields (pos_course.py). */
export const POS_COURSE_LOAD_FIELDS = ['name', 'sequence', 'category_ids'] as const;

/** restaurant.floor fields (pos_restaurant.py). */
export const RESTAURANT_FLOOR_LOAD_FIELDS = [
  'name',
  'table_ids',
  'sequence',
  'pos_config_ids',
] as const;

/** restaurant.table fields (pos_restaurant.py). */
export const RESTAURANT_TABLE_LOAD_FIELDS = [
  'table_number',
  'parent_id',
  'parent_side',
  'floor_id',
  'seats',
  'active',
] as const;

/** restaurant.order.course fields (restaurant_order_course.py). */
export const RESTAURANT_ORDER_COURSE_LOAD_FIELDS = [
  'name',
  'course_id',
  'uuid',
  'fired',
  'order_id',
  'line_ids',
  'index',
  'write_date',
] as const;

/** Data models added to a restaurant session (pos_session.py). */
export const RESTAURANT_POS_SESSION_MODELS = [
  'restaurant.floor',
  'restaurant.table',
  'restaurant.order.course',
  'pos.course',
] as const;

/** restaurant.order.course depends on pos.order (restaurant_order_course.py). */
export const RESTAURANT_ORDER_COURSE_LOAD_DEPENDENCIES = ['pos.order'] as const;

/** `super()._load_pos_data_fields(config) + extra` of a patched model. */
export function extendLoadFields<T>(base: readonly T[], extra: readonly T[]): T[] {
  return [...base, ...extra];
}

/** The session's loaded models: the restaurant ones are appended when enabled. */
export function posSessionModels(baseModels: readonly string[], isRestaurant: boolean): string[] {
  if (isRestaurant) {
    return [...baseModels, ...RESTAURANT_POS_SESSION_MODELS];
  }
  return [...baseModels];
}

export type DomainLeaf = [field: string, operator: string, value: unknown];
export type Domain = DomainLeaf[];

/**
 * Categories a course is loaded for: the config's available categories when it
 * limits them, every category otherwise (pos_course.py).
 */
export function courseCategoryFilter(
  availableCategoryIds: readonly number[],
  allCategoryIds: readonly number[],
): number[] {
  return availableCategoryIds.length > 0 ? [...availableCategoryIds] : [...allCategoryIds];
}

/** restaurant.floor is loaded for one POS config. */
export function restaurantFloorLoadDomain(configId: number): Domain {
  return [['pos_config_ids', '=', configId]];
}

/** restaurant.table is loaded when active and on one of the config's floors. */
export function restaurantTableLoadDomain(floorIds: readonly number[]): Domain {
  return [
    ['active', '=', true],
    ['floor_id', 'in', [...floorIds]],
  ];
}

/** restaurant.order.course is loaded for the session's orders. */
export function orderCourseLoadDomain(orderIds: readonly number[]): Domain {
  return [['order_id', 'in', [...orderIds]]];
}
