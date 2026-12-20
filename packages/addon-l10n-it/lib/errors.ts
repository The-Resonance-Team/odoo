// Typed errors of the Italian localization package.

export type ItReferenceErrorCode = 'unknown_template_default_target';

/** A chart-template default points at a record the bundle does not carry. */
export class ItReferenceError extends Error {
  constructor(
    readonly code: ItReferenceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ItReferenceError';
  }
}
