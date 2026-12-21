/** Typed errors of the pure Taiwan localization data. */

export type TwDataErrorCode = 'invalid_report_formula' | 'unknown_template_default_target';

export class TwDataError extends Error {
  readonly code: TwDataErrorCode;

  constructor(code: TwDataErrorCode, message: string) {
    super(message);
    this.name = 'TwDataError';
    this.code = code;
  }
}
