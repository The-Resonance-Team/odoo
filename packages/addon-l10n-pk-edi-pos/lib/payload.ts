// The FBR JSON payload of one POS order.
// Source: odoo-old/addons/l10n_pk_edi_pos/models/pos_order.py:282-312.

import { floatRound } from '@odoo/pkg-currency/float-round';

import { pkPosCredentials } from './credentials';
import { pkFeeLines } from './lines';
import { pkIsRefundOrNegative, pkOrderUsin } from './order';
import { pkPaymentMode } from './payment';
import { pythonSum } from './py';
import { pkLineDetails, type PkFbrItem } from './tax';
import type { PkPosOrder } from './types';

/** The payload `_l10n_pk_edi_pos_generate_json` builds (models/pos_order.py:282-312). */
export interface PkFbrPayload {
  readonly InvoiceNumber: '';
  readonly POSID: number | null;
  readonly USIN: string;
  readonly RefUSIN: string | null;
  readonly DateTime: string;
  readonly BuyerName: string;
  readonly BuyerNTN: string;
  readonly BuyerCNIC: string;
  readonly BuyerPhoneNumber: string;
  readonly TotalBillAmount: number;
  readonly TotalQuantity: number;
  readonly TotalSaleValue: number;
  readonly TotalTaxCharged: number;
  readonly Discount: number;
  readonly FurtherTax: number;
  readonly PaymentMode: number;
  readonly InvoiceType: 1 | 3;
  readonly Items: PkFbrItem[];
}

/**
 * `fields.Datetime.to_string` (odoo/orm/fields_temporal.py:271-280): the
 * naive UTC datetime as '%Y-%m-%d %H:%M:%S'.
 */
export function pkDateTimeString(value: Date): string {
  return value.toISOString().slice(0, 19).replace('T', ' ');
}

/**
 * `_l10n_pk_edi_pos_generate_json` (models/pos_order.py:282-312): the whole
 * payload. The service fee is part of the bill and sale totals but not of the
 * items. `sandboxToken` is the config parameter the credentials read.
 */
export function pkGeneratePayload(
  order: PkPosOrder,
  sandboxToken: string | null = null,
): PkFbrPayload {
  const round = (amount: number): number =>
    floatRound(amount, { precisionRounding: order.currency.rounding });
  const posid = pkPosCredentials(order.config, sandboxToken).posid;
  const items = pkLineDetails(order);
  const feeAmount = round(pythonSum(pkFeeLines(order).map((line) => line.priceSubtotalIncl)));
  const isRefund = pkIsRefundOrNegative(order);
  const partner = order.partner;
  const refUsin = isRefund && order.refundedOrder ? pkOrderUsin(order.refundedOrder) : null;
  return {
    InvoiceNumber: '',
    POSID: posid,
    USIN: pkOrderUsin(order),
    RefUSIN: refUsin,
    DateTime: pkDateTimeString(order.dateOrder),
    BuyerName: partner?.name || '',
    BuyerNTN: partner?.vat || '',
    BuyerCNIC: partner?.additionalIdentifiers?.PK_CN || '',
    BuyerPhoneNumber: partner?.phone || '',
    TotalBillAmount: round(pythonSum(items.map((item) => item.TotalAmount)) + feeAmount),
    TotalQuantity: pythonSum(items.map((item) => item.Quantity)),
    TotalSaleValue: round(pythonSum(items.map((item) => item.SaleValue)) + feeAmount),
    TotalTaxCharged: round(pythonSum(items.map((item) => item.TaxCharged))),
    Discount: round(pythonSum(items.map((item) => item.Discount))),
    FurtherTax: round(pythonSum(items.map((item) => item.FurtherTax))),
    PaymentMode: pkPaymentMode(order.payments),
    InvoiceType: isRefund ? 3 : 1,
    Items: items,
  };
}
