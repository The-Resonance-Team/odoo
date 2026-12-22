/**
 * Errors raised while validating the Serbian localization data.
 *
 * They are refusals, not ORM errors: every code names a cross-reference that
 * the pinned l10n_rs data satisfies but a caller-supplied or edited bundle
 * might not. No loader is ported, so there is no reload-state code.
 */
export type RsBundleErrorCode =
  | 'unknown_template_default_target'
  | 'unknown_fiscal_position'
  | 'unknown_report_line'
  | 'unknown_account'
  | 'unknown_tax_group'
  | 'unknown_tax'
  | 'missing_tax_tag'
  | 'inconsistent_country';

export class RsBundleError extends Error {
  readonly code: RsBundleErrorCode;

  constructor(code: RsBundleErrorCode, message: string) {
    super(message);
    this.name = 'RsBundleError';
    this.code = code;
  }
}
