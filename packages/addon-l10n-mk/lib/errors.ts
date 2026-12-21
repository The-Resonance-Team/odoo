/** Typed failures of the North Macedonia localization data surface. */
export type MkDataErrorCode = 'unknown_template_default_target';

export class MkDataError extends Error {
  readonly code: MkDataErrorCode;

  constructor(code: MkDataErrorCode, message: string) {
    super(message);
    this.name = 'MkDataError';
    this.code = code;
  }
}
