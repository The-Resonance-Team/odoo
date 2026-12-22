/**
 * Errors raised by the Venezuela localization defaults.
 *
 * `unknown_template_default_target` is the fail-closed check of the chart
 * template defaults: an xmlid the VE bundle does not contain never becomes a
 * dangling default.
 */
export type VeLoadErrorCode = 'unknown_template_default_target';

export class VeLoadError extends Error {
  readonly code: VeLoadErrorCode;

  constructor(code: VeLoadErrorCode, message: string) {
    super(message);
    this.name = 'VeLoadError';
    this.code = code;
  }
}
