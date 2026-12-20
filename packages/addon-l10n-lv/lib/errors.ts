/**
 * Errors raised by the Latvia localization data surface.
 *
 * `unknown_template_target` is the fail-closed check of the chart template
 * defaults: an xmlid the LV bundle does not contain never becomes a dangling
 * default.
 * `missing_tag_name` is a tax repartition tag name that is neither declared
 * by the addon's account.account.tag.csv nor created by a tax_tags report
 * expression: Odoo's chart loader raises a RedirectWarning for it
 * (chart_template.py:1317-1332).
 * The remaining codes are dangling many2one xmlids in the generated bundle,
 * or report structure that violates account.report.line._code_uniq and the
 * per-line expression label uniqueness.
 */
export type LvDataErrorCode =
  | 'unknown_template_target'
  | 'missing_tag_name'
  | 'missing_tax_group'
  | 'missing_fiscal_position'
  | 'missing_original_tax'
  | 'missing_account'
  | 'duplicate_line_code'
  | 'duplicate_expression_label';

export class LvDataError extends Error {
  readonly code: LvDataErrorCode;

  constructor(code: LvDataErrorCode, message: string) {
    super(message);
    this.name = 'LvDataError';
    this.code = code;
  }
}
