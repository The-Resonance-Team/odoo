/** Typed errors of the pure UZ bundle helpers. */
export type UzLoadErrorCode = 'unknown_template_default_target';

export class UzLoadError extends Error {
  readonly code: UzLoadErrorCode;

  constructor(code: UzLoadErrorCode, message: string) {
    super(message);
    this.name = 'UzLoadError';
    this.code = code;
  }
}
