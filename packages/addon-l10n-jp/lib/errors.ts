/** Typed failures of the pure JP chart-template mapping. */
export type JpTemplateErrorCode = 'unknown_template_default_target';

export class JpTemplateError extends Error {
  readonly code: JpTemplateErrorCode;

  constructor(code: JpTemplateErrorCode, message: string) {
    super(message);
    this.name = 'JpTemplateError';
    this.code = code;
  }
}
