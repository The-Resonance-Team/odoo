/** Stable error codes of the Algeria localization package. */
export type DzErrorCode = 'unknown_template_default_target';

/** Typed error thrown when chart-template data cannot be resolved. */
export class DzError extends Error {
  readonly code: DzErrorCode;

  constructor(code: DzErrorCode, message: string) {
    super(message);
    this.name = 'DzError';
    this.code = code;
  }
}
