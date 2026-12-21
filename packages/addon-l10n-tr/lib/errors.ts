/** Stable error codes of the Türkiye localization surface. */
export type TrErrorCode = 'unknown_template_default_target';

export class TrError extends Error {
  readonly code: TrErrorCode;

  constructor(code: TrErrorCode, message: string) {
    super(message);
    this.name = 'TrError';
    this.code = code;
  }
}
