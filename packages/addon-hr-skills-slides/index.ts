// Public entry point: pure ports of the Odoo 20 hr_skills_slides bridge
// between hr_skills and slides. Implementation lives in lib/ and is private
// (packages/README.md). ORM wiring, views, data, security and DML are not
// ported; docs/diff/hr-skills-slides.md maps every method to ported, gap or
// out of scope.

export type {
  CoursesCompletion,
  CoursesCompletionValues,
  OpenCoursesAction,
} from './lib/hr-employee';
export { computeCoursesCompletionText, computeOpenCoursesAction } from './lib/hr-employee';

export { computePublicOpenCoursesAction } from './lib/hr-employee-public';

export {
  computeResumeLineChannelId,
  computeResumeLineCourseColor,
  computeResumeLineDuration,
  computeResumeLineNameFromChannel,
} from './lib/hr-resume-line';

export type {
  CompletedMembership,
  CompletionChannel,
  CompletionResumeLineValues,
  CourseEmployee,
  ExistingTrainingLineGroup,
  ResumeLineCreateValues,
} from './lib/slide-channel-partner';
export {
  computeCompletedCourseMessage,
  planCompletionResumeLines,
} from './lib/slide-channel-partner';

export type {
  AddMembersMessageValues,
  ChannelMember,
  ChatterPartner,
  ChatterUser,
  CourseChannel,
  CourseChatterMessage,
  LeftCourseMessageValues,
} from './lib/slide-channel';
export {
  computeLeftCourseMessage,
  computeSubscribedCourseMessage,
  planLeftCourseMessages,
  planSubscribedCourseMessages,
  selectPartnerChatterEmployeeIds,
} from './lib/slide-channel';
