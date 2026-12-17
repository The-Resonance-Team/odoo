// Public entry point: pure ports of Odoo 20 account_qr_code_sepa
// (res.partner.bank SEPA Credit Transfer QR values, barcode params, error
// messages) and the structured payment reference helpers it calls from
// account/tools/structured_reference.py. Implementation lives in lib/ and is
// private (packages/README.md). docs/diff/account-qr-code-sepa.md maps every
// method to ported, gap or out of scope.

export type {
  QrGenerationParams,
  QrMethod,
  SepaBank,
  SepaCheckInput,
  SepaCurrency,
  SepaQrInput,
} from './lib/res-bank';
export {
  checkSepaQrCodeErrors,
  floatRepr,
  getAvailableSepaQrMethods,
  getSepaErrorMessages,
  getSepaQrCodeGenerationParams,
  getSepaQrVals,
} from './lib/res-bank';

export {
  isValidStructuredReference,
  isValidStructuredReferenceBe,
  isValidStructuredReferenceDk,
  isValidStructuredReferenceFi,
  isValidStructuredReferenceIso,
  isValidStructuredReferenceNl,
  isValidStructuredReferenceNoSe,
  isValidStructuredReferenceSi,
  sanitizeStructuredReference,
} from './lib/structured-reference';
