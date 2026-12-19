// Public entry point: pure ports of Odoo 20 website_sms. Implementation lives in
// lib/ and is private (packages/README.md). Views, i18n, the manifest and
// ORM/DML are not ported; docs/diff/website-sms.md maps every method to ported,
// gap or out of scope.

export type {
  SendSmsAction,
  SendSmsActionContext,
  SendSmsActionFailure,
  SendSmsActionInput,
  SendSmsActionPlan,
  SmsComposerContext,
  WebsiteVisitorSmsRecord,
} from './lib/visitor-sms';

export {
  checkForSmsComposer,
  NO_PHONE_MESSAGE,
  planSendSmsAction,
  prepareSmsComposerContext,
} from './lib/visitor-sms';
