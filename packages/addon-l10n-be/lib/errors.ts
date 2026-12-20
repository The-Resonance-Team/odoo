/**
 * Errors raised by the pure Belgium localization data surfaces.
 *
 * `unknown_template_default_target` is the fail-closed check of the chart
 * template defaults: an xmlid the Belgium bundle does not contain never
 * becomes a dangling default.
 */
export type BeDataErrorCode = 'unknown_template_default_target';

export class BeDataError extends Error {
  readonly code: BeDataErrorCode;

  constructor(code: BeDataErrorCode, message: string) {
    super(message);
    this.name = 'BeDataError';
    this.code = code;
  }
}
