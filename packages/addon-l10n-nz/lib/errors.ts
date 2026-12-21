/** Error codes raised by the pure New Zealand localization helpers. */
export type NzTemplateErrorCode = 'unknown_template_default_target';

/**
 * A chart-template default points at an xmlid the NZ bundle does not define.
 * The mapping fails closed instead of returning a dangling reference.
 */
export class NzTemplateError extends Error {
  readonly code: NzTemplateErrorCode;

  constructor(code: NzTemplateErrorCode, message: string) {
    super(message);
    this.name = 'NzTemplateError';
    this.code = code;
  }
}
