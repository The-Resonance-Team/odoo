/**
 * Errors raised by the Guinea localization data layer.
 *
 * unknown_template_default_target is the fail-closed check of the chart
 * template defaults: an xmlid the GN tax bundle does not contain never becomes
 * a dangling default (the Odoo loader would raise when dereferencing it,
 * chart_template.py:616-662).
 */
export type GnDataErrorCode = 'unknown_template_default_target';

export class GnDataError extends Error {
  readonly code: GnDataErrorCode;

  constructor(code: GnDataErrorCode, message: string) {
    super(message);
    this.name = 'GnDataError';
    this.code = code;
  }
}
