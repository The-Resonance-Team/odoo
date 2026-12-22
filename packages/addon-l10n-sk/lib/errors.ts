/** Typed failures of the pure Slovak localization mappings. */
export type SkErrorCode = 'unknown_template_default_target';

export class SkError extends Error {
  readonly code: SkErrorCode;

  constructor(code: SkErrorCode, message: string) {
    super(message);
    this.name = 'SkError';
    this.code = code;
  }
}
