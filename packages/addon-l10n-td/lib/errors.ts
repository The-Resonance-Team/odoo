/** Why the Chad bundle could not be resolved. */
export type TdDataErrorCode = 'unknown_template_tax';

/** Typed failure of a Chad bundle lookup (fail closed instead of a dangling ref). */
export class TdDataError extends Error {
  readonly code: TdDataErrorCode;

  constructor(code: TdDataErrorCode, message: string) {
    super(message);
    this.name = 'TdDataError';
    this.code = code;
  }
}
