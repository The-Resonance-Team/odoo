/** Stable error codes of the pure Greek localization data. */
export type GrDataErrorCode = 'unknown_template_default_target';

/** A fail-closed data error: the shipped bundle cannot satisfy a default. */
export class GrDataError extends Error {
  readonly code: GrDataErrorCode;

  constructor(code: GrDataErrorCode, message: string) {
    super(message);
    this.name = 'GrDataError';
    this.code = code;
  }
}
