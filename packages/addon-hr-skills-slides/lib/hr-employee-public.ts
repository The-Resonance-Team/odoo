// Pure port of the hr_skills_slides extension of hr.employee.public.
// Source: odoo-old/addons/hr_skills_slides/models/hr_employee_public.py
//   action_open_courses :12-15
// The related fields (:9-10) are ORM plumbing and stay out of scope.

import type { OpenCoursesAction } from './hr-employee';
import { computeOpenCoursesAction } from './hr-employee';

/**
 * `action_open_courses` (:12-15): only the current user's own employee
 * opens the courses. `is_user` is the public employee's compute
 * (hr_employee_public.py:160-163: `employee.id == env.user.employee_id.id`);
 * it and the employee's `user_id` are inputs.
 */
export function computePublicOpenCoursesAction(
  isUser: boolean,
  userId: bigint | null,
): OpenCoursesAction | null {
  return isUser ? computeOpenCoursesAction(userId) : null;
}
