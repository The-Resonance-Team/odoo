// Public entry point: pure ports of Odoo 20 mail_tracking_sms. Implementation
// lives in lib/ and is private (packages/README.md). Views, security, i18n,
// ORM/DML and the sidecar storage are not ported; docs/diff/mail_tracking_sms.md
// maps every method to ported or out of scope.

export { SOURCE_SMS_TEMPLATE_FIELD } from './lib/field-names';

export {
  getMessageCreateValidFieldNames,
  getLogValidParameters,
} from './lib/field-names';

export {
  prepareSmsCommentValues,
  prepareMassLogValues,
} from './lib/sms-composer';
