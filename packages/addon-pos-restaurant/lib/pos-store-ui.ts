// Port of the POS-store UI decisions
// (odoo-old/addons/pos_restaurant/static/src/app/services/pos_store.js and the
// restaurant patches of the product screen, action pad and payment lines).
// They take plain values and return decisions or plans.

export interface AddCoursePlan {
  course: { index: number; name: string; backendCourseId: number | null };
  /** Second empty course created for the first course of a non-allocated order. */
  extraCourse: { index: number; name: string } | null;
  assignLinesToFirstCourse: boolean;
  selected: 'first' | 'extra';
  /** The course the service-fee lines are pinned to (always the last one). */
  serviceFeeCourse: 'first' | 'extra';
}

/**
 * The mutations of PosStore.addCourse as a plan: create the next course,
 * assign existing lines to the first course, optionally add an empty second
 * course and pin service fees to the last course.
 */
export function planAddCourse(input: {
  nextIndex: number;
  existingCourseCount: number;
  lineCount: number;
  useCourseAllocation: boolean;
  backendCourseId?: number | null;
  backendCourseName?: string | null;
}): AddCoursePlan {
  const { nextIndex, existingCourseCount, lineCount, useCourseAllocation } = input;
  const courseCountAfterCreate = existingCourseCount + 1;
  const assignLinesToFirstCourse = courseCountAfterCreate === 1 && lineCount > 0;
  const extraCourse =
    assignLinesToFirstCourse && !useCourseAllocation
      ? { index: nextIndex + 1, name: `Course ${nextIndex + 1}` }
      : null;
  return {
    course: {
      index: nextIndex,
      name: input.backendCourseName ?? `Course ${nextIndex}`,
      backendCourseId: input.backendCourseId ?? null,
    },
    extraCourse,
    assignLinesToFirstCourse,
    selected: extraCourse ? 'extra' : 'first',
    serviceFeeCourse: extraCourse ? 'extra' : 'first',
  };
}

export interface CategoryCourse {
  id: number;
  courseId?: number | null;
  courseSequence?: number | null;
}

/**
 * Candidate courses of a product: its category's courses sorted by sequence.
 * When the product belongs to the selected category, only that category is used.
 */
export function courseCandidatesForProduct(
  productCategoryIds: readonly number[],
  selectedCategory: CategoryCourse | null | undefined,
  categories: readonly CategoryCourse[],
): CategoryCourse[] {
  const chosen =
    selectedCategory && productCategoryIds.includes(selectedCategory.id)
      ? [selectedCategory]
      : categories.filter((category) => productCategoryIds.includes(category.id));
  return chosen
    .filter((category) => category.courseId != null)
    .sort((a, b) => (a.courseSequence ?? 0) - (b.courseSequence ?? 0));
}

/** First course with the given name (auto course allocation). */
export function findCourseByName<T extends { name?: string }>(
  courses: readonly T[],
  name: string,
): T | undefined {
  return courses.find((course) => course.name === name);
}

/** Total preparation change quantity of several orders. */
export function changeCount(preparationQuantities: readonly number[]): number {
  return preparationQuantities.reduce((total, quantity) => total + quantity, 0);
}

/** The save button is hidden for table orders. */
export function showSaveOrderButton(hasTable: boolean, superDecision: boolean): boolean {
  return !hasTable && superDecision;
}

export type UnsetTableAction = 'none' | 'remove' | 'pending' | 'sync' | 'sync-order';

/** What unsetTable does: remove an unbooked order, else flag and sync it. */
export function unsetTableAction(input: {
  hasOrder: boolean;
  isBooked: boolean;
  isDirty: boolean;
  isOrderTransferMode: boolean;
  previousScreen: string;
}): UnsetTableAction {
  const { hasOrder, isBooked, isDirty, isOrderTransferMode, previousScreen } = input;
  if (!hasOrder) {
    return 'none';
  }
  if (!isBooked) {
    return 'remove';
  }
  if (!isOrderTransferMode) {
    return isDirty ? 'pending' : 'sync';
  }
  return previousScreen !== 'FeedbackScreen' ? 'sync-order' : 'none';
}

/** The selected course when it is ready to fire. */
export function courseToFire<T extends { fired?: boolean; lineIds?: readonly string[] }>(
  selected: T | undefined,
): T | undefined {
  return selected && !selected.fired && (selected.lineIds?.length ?? 0) > 0 ? selected : undefined;
}

/** The order button shows when there is a note change or category changes. */
export function displayOrderButton(noteChange: boolean, categoryCount: number): boolean {
  return noteChange || categoryCount > 0;
}

/** The pay button is highlighted only when there is nothing left to send. */
export function highlightPay(input: {
  lineCount: number;
  displayOrderButton: boolean;
  totalQuantity: number;
  hasCourseToFire: boolean;
}): boolean {
  const { lineCount, displayOrderButton: showsOrderButton, totalQuantity, hasCourseToFire } = input;
  return lineCount > 0 && !showsOrderButton && totalQuantity > 0 && !hasCourseToFire;
}

/** The fire-course button only shows for a table order with a course to fire. */
export function displayFireCourseButton(input: {
  isDirectSale: boolean;
  hasCourses: boolean;
  hasCourseToFire: boolean;
}): boolean {
  const { isDirectSale, hasCourses, hasCourseToFire } = input;
  if (isDirectSale || !hasCourses) {
    return false;
  }
  return hasCourseToFire;
}

/** The add-course button: restaurant, not a refund, manual course allocation. */
export function showAddCourse(input: {
  isRestaurant: boolean;
  isRefund: boolean;
  useCourseAllocation: boolean;
  showRemainingButtons?: boolean;
}): boolean {
  const { isRestaurant, isRefund, useCourseAllocation, showRemainingButtons = false } = input;
  return isRestaurant && !showRemainingButtons && !isRefund && !useCourseAllocation;
}

/** The transfer-course button needs a course or an order line to transfer. */
export function showTransferCourse(
  hasCourses: boolean,
  hasSelectedCourse: boolean,
  hasSelectedOrderline: boolean,
): boolean {
  if (!hasCourses) {
    return false;
  }
  return hasSelectedCourse || hasSelectedOrderline;
}

/** New amount when adjusting a payment line to the order's due amount. */
export function adjustedPaymentAmount(
  previousAmount: number,
  totalDue: number,
  amountPaid: number,
): number {
  return previousAmount + (totalDue - amountPaid);
}

/** The adjust-amount action is offered for a paid/refunded line below the order total. */
export function canAdjustAmountAction(input: {
  stateId: string;
  canBeAdjusted: boolean;
  amountPaid: number;
  priceIncl: number;
}): boolean {
  const { stateId, canBeAdjusted, amountPaid, priceIncl } = input;
  return (stateId === 'paid' || stateId === 'refunded') && canBeAdjusted && amountPaid < priceIncl;
}
