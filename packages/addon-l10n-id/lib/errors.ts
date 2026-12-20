/** Typed failures of the Indonesian localization ports. */
export type IdLocalizationErrorCode =
  | 'unknown_template_default_target'
  | 'invalid_qris_date'
  | 'invalid_qris_response';

export class IdLocalizationError extends Error {
  readonly code: IdLocalizationErrorCode;

  constructor(code: IdLocalizationErrorCode, message: string) {
    super(message);
    this.name = 'IdLocalizationError';
    this.code = code;
  }
}
