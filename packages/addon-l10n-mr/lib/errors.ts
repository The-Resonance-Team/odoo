/**
 * Errors raised by the Mauritania localization mappings.
 *
 * `unknown_template_default_target` is the fail-closed check of the chart
 * template defaults: an xmlid the MR bundle does not contain never becomes a
 * dangling default.
 */
export type MrLoadErrorCode = 'unknown_template_default_target';

export class MrLoadError extends Error {
  readonly code: MrLoadErrorCode;

  constructor(code: MrLoadErrorCode, message: string) {
    super(message);
    this.name = 'MrLoadError';
    this.code = code;
  }
}
