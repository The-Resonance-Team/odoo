// Public entry point: pure ports of Odoo 20 website_crm_sms (the
// website.visitor SMS composer decisions). Implementation lives in lib/ and is
// private (packages/README.md). Recordsets, the website_crm lead field, the
// website_sms composer action, i18n and ORM/DML are not ported;
// docs/diff/website_crm_sms.md maps every method to ported, gap or out of
// scope.

export type { CrmLeadType, SmsComposerLead } from './lib/lead-confidence';
export { selectSmsComposerLead } from './lib/lead-confidence';

export type {
  LeadSmsComposerContext,
  SmsComposerCheckInput,
  SmsComposerContext,
  SmsComposerPrepareInput,
} from './lib/visitor-sms';
export { checkForSmsComposer, prepareSmsComposerContext } from './lib/visitor-sms';
