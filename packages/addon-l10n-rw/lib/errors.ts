/** Typed error of the pure Rwanda localization data surface. */
export type RwTemplateErrorCode = 'unknown_template_default_target';

export class RwTemplateError extends Error {
  constructor(
    readonly code: RwTemplateErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'RwTemplateError';
  }
}
