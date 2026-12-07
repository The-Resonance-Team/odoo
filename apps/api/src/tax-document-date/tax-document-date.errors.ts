export type TaxDocumentDateErrorCode =
  | 'unsupported_document_type'
  | 'document_not_found'
  | 'invalid_timezone'
  | 'invalid_date';

export class TaxDocumentDateError extends Error {
  readonly code: TaxDocumentDateErrorCode;

  constructor(code: TaxDocumentDateErrorCode, message: string, cause?: unknown) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'TaxDocumentDateError';
    this.code = code;
  }
}

export function fail(code: TaxDocumentDateErrorCode, message: string, cause?: unknown): never {
  throw new TaxDocumentDateError(code, message, cause);
}
