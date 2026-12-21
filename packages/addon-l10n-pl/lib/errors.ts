/** Error raised when a chart-template default points at a record the bundle does not know. */
export class PlTemplateError extends Error {
  readonly code: PlTemplateErrorCode;

  constructor(code: PlTemplateErrorCode, message: string) {
    super(message);
    this.name = 'PlTemplateError';
    this.code = code;
  }
}

export type PlTemplateErrorCode = 'unknown_template_default_target';
