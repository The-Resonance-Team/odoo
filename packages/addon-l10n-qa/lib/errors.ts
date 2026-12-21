/**
 * Errors raised by the Qatar localization template mapping.
 *
 * `unknown_template_default_target` is the fail-closed check of the chart
 * template defaults: an xmlid the QA bundle does not contain never becomes a
 * dangling default. `unknown_account_xmlid` and `dangling_account_parent`
 * are the hierarchy walk refusing an account the bundle cannot place, and
 * `account_parent_cycle` refuses a malformed bundle that loops.
 */
export type QaTemplateErrorCode =
  | 'unknown_template_default_target'
  | 'unknown_account_xmlid'
  | 'dangling_account_parent'
  | 'account_parent_cycle';

export class QaTemplateError extends Error {
  readonly code: QaTemplateErrorCode;

  constructor(code: QaTemplateErrorCode, message: string) {
    super(message);
    this.name = 'QaTemplateError';
    this.code = code;
  }
}
