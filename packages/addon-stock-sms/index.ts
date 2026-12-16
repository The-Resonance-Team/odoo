// Public entry point: pure ports of Odoo 20 stock_sms. Implementation lives in
// lib/ and is private (packages/README.md). Views, data, the confirm wizard,
// the post-init/uninstall hooks and ORM/DML are not ported;
// docs/diff/stock-sms.md maps every method to ported or out of scope.

export type {
  PreActionDoneHookOptions,
  PreActionDoneHookPlan,
  WarnSmsPicking,
} from './lib/warn-sms';

export { planPreActionDoneHook, selectWarnSmsPickings } from './lib/warn-sms';

export type {
  ConfirmationSmsOptions,
  ConfirmationSmsPicking,
  ConfirmationSmsPlan,
} from './lib/confirmation-sms';

export { planConfirmationSms } from './lib/confirmation-sms';
