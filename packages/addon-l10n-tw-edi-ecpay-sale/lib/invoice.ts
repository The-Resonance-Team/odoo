import { isTwEcpayEnabled, type TwEcpayCompany } from './company';

/** The sale.order ECPay values copied to the invoice. */
export interface SaleOrderEcpayInvoiceValues {
  readonly isPrint: boolean;
  readonly loveCode: string | false;
  readonly carrierType: string | false;
  readonly carrierNumber: string | false;
  readonly carrierNumber2: string | false;
}

/** The account.move ECPay keys written by `_prepare_invoice`; their storage is out of scope. */
export interface EcpayInvoiceFields {
  readonly l10n_tw_edi_is_print: boolean;
  readonly l10n_tw_edi_love_code: string | false;
  readonly l10n_tw_edi_carrier_type: string | false;
  readonly l10n_tw_edi_carrier_number: string | false;
  readonly l10n_tw_edi_carrier_number_2: string | false;
}

export interface PrepareEcpayInvoiceInput {
  readonly company: TwEcpayCompany;
  readonly order: SaleOrderEcpayInvoiceValues;
}

/**
 * l10n_tw_edi_ecpay_sale/models/sale_order.py:84-96 `_prepare_invoice`: for a
 * Taiwanese ECPay-enabled company the five ECPay values of the sale order are
 * written into the invoice values, empty ones included; otherwise the base
 * values are returned untouched.
 *
 * Odoo mutates and returns the `super()` dict; the rewrite returns a merged
 * copy so the caller's base object is not changed.
 */
export function prepareEcpayInvoice<T extends object>(
  base: T,
  input: PrepareEcpayInvoiceInput,
): T & Partial<EcpayInvoiceFields> {
  if (!isTwEcpayEnabled(input.company)) {
    return base;
  }
  const { order } = input;
  return {
    ...base,
    l10n_tw_edi_is_print: order.isPrint,
    l10n_tw_edi_love_code: order.loveCode,
    l10n_tw_edi_carrier_type: order.carrierType,
    l10n_tw_edi_carrier_number: order.carrierNumber,
    l10n_tw_edi_carrier_number_2: order.carrierNumber2,
  };
}
