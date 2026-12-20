/** Typed errors of the Dutch localization data surface. */
export type NlDataErrorCode = 'unknown_template_default_target';

/** A bundle inconsistency detected while building a pure mapping. */
export class NlDataError extends Error {
  readonly code: NlDataErrorCode;

  constructor(code: NlDataErrorCode, message: string) {
    super(message);
    this.name = 'NlDataError';
    this.code = code;
  }
}
