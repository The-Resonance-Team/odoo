// The errors the GS1 barcode nomenclature raises, as typed errors.
// Sources: odoo-old/addons/barcodes_gs1_nomenclature/models/barcode_nomenclature.py
//   _check_pattern (nomenclature) :16-23 (ValidationError)
//   gs1_date_to_date              :28-52 (ValidationError)
//   parse_gs1_rule_pattern        :54-86 (ValidationError)
// odoo-old/addons/barcodes_gs1_nomenclature/models/barcode_rule.py
//   _check_pattern                :28-46 (ValidationError)
// The message text is the English source text; callers translate it.

export type BarcodeGs1ErrorCode =
  | 'invalid-regex'
  | 'invalid-date'
  | 'invalid-check-digit'
  | 'invalid-rule-pattern'
  | 'invalid-fnc1-separator';

export class BarcodeGs1Error extends Error {
  readonly code: BarcodeGs1ErrorCode;

  constructor(code: BarcodeGs1ErrorCode, message: string) {
    super(message);
    this.name = 'BarcodeGs1Error';
    this.code = code;
  }
}
