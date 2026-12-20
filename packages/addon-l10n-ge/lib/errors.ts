/** Typed failures of the GE localization data surface. */
export type GeDataErrorCode = 'unknown_template_default_target';

/** A GE bundle or chart-template default is inconsistent with the source data. */
export class GeDataError extends Error {
  readonly code: GeDataErrorCode;

  constructor(code: GeDataErrorCode, message: string) {
    super(message);
    this.name = 'GeDataError';
    this.code = code;
  }
}
