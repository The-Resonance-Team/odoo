/**
 * Errors raised by the Colombia localization helpers.
 *
 * `unknown_template_default_target` is the fail-closed check of the chart
 * template defaults: an xmlid the CO bundle does not contain never becomes a
 * dangling default.
 */
export type CoLoadErrorCode = 'unknown_template_default_target';

export class CoLoadError extends Error {
  readonly code: CoLoadErrorCode;

  constructor(code: CoLoadErrorCode, message: string) {
    super(message);
    this.name = 'CoLoadError';
    this.code = code;
  }
}
