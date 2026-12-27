// Pure port of pos_restaurant_loyalty's reward-line course assignment.
// Source: odoo-old/addons/pos_restaurant_loyalty/static/src/overrides/models/loyalty_reward.js
// (pinned 67611077d3ee).

/**
 * The course value attached to a POS order line. In Odoo this is a restaurant
 * course record; the bridge only forwards it, so the value is opaque.
 */
export type CourseValue = unknown;

/** Minimal order course context read by the bridge. */
export interface RewardCourseContext {
  /** True when the restaurant order is in course mode. */
  readonly hasCourses: boolean;
  /**
   * The active/last course of the order. Read only when `hasCourses` is true,
   * mirroring `order.getLastCourse()`.
   */
  readonly lastCourseId?: CourseValue;
}

/**
 * A reward line value before restaurant course assignment. The bridge adds a
 * `course_id` when courses are active and preserves every other field.
 */
export type RewardLineValue = Record<string, unknown>;

/**
 * Assign the order's last course to reward lines produced by loyalty.
 *
 * Odoo patches `LoyaltyReward.getRewardLines`: when the order has courses,
 * every returned line gets `course_id = order.getLastCourse()`. When the
 * order has no courses, the lines are returned unchanged.
 *
 * The function returns new line objects and never mutates the input lines.
 */
export function stampRewardLinesWithLastCourse<T extends RewardLineValue>(
  lineValues: readonly T[],
  context: RewardCourseContext,
): Array<T & { course_id?: CourseValue }> {
  if (!context.hasCourses) {
    return lineValues.map((line) => ({ ...line }));
  }
  const course = context.lastCourseId;
  return lineValues.map((line) => ({ ...line, course_id: course }));
}
