/** Typed data errors of the Malta localization package. */
export type MtDataErrorCode = 'unknown_template_default_target';

export class MtDataError extends Error {
  readonly code: MtDataErrorCode;

  constructor(code: MtDataErrorCode, message: string) {
    super(message);
    this.name = 'MtDataError';
    this.code = code;
  }
}
