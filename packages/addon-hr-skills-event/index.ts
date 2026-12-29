// Public entry point: pure ports of the Odoo 20 hr_skills_event bridge
// between hr_skills and event. Implementation lives in lib/ and is private
// (packages/README.md). ORM wiring, views, data, security and DML are not
// ported; docs/diff/hr_skills_event.md maps every method to ported, gap or
// out of scope.

export type {
  OnsiteEmployee,
  OnsiteEvent,
  OnsiteRegistrationInput,
  OnsiteRegistrationValues,
} from './lib/event-registration';
export { HR_SKILLS_EVENT_ADD_EMPLOYEE, planOnsiteRegistrations } from './lib/event-registration';

export type { RegistrationPartnerEmployees } from './lib/event-domain';
export {
  isOnsiteEvent,
  isOnsiteEventForEmployee,
  ONSITE_EVENT_ACTION_DOMAIN,
  resumeLineEventDomain,
} from './lib/event-domain';

export {
  computeResumeLineEventColor,
  computeResumeLineEventId,
  computeResumeLineNameFromEvent,
  ONSITE_COURSE_TYPE,
  ONSITE_COURSE_TYPE_SELECTION,
  ONSITE_RESUME_LINE_COLOR,
} from './lib/hr-resume-line';
