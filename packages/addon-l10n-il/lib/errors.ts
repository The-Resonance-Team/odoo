/** Stable failure codes of the l10n_il pure port. */
export type IlTemplateErrorCode = 'unknown_template_default_target';

/** Raised when a chart-template default points at a record the bundle lacks. */
export class IlTemplateError extends Error {
  readonly code: IlTemplateErrorCode;

  constructor(code: IlTemplateErrorCode, message: string) {
    super(message);
    this.name = 'IlTemplateError';
    this.code = code;
  }
}
