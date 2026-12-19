// Public entry point: pure ports of Odoo 20 crm_sms. Implementation lives in
// lib/ and is private (packages/README.md). At the pin crm_sms has no Python
// model code: it adds two SMS composer actions and a template record rule to
// crm, and its phone test exercises crm/phone_validation behavior already
// ported elsewhere. The action records, views, ACLs, i18n and ORM/DML are not
// ported; docs/diff/crm-sms.md maps every method to ported, gap or out of
// scope.

export type {
  CrmLeadSmsComposerCommentAction,
  CrmLeadSmsComposerCommentContext,
  CrmLeadSmsComposerMassAction,
  CrmLeadSmsComposerMassContext,
} from './lib/lead-sms-composer';

export {
  buildCrmLeadSmsComposerCommentContext,
  buildCrmLeadSmsComposerMassContext,
  planCrmLeadSmsComposerCommentAction,
  planCrmLeadSmsComposerMassAction,
} from './lib/lead-sms-composer';

export type { CrmSmsTemplateModel } from './lib/sms-template-access';

export {
  buildCrmSmsTemplateAccessDomain,
  CRM_SMS_TEMPLATE_MODELS,
  isCrmSmsTemplateTargetModel,
} from './lib/sms-template-access';
