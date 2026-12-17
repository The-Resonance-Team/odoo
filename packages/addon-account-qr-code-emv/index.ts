// Public entry point: pure ports of Odoo 20 account_qr_code_emv
// (res.partner.bank EMVCo payload assembly, TLV serialization, CRC-16,
// currency codes and the QR error checks). Implementation lives in lib/ and
// is private (packages/README.md). docs/diff/account-qr-code-emv.md maps
// every method to ported, gap or out of scope.

export type { EmvField } from './lib/emv';
export {
  CURRENCY_MAPPING,
  codePointLength,
  crc16,
  currencyCode,
  serialize,
  truncateCodePoints,
} from './lib/emv';

export type {
  EmvBank,
  EmvCurrency,
  EmvErrorCheckInput,
  EmvPartner,
  EmvQrInput,
  QrGenerationParams,
  QrMethod,
} from './lib/res-bank';
export {
  checkForQrCodeErrors,
  getAvailableQrMethods,
  getErrorMessagesForQr,
  getQrCodeGenerationParams,
  getQrCodeValsList,
  getQrVals,
  merchantCity,
  merchantName,
  removeAccents,
  sanitizeComment,
} from './lib/res-bank';
