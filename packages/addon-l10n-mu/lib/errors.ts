/** Typed data errors of the Mauritius localization package. */
export type MuDataErrorCode = 'unknown_template_default_target';

export class MuDataError extends Error {
  readonly code: MuDataErrorCode;

  constructor(code: MuDataErrorCode, message: string) {
    super(message);
    this.name = 'MuDataError';
    this.code = code;
  }
}
