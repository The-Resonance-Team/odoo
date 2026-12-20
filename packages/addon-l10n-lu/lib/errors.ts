/** Stable error codes for the pure Luxembourg template defaults. */
export type LuTemplateErrorCode = 'unknown_template_default_target';

export class LuTemplateError extends Error {
  readonly code: LuTemplateErrorCode;

  constructor(code: LuTemplateErrorCode, message: string) {
    super(message);
    this.name = 'LuTemplateError';
    this.code = code;
  }
}
