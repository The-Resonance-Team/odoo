// Pure parts of the hr_skills_slides extension of slide.channel.partner.
// Source: odoo-old/addons/hr_skills_slides/models/slide_channel.py
//   _post_completion_update_hook :12-53
//   _send_completed_mail         :55-64
// Odoo tests: odoo-old/addons/hr_skills_slides/tests/test_hr_skills_slides.py
//   test_add_resume_line_after_complete :43-57
//   test_remove_resume_line_no_readd    :101-116
// The searches, the _read_group, the create and the message_post stay in the
// caller; this file plans their values.

import type { CalendarDate } from '@odoo/addon-hr';

import { courseLink } from './markup';

export interface CompletionChannel {
  readonly channelId: bigint;
  readonly name: string;
  /** `channel.description` after html2plaintext; the conversion is not ported. */
  readonly descriptionPlaintext: string;
}

/** One `slide.channel.partner` record of the hook's recordset. */
export interface CompletedMembership {
  readonly partnerId: bigint;
  readonly memberStatus: string;
  readonly channel: CompletionChannel;
}

export interface CourseEmployee {
  readonly employeeId: bigint;
  /** `user_id.partner_id`; null when the employee has no user partner. */
  readonly partnerId: bigint | null;
}

/** One `_read_group` row of the existing training resume lines. */
export interface ExistingTrainingLineGroup {
  readonly employeeId: bigint;
  /** `channel_id:array_agg`, ordered by line id (odoo/orm/models.py:336). */
  readonly channelIds: readonly bigint[];
}

export interface CompletionResumeLineValues {
  /** The `completed` argument of the hook. */
  readonly completed: boolean;
  readonly memberships: readonly CompletedMembership[];
  /** The `hr.employee` search result (`user_id.partner_id in ...`), in its order. */
  readonly employees: readonly CourseEmployee[];
  readonly existingLineGroups: readonly ExistingTrainingLineGroup[];
  /** `hr_skills.resume_type_training` id; null when the reference is missing. */
  readonly lineTypeId: bigint | null;
  /** `fields.Date.today()`: the server date, not the user's timezone date. */
  readonly today: CalendarDate;
}

/** The values Odoo passes to `hr.resume.line.create` (:42-50). */
export interface ResumeLineCreateValues {
  readonly employeeId: bigint;
  readonly name: string;
  readonly dateStart: CalendarDate;
  readonly description: string;
  readonly lineTypeId: bigint | null;
  readonly courseType: 'elearning';
  readonly channelId: bigint;
}

/**
 * `_post_completion_update_hook` (:12-53) for the resume-line branch: only a
 * completed update creates lines, one per employee whose user partner has a
 * completed membership, and only when no training line of that channel exists
 * for the employee. The dict comprehensions keep the last value of a repeated
 * key (:19-22, :31-35), and the employee's channel lookup would raise on an
 * employee missing from the dict, so an inconsistent search result throws.
 */
export function planCompletionResumeLines(
  values: CompletionResumeLineValues,
): readonly ResumeLineCreateValues[] {
  if (!values.completed) return [];
  const completedMemberships = values.memberships.filter(
    (membership) => membership.memberStatus === 'completed',
  );
  if (completedMemberships.length === 0) return [];

  const partnerHasCompleted = new Map<bigint, CompletionChannel>();
  for (const membership of completedMemberships) {
    partnerHasCompleted.set(membership.partnerId, membership.channel);
  }
  if (values.employees.length === 0) return [];

  const linesByEmployee = new Map<bigint, readonly bigint[]>();
  for (const group of values.existingLineGroups) {
    linesByEmployee.set(group.employeeId, group.channelIds);
  }

  const creates: ResumeLineCreateValues[] = [];
  for (const employee of values.employees) {
    const channel =
      employee.partnerId === null ? undefined : partnerHasCompleted.get(employee.partnerId);
    if (!channel) {
      throw new Error(`employee ${employee.employeeId} has no completed course partner`);
    }
    if ((linesByEmployee.get(employee.employeeId) ?? []).includes(channel.channelId)) continue;
    creates.push({
      employeeId: employee.employeeId,
      name: channel.name,
      dateStart: values.today,
      description: channel.descriptionPlaintext,
      lineTypeId: values.lineTypeId,
      courseType: 'elearning',
      channelId: channel.channelId,
    });
  }
  return creates;
}

/**
 * `_('The employee has completed the course %s', link)` (:59-63); the
 * `env.user.employee_ids` guard and the message_post are the caller's.
 */
export function computeCompletedCourseMessage(channelName: string, channelUrl: string): string {
  return `The employee has completed the course ${courseLink(channelName, channelUrl)}`;
}
