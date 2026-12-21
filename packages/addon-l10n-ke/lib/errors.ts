/** Typed failures of the Kenya localization data surfaces. */
export type KeTemplateErrorCode = 'unknown_template_default_target';

export class KeTemplateError extends Error {
  readonly code: KeTemplateErrorCode;

  constructor(code: KeTemplateErrorCode, message: string) {
    super(message);
    this.name = 'KeTemplateError';
    this.code = code;
  }
}
