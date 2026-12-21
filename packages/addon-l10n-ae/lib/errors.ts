/** Errors raised by the United Arab Emirates localization modules. */
export type AeErrorCode = 'unknown_template_default_target';

/**
 * A template default names a record the AE bundle does not contain: the
 * mapping fails closed instead of returning a dangling xmlid reference.
 */
export class AeTemplateError extends Error {
  readonly code: AeErrorCode;

  constructor(code: AeErrorCode, message: string) {
    super(message);
    this.name = 'AeTemplateError';
    this.code = code;
  }
}
