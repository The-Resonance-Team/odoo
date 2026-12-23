// Shared data shapes of the Pakistan FBR Point of Sale port.
// Source: odoo-old/addons/l10n_pk_edi_pos/ at Odoo 20 commit 67611077d3ee.
// Recordsets and ORM fields stay with the caller: these interfaces are the
// stored field values and related records the pure functions read.

import type { CompanyInput, CurrencyInput, GroupTaxInput, TaxInput } from '@odoo/pkg-tax';

/** `res.currency` fields every money value is rounded with. */
export type PkCurrency = CurrencyInput;

/** `res.company`: its currency and `tax_calculation_rounding_method`. */
export type PkCompany = CompanyInput;

/** `account.tax` plus the l10n_pk field the FBR payload reads. */
export interface PkTax extends TaxInput {
  /** `l10n_pk_is_further_tax` (l10n_pk/models/account_tax.py:6-13). */
  readonly isFurtherTax?: boolean;
}

export type PkTaxOrGroup = PkTax | GroupTaxInput;

/** `l10n_pk_edi_pos_state` selection (models/pos_order.py:39-51). */
export const FBR_STATES = [
  { value: 'to_send', label: 'To Send' },
  { value: 'successful', label: 'Successful' },
  { value: 'unsuccessful', label: 'Unsuccessful' },
  { value: 'successful_demo', label: 'Successful (Demo)' },
] as const;

export type PkFbrState = (typeof FBR_STATES)[number]['value'];

/** `DONE_STATES` (models/pos_order.py:15): states that are never sent again. */
export const FBR_DONE_STATES: readonly PkFbrState[] = ['successful', 'successful_demo'];

/** `l10n_pk_edi_pos_fbr_payment_code` selection (models/pos_payment_method.py:8-15). */
export const FBR_PAYMENT_CODES = [
  { value: '1', label: 'Cash' },
  { value: '2', label: 'Card' },
  { value: '6', label: 'Cheque' },
] as const;

export type PkFbrPaymentCode = (typeof FBR_PAYMENT_CODES)[number]['value'];

/** The two order fields `_l10n_pk_edi_pos_usin` reads. */
export interface PkOrderIdentity {
  readonly posReference?: string | null;
  readonly name: string;
}

/** `product.product` fields the payload prices on. */
export interface PkPosProduct {
  readonly id: number;
  readonly displayName: string;
  readonly defaultCode?: string | null;
  readonly hsCode?: string | null;
  readonly listPrice: number;
  /** `product.template.l10n_pk_is_fbr_3rd_schedule` (models/product_template.py:7-11). */
  readonly isFbr3rdSchedule?: boolean;
}

/** `pos.order.line` values and its product. */
export interface PkPosLine {
  readonly id: number;
  readonly product: PkPosProduct;
  /** `qty`; the POS stores it negative on a refund order. */
  readonly qty: number;
  readonly priceUnit: number;
  /** Percent. */
  readonly discount?: number;
  /** `tax_ids_after_fiscal_position`. */
  readonly taxes: readonly PkTaxOrGroup[];
  /** `tax_ids` before the fiscal position, read by the untaxed guard; defaults to `taxes`. */
  readonly taxIds?: readonly PkTaxOrGroup[];
  readonly fullProductName?: string | null;
  /** `price_subtotal_incl`, summed for the service fee. */
  readonly priceSubtotalIncl: number;
  /** `refunded_orderline_id.order_id`, for RefUSIN. */
  readonly refundedOrder?: PkOrderIdentity | null;
}

/** `pos.payment.method` fields the FBR mapping reads. */
export interface PkPaymentMethod {
  readonly id: number;
  readonly name: string;
  readonly fbrPaymentCode?: PkFbrPaymentCode | null;
}

/** `pos.payment`. */
export interface PkPosPayment {
  readonly paymentMethod: PkPaymentMethod;
}

/** `res.partner` fields the buyer block reads. */
export interface PkPartner {
  readonly name?: string | null;
  readonly vat?: string | null;
  readonly phone?: string | null;
  /** `additional_identifiers`; PK_CN holds the CNIC. */
  readonly additionalIdentifiers?: Readonly<Record<string, string>> | null;
}

/** `pos.config` FBR fields (models/pos_config.py:7-38). */
export interface PkPosConfig {
  readonly enabled: boolean;
  readonly identifier?: number | null;
  readonly testIdentifier?: number | null;
  readonly token?: string | null;
  readonly chargeServiceFee?: boolean;
  readonly serviceFeeProductId?: number | null;
  readonly sandbox: boolean;
}

/** The `pos.order` values the FBR submission reads. */
export interface PkPosOrder {
  readonly id: number;
  readonly name: string;
  readonly posReference?: string | null;
  /** `date_order`, a naive UTC datetime in Odoo. */
  readonly dateOrder: Date;
  /** `currency_id`. */
  readonly currency: PkCurrency;
  /** `company_id`. */
  readonly company: PkCompany;
  /** `currency_rate`: order currency per company currency unit. */
  readonly currencyRate?: number;
  /** `country_code`, the company's country. */
  readonly countryCode?: string | null;
  readonly config: PkPosConfig;
  readonly partner?: PkPartner | null;
  readonly lines: readonly PkPosLine[];
  readonly payments?: readonly PkPosPayment[];
  /** `amount_total`. */
  readonly amountTotal: number;
  /** `is_refund`. */
  readonly isRefund?: boolean;
  /** `is_refund_document`; defaults to `is_refund_or_negative`. */
  readonly isRefundDocument?: boolean;
  readonly state?: PkFbrState;
  readonly error?: string | null;
  /** `refunded_order_id`. */
  readonly refundedOrder?: PkOrderIdentity | null;
}
