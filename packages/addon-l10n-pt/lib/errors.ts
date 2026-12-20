/** Typed failures of the Portugal pure-data modules. */
export type PtDataErrorCode = 'unknown_template_default_target';

export class PtDataError extends Error {
  readonly code: PtDataErrorCode;

  constructor(code: PtDataErrorCode, message: string) {
    super(message);
    this.name = 'PtDataError';
    this.code = code;
  }
}
