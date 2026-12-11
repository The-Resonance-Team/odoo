// Pure ports of the hr_skills_slides extension of hr.employee.
// Source: odoo-old/addons/hr_skills_slides/models/hr_employee.py
//   _compute_courses_completion_text :18-31
//   action_open_courses              :33-39
// No Odoo unit test asserts these computes; the cases derive from the
// source. The related fields (:10-16) are ORM storage and stay out of scope.

export interface CoursesCompletionValues {
  /** `user_partner_id`; null is Odoo's empty many2one. */
  readonly userPartnerId: bigint | null;
  /** `subscribed_courses`, related `user_partner_id.slide_channel_ids`. */
  readonly subscribedCourseIds: readonly bigint[];
  /** `user_partner_id.slide_channel_completed_ids`. */
  readonly completedCourseIds: readonly bigint[];
}

export interface CoursesCompletion {
  /** `courses_completion_text`; null is Odoo's False Char. */
  readonly coursesCompletionText: string | null;
  readonly hasSubscribedCourses: boolean;
}

/**
 * `_compute_courses_completion_text` (:18-31): an employee without a user
 * partner gets both values empty; otherwise the text is
 * `"%(completed)s / %(total)s"` and the flag is `total > 0`. The gettext
 * lookup is the identity on the en_US source.
 */
export function computeCoursesCompletionText(values: CoursesCompletionValues): CoursesCompletion {
  if (values.userPartnerId === null) {
    return { coursesCompletionText: null, hasSubscribedCourses: false };
  }
  const total = values.subscribedCourseIds.length;
  return {
    coursesCompletionText: `${values.completedCourseIds.length} / ${total}`,
    hasSubscribedCourses: total > 0,
  };
}

export interface OpenCoursesAction {
  readonly type: 'ir.actions.act_url';
  readonly target: 'self';
  readonly url: string;
}

/**
 * `action_open_courses` (:33-39): the URL action opening the user profile of
 * `self.user_id`. Python's `'%s' % False` renders 'False', kept here for a
 * missing user.
 */
export function computeOpenCoursesAction(userId: bigint | null): OpenCoursesAction {
  return {
    type: 'ir.actions.act_url',
    target: 'self',
    url: `/profile/user/${userId === null ? 'False' : String(userId)}`,
  };
}
