/** Typed failure of the KZ template-default mapping. */
export type KzTemplateErrorCode = 'unknown_template_default_target';

export class KzTemplateError extends Error {
  readonly code: KzTemplateErrorCode;

  constructor(code: KzTemplateErrorCode, message: string) {
    super(message);
    this.name = 'KzTemplateError';
    this.code = code;
  }
}
