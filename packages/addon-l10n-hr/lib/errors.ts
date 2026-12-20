/**
 * Errors raised by the Croatia localization bundle.
 *
 * `unknown_template_default_target` is the fail-closed check of the chart
 * template defaults: an xmlid the HR bundle does not contain never becomes a
 * dangling default.
 */
export type HrLoadErrorCode = 'unknown_template_default_target';

export class HrLoadError extends Error {
  readonly code: HrLoadErrorCode;

  constructor(code: HrLoadErrorCode, message: string) {
    super(message);
    this.name = 'HrLoadError';
    this.code = code;
  }
}
