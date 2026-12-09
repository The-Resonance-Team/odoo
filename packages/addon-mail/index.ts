// Public entry point: pure ports of Odoo 20 mail.activity and
// mail.activity.type computes. Implementation lives in lib/ and is private
// (packages/README.md). ORM wiring, access rules, notifications, mail
// templates and DML are not ported; docs/diff/mail-activity.md maps every
// method to ported, gap or out of scope.

export type { CalendarDate } from './lib/calendar-date';

export type { ActivityState, StateFromDateInput, StateInput } from './lib/activity-state';
export { computeState, computeStateFromDate } from './lib/activity-state';

export type { PhoneInput } from './lib/activity-phone';
export { computePhone } from './lib/activity-phone';

export type {
  CanWriteInput,
  DateDeadlineInput,
  DateDoneInput,
  NoteInput,
  ResNameInput,
  RoleIdInput,
  SummaryInput,
  UserIdInput,
} from './lib/mail-activity';
export {
  computeCanWrite,
  computeDateDeadline,
  computeDateDone,
  computeDisplayName,
  computeNote,
  computeResName,
  computeRoleId,
  computeSummary,
  computeUserId,
} from './lib/mail-activity';

export type {
  ActivityTypeDeadlineInput,
  DelayFrom,
  DelayLabelInput,
  DelayUnit,
} from './lib/activity-type';
export {
  computeDelayLabel,
  computeInitialResModel,
  computeResModelChange,
  getDateDeadline,
} from './lib/activity-type';
