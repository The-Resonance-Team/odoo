// The errors the barcode models raise, as typed errors.
// Sources: odoo-old/addons/barcodes/models
//   barcode_nomenclature.py _unlink_except_default :208-215 (UserError)
//   barcode_rule.py         _check_pattern        :30-48 (ValidationError)
// The message text is the English source text; callers translate it.

export type BarcodeErrorCode =
  | 'invalid-digit'
  | 'invalid-pattern'
  | 'empty-braces'
  | 'multiple-brace-groups'
  | 'invalid-regex-pattern'
  | 'default-nomenclature';

export class BarcodeError extends Error {
  readonly code: BarcodeErrorCode;

  constructor(code: BarcodeErrorCode, message: string) {
    super(message);
    this.name = 'BarcodeError';
    this.code = code;
  }
}
