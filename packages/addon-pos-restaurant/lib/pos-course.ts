// Port of the POS course decisions
// (odoo-old/addons/pos_restaurant/static/src/app/models/restaurant_order_course.js,
// pos_order_line.js course bits and models/pos_course.py).

export interface OrderCourseLike {
  uuid: string;
  index: number;
  name?: string;
  fired?: boolean;
  lineIds?: readonly string[];
}

/** A course is empty when it has no order line. */
export function courseIsEmpty(lineIds: readonly string[] | undefined): boolean {
  return (lineIds?.length ?? 0) === 0;
}

/** A course can be fired when it is not fired yet and has lines. */
export function courseIsReadyToFire(
  fired: boolean | undefined,
  lineIds: readonly string[] | undefined,
): boolean {
  return !fired && !courseIsEmpty(lineIds);
}

/** Whether this course is the order's selected course. */
export function courseIsSelected(
  selectedCourseUuid: string | null | undefined,
  courseUuid: string,
): boolean {
  return selectedCourseUuid === courseUuid;
}

/**
 * Course compatibility of two order lines before merging
 * (pos_order_line.canBeMergedWith): a line with a course only merges with a
 * line of the same course, and a line without one only with another without.
 */
export function canMergeOnCourse(
  courseUuid: string | null | undefined,
  otherCourseUuid: string | null | undefined,
): boolean {
  if (courseUuid) {
    return courseUuid === otherCourseUuid;
  }
  return !otherCourseUuid;
}

export interface CourseInfo {
  index: number;
  name: string;
}

/** `{index, name}` of a line's course, null when it has none. */
export function courseInfo(course: OrderCourseLike | null | undefined): CourseInfo | null {
  if (!course) {
    return null;
  }
  return { index: course.index, name: course.name ?? '' };
}

/** First non-fired course, else the last one (ensureCourseSelection). */
export function ensureCourseSelection<T extends { fired?: boolean }>(
  courses: readonly T[],
): T | undefined {
  if (courses.length === 0) {
    return undefined;
  }
  const nonFiredCourse = courses.find((course) => !course.fired);
  return nonFiredCourse ?? courses[courses.length - 1];
}

/** The course matching the selected uuid (getSelectedCourse). */
export function selectedCourse<T extends { uuid: string }>(
  courses: readonly T[],
  selectedCourseUuid: string | null | undefined,
): T | undefined {
  if (!selectedCourseUuid) {
    return undefined;
  }
  return courses.find((course) => course.uuid === selectedCourseUuid);
}
