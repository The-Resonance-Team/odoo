/**
 * Public Saudi Arabia POS entry point: pure ports of Odoo 20's l10n_sa_pos.
 * Implementation is private under lib/ (packages/README.md);
 * docs/diff/l10n-sa-pos.md maps every method to ported, gap or out of scope.
 */

export {
  computeSaQrCode,
  computeSaReceiptQrCode,
  encodeZatcaField,
  formatZatcaTimestamp,
  qrSvgAttributes,
  SAUDI_TIME_ZONE,
  zatcaQrPayload,
} from './lib/zatca';
export type { QrSvgAttributes, ZatcaQrValues } from './lib/zatca';

export {
  applySaReceiptData,
  isSimplifiedReceipt,
  saReceiptTemplateFlags,
  shouldGenerateSaQrCode,
} from './lib/receipt';
export type {
  SaReceiptData,
  SaReceiptDataInput,
  SaReceiptTemplateFlags,
  SaReceiptTemplateInput,
} from './lib/receipt';

export {
  ADJUSTMENT_REASONS,
  DEFAULT_ZATCA_REFUND_REASON,
  defaultZatcaRefundReason,
  l10nSaReasonValue,
  MIXED_REASONS_ERROR,
  prepareInvoiceValsSa,
  saOrderTotals,
} from './lib/pos-order';
export type { SaInvoiceVals, SaInvoiceValsInput } from './lib/pos-order';

export {
  isSaCompany,
  MISSING_COUNTRY_ERROR,
  openUiCountryError,
  SA_COUNTRY_CODE,
  zatcaRefundReasons,
} from './lib/pos-config';
export type { ZatcaRefundReason } from './lib/pos-config';
