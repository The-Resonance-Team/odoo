import { formatEtaDateTime } from './header';
import { pythonFloatRepr } from './python-repr';

/**
 * `ETAClient.ETA_DOMAINS` invoice entries used by the receipt URL
 * (l10n_eg_edi_eta/lib/eta_client.py:12-18,54-58,69-70).
 */
export const ETA_INVOICE_DOMAINS = {
  production: 'https://invoicing.eta.gov.eg',
  preproduction: 'https://preprod.invoicing.eta.gov.eg',
} as const;

export interface EtaReceiptQrInput {
  /** `self.l10n_eg_edi_pos_uuid`: no uuid, no URL. */
  readonly uuid: string | null | undefined;
  readonly dateOrder: Date;
  readonly amountTotal: number;
  /** `self.sale_journal.l10n_eg_branch_id.vat`; unset becomes the empty string. */
  readonly sellerRin: string | null | undefined;
  /** `not self.config_id.l10n_eg_edi_pos_preprod`. */
  readonly isProduction: boolean;
}

/**
 * `pos.order._l10n_eg_edi_pos_get_qr_url` (l10n_eg_edi_pos/models/pos_order.py:331-343)
 * through `ETAClient.get_receipt_url` (l10n_eg_edi_eta/lib/eta_client.py:69-70):
 * the ETA receipt search URL, or the empty string when the receipt has no uuid.
 * The amount is interpolated as Python's float repr.
 */
export function etaReceiptQrUrl(input: EtaReceiptQrInput): string {
  if (!input.uuid) return '';
  const domain = input.isProduction
    ? ETA_INVOICE_DOMAINS.production
    : ETA_INVOICE_DOMAINS.preproduction;
  const dateOrder = formatEtaDateTime(input.dateOrder);
  return `${domain}/receipts/search/${input.uuid}/share/${dateOrder}#Total:${pythonFloatRepr(input.amountTotal)},IssuerRIN:${input.sellerRin || ''}`;
}

export interface ReceiptQrValueInput {
  /** `company_id.account_fiscal_country_id.code` (Python) or `order.company.account_fiscal_country_id?.code` (JS). */
  readonly fiscalCountryCode: string | null | undefined;
  /** `order.l10n_eg_edi_pos_qr`. */
  readonly orderQr: string | null | undefined;
}

/**
 * The QR decision shared by the receipt renderer
 * (`pos.order.receipt.order_receipt_generate_data`,
 * l10n_eg_edi_pos/receipt/pos_order_receipt.py:7-11) and the printer data
 * (static/src/overrides/app/utils/generate_printer_data.js:6-17): only an EG
 * company with a stored QR value adds `extra_data.l10n_eg_edi_pos_qr`.
 *
 * Returns the value to encode; turning it into a data URL or image is the
 * frontend's job and is out of scope.
 */
export function receiptQrValue(input: ReceiptQrValueInput): string | null {
  if (input.fiscalCountryCode === 'EG' && input.orderQr) {
    return input.orderQr;
  }
  return null;
}
