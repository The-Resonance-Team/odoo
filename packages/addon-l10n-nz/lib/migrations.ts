/** The report expression the l10n_nz 1.2 migrations rename (box 13 external value). */
export const NZ_V12_EXPRESSION_XMLID = 'tax_report_box13_formula';

/** Temporary label used between pre-migrate.py and post-migrate.py. */
export const NZ_V12_TEMPORARY_LABEL = '_upg_1.2balance';

/** The (xmlid, label) pair the SQL migrations match on. */
export interface NzExpressionIdentity {
  readonly xmlid: string;
  readonly label: string;
}

/**
 * pre-migrate.py: for the expression with xmlid tax_report_box13_formula,
 * rename label 'balance' to '_upg_1.2balance'. Other expressions and other
 * labels are untouched, exactly like the SQL WHERE clause.
 */
export function nzV12PreMigrateLabel(expression: NzExpressionIdentity): string {
  if (expression.xmlid !== NZ_V12_EXPRESSION_XMLID) return expression.label;
  return expression.label === 'balance' ? NZ_V12_TEMPORARY_LABEL : expression.label;
}

/**
 * post-migrate.py: the inverse rename of nzV12PreMigrateLabel for the same
 * expression. Running it after the pre-migration restores 'balance'.
 */
export function nzV12PostMigrateLabel(expression: NzExpressionIdentity): string {
  if (expression.xmlid !== NZ_V12_EXPRESSION_XMLID) return expression.label;
  return expression.label === NZ_V12_TEMPORARY_LABEL ? 'balance' : expression.label;
}
