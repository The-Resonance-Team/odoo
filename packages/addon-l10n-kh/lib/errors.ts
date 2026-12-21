/** Typed failures of the pure chart-template mapping. */
export type KhTemplateErrorCode = 'unknown_template_default_target';

/** Raised when a template default points at a bundle record that is absent. */
export class KhTemplateError extends Error {
  readonly code: KhTemplateErrorCode;

  constructor(code: KhTemplateErrorCode, message: string) {
    super(message);
    this.name = 'KhTemplateError';
    this.code = code;
  }
}
