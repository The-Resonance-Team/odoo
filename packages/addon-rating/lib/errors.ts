// Odoo raises ValueError/UserError for these checks (addons/rating). The port
// keeps a stable code plus the English source message; callers translate.

export type RatingErrorCode = 'incorrect-rate' | 'invalid-rate' | 'invalid-token';

export class RatingError extends Error {
  readonly code: RatingErrorCode;

  constructor(code: RatingErrorCode, message: string) {
    super(message);
    this.name = 'RatingError';
    this.code = code;
  }
}
