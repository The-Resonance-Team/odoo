/**
 * Errors raised by the Colombia localization pure modules.
 *
 * `unknown_template_default_target` is the fail-closed check of the chart
 * template defaults: an xmlid the CO bundle does not contain never becomes a
 * dangling default.
 */
export type CoTemplateErrorCode = 'unknown_template_default_target';

export class CoTemplateError extends Error {
  readonly code: CoTemplateErrorCode;

  constructor(code: CoTemplateErrorCode, message: string) {
    super(message);
    this.name = 'CoTemplateError';
    this.code = code;
  }
}
