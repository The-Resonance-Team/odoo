export type TaxDocumentComputeErrorCode =
  | 'unsupported_document_type'
  | 'document_not_found'
  | 'tax_not_found'
  | 'mapped_tax_not_found'
  | 'filiation_cycle';

export class TaxDocumentComputeError extends Error {
  readonly code: TaxDocumentComputeErrorCode;

  constructor(code: TaxDocumentComputeErrorCode, message: string) {
    super(message);
    this.name = 'TaxDocumentComputeError';
    this.code = code;
  }
}

export function fail(code: TaxDocumentComputeErrorCode, message: string): never {
  throw new TaxDocumentComputeError(code, message);
}
