// Public entry point: pure ports of Odoo 20 hr_recruitment_sms. Implementation
// lives in lib/ and is private (packages/README.md). The ir.actions.act_window
// lookup, views, data, i18n and ORM/DML are not ported;
// docs/diff/hr-recruitment-sms.md maps every method to ported, gap or out of
// scope.

export type { ApplicantSendSmsContext, SmsComposerAction } from './lib/applicant-send-sms';

export { buildApplicantSendSmsContext, planApplicantSendSmsAction } from './lib/applicant-send-sms';
