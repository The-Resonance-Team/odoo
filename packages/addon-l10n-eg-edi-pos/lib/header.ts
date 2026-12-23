/**
 * `datetime.strftime('%Y-%m-%dT%H:%M:%SZ')` as used by
 * `_l10n_eg_edi_pos_build_header` (l10n_eg_edi_pos/models/pos_order.py:213) and
 * `_l10n_eg_edi_pos_get_qr_url` (:340). Odoo's `date_order` is a naive UTC
 * datetime, so the `Date` is read in UTC.
 */
export function formatEtaDateTime(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return (
    `${String(date.getUTCFullYear()).padStart(4, '0')}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}Z`
  );
}

export interface EtaReceiptHeader {
  readonly dateTimeIssued: string;
  readonly receiptNumber: string;
  readonly uuid: string;
  readonly currency: string;
  readonly exchangeRate: number;
  readonly sOrderNameCode: string;
  readonly orderdeliveryMode: 'FC';
  readonly grossWeight: number;
  readonly netWeight: number;
  readonly previousUUID: string;
  readonly referenceOldUUID?: string;
  readonly referenceUUID?: string | null;
}

export interface EtaReceiptHeaderInput {
  readonly dateOrder: Date;
  readonly posReference: string | null | undefined;
  readonly currencyName: string;
  /** `self.currency_id == self.company_id.currency_id`. */
  readonly sameCurrency: boolean;
  readonly amountTotal: number;
  /**
   * `self.currency_id._convert(amount_total, company currency, company,
   * date_order)`; only read when the currencies differ and the total is
   * non-zero (res_currency.py:359-378).
   */
  readonly amountTotalCompanyCurrency?: number;
  readonly orderName: string;
  /** `self.config_id.sudo().l10n_eg_edi_pos_last_uuid`. */
  readonly lastUuid: string | null | undefined;
  /** `self.l10n_eg_edi_pos_uuid` (kept on a rejected receipt, cleared on an error). */
  readonly receiptUuid: string | null | undefined;
  /** `bool(self.refunded_order_id)`. */
  readonly isRefund: boolean;
  /** `self.refunded_order_id.l10n_eg_edi_pos_uuid`; Odoo assigns its unset Char as `False` (null). */
  readonly refundedOrderUuid?: string | null;
}

/**
 * `pos.order._l10n_eg_edi_pos_build_header` (models/pos_order.py:203-229): the
 * fixed receipt header values, the zero exchange rate for a same-currency
 * order, and the chain/reference uuids. Key order follows the Odoo dict because
 * the ETA uuid hashes the serialized document.
 */
export function buildEtaReceiptHeader(input: EtaReceiptHeaderInput): EtaReceiptHeader {
  let exchangeRate: number;
  if (input.sameCurrency) {
    exchangeRate = 0;
  } else {
    exchangeRate = input.amountTotal
      ? Math.abs((input.amountTotalCompanyCurrency ?? 0) / input.amountTotal)
      : 0;
  }
  const header: {
    dateTimeIssued: string;
    receiptNumber: string;
    uuid: string;
    currency: string;
    exchangeRate: number;
    sOrderNameCode: string;
    orderdeliveryMode: 'FC';
    grossWeight: number;
    netWeight: number;
    previousUUID: string;
    referenceOldUUID?: string;
    referenceUUID?: string | null;
  } = {
    dateTimeIssued: formatEtaDateTime(input.dateOrder),
    receiptNumber: input.posReference || '',
    uuid: '',
    currency: input.currencyName,
    exchangeRate,
    sOrderNameCode: input.orderName,
    orderdeliveryMode: 'FC',
    grossWeight: 0.0,
    netWeight: 0.0,
    previousUUID: input.lastUuid || '',
  };
  if (input.receiptUuid) {
    header.referenceOldUUID = input.receiptUuid;
  }
  if (input.isRefund) {
    header.referenceUUID = input.refundedOrderUuid ?? null;
  }
  return header;
}
