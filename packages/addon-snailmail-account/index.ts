// Public entry point: pure ports of Odoo 20 snailmail_account. Implementation
// lives in lib/ and is private (packages/README.md). ORM, recordsets, env,
// snailmail letter services, reports, views and translations are out of scope;
// docs/diff/snailmail_account.md maps every method to ported or out of scope.

export {
  SNAILMAIL_SENDING_LABEL,
  SNAILMAIL_SENDING_METHOD,
  getPortalInvoiceSendingMethods,
  getSnailmailSendingMethodSelection,
} from './lib/constants';

export type { SnailmailInvalidAddressAlert, SnailmailMove } from './lib/alerts';
export { buildInvalidAddressAlert } from './lib/alerts';

export type { SnailmailLetterPlan, SnailmailLetterValues, SnailmailSendMove } from './lib/letter';
export {
  isSnailmailApplicable,
  planSnailmailLetters,
  prepareSnailmailLetterValues,
} from './lib/letter';
