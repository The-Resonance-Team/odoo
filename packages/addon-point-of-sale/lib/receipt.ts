// Pure ports of the pos.order receipt values of Odoo 20.
// Source: odoo-old/addons/point_of_sale/receipt/pos_order_receipt.py
//   _get_str_notes                    :16-30
//   _order_receipt_preset_datetime     :44-54
//   _order_receipt_generate_taxe_data  :96-114
//   _order_receipt_generate_cashier_name :198-199
//   _is_item_count_excluded_line      :202-203
//   _get_total_item_count             :205-209
//   order_receipt_generate_data       :213-245 (the conditions and tips)
//   _get_preset_customer_info        :486-493
//
// The QWeb rendering, the QR image and the currency formatting are the
// caller's; formatting is passed in as a callback so no locale is baked here.

import type { TaxTotalsSummary } from '@odoo/pkg-tax';

import type { OpaqueId } from './common';

export type NoteValue =
  | string
  | readonly (string | { readonly text?: string })[]
  | null
  | undefined;

/**
 * _get_str_notes: a note is a string, a list of strings or of {text} objects,
 * or a JSON string of such a list. Anything else is empty.
 */
export function getStrNotes(note: NoteValue): string {
  const joinNotes = (notes: readonly (string | { readonly text?: string })[]): string =>
    notes.map((entry) => (typeof entry === 'string' ? entry : (entry.text ?? ''))).join(', ');
  if (!note) return '';
  if (Array.isArray(note)) return joinNotes(note);
  if (typeof note === 'string') {
    try {
      const parsed: unknown = JSON.parse(note);
      if (Array.isArray(parsed)) {
        return joinNotes(parsed as readonly (string | { readonly text?: string })[]);
      }
    } catch {
      // Not JSON: the note itself.
    }
    return note;
  }
  return '';
}

export type PresetDateTimeKind = 'time' | 'datetime';

export interface PresetDateTimeInput {
  readonly presetTime: Date | string | null;
  readonly dateOrder: Date | string | null;
  /** The shop timezone. */
  readonly tz: string;
}

function dayKey(date: Date, tz: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * _order_receipt_preset_datetime: false without a pickup time; a pickup on
 * the order's own day (in the shop timezone) only prints the hour, another
 * day prints the full datetime. Odoo returns formatted strings; the port
 * returns which format the caller applies.
 */
export function presetDateTimeKind(input: PresetDateTimeInput): PresetDateTimeKind | false {
  if (!input.presetTime) return false;
  const presetDay = dayKey(new Date(input.presetTime), input.tz);
  const orderDay = input.dateOrder ? dayKey(new Date(input.dateOrder), input.tz) : null;
  return presetDay === orderDay ? 'time' : 'datetime';
}

export interface ReceiptTaxValuesInput {
  readonly taxTotals: TaxTotalsSummary;
  /** -1 for a refund or negative order. */
  readonly sign: number;
  /** The sum of the discounts of the discounted lines. */
  readonly discountAmount: number;
  readonly formatCurrency: (amount: number) => string;
}

export interface ReceiptTaxLineValue {
  readonly name: string;
  readonly amount: string;
  readonly amountBase: string;
}

export interface ReceiptTaxValues {
  readonly sameTaxBase: boolean;
  readonly discountAmount: string | false;
  readonly roundingAmount: string | false;
  readonly taxAmount: string;
  readonly totalAmount: string;
  readonly subtotalAmount: string;
  readonly taxes: readonly ReceiptTaxLineValue[];
}

/**
 * _order_receipt_generate_taxe_data: the signed summary values printed on the
 * ticket, the cash rounding shown apart, and the tax groups of the first
 * subtotal.
 */
export function computeReceiptTaxValues(input: ReceiptTaxValuesInput): ReceiptTaxValues {
  const sign = input.sign;
  const rounding = input.taxTotals.cashRoundingBaseAmountCurrency ?? 0;
  const subtotal = input.taxTotals.subtotals[0];
  return {
    sameTaxBase: input.taxTotals.sameTaxBase,
    discountAmount: input.discountAmount
      ? input.formatCurrency(-Math.abs(input.discountAmount))
      : false,
    roundingAmount: rounding ? input.formatCurrency(sign * rounding) : false,
    taxAmount: input.formatCurrency(sign * input.taxTotals.taxAmountCurrency),
    totalAmount: input.formatCurrency(sign * input.taxTotals.totalAmountCurrency),
    subtotalAmount: input.formatCurrency(sign * input.taxTotals.baseAmountCurrency),
    taxes: subtotal
      ? subtotal.taxGroups.map((tax) => ({
          name: tax.groupName,
          amount: input.formatCurrency(sign * tax.taxAmount),
          amountBase: input.formatCurrency(sign * tax.baseAmountCurrency),
        }))
      : [],
  };
}

export interface ItemCountLine {
  readonly qty: number;
  /** `product.uom_id.is_pos_groupable`. */
  readonly uomIsPosGroupable: boolean;
  readonly hasComboLines: boolean;
}

/** _get_total_item_count: groupable units count their quantity, others one, combo parents are skipped. */
export function getTotalItemCount(lines: readonly ItemCountLine[]): number {
  return lines
    .filter((line) => !line.hasComboLines)
    .reduce((total, line) => total + (line.uomIsPosGroupable ? line.qty : 1), 0);
}

/** _order_receipt_generate_cashier_name: the first word of the cashier name. */
export function getCashierName(userName: string | null | undefined): string {
  return userName ? userName.split(' ')[0] : '';
}

export interface ReceiptConditionsInput {
  readonly basicReceipt: boolean;
  readonly companyCountryId: OpaqueId | null;
  readonly europeCountryIds: readonly OpaqueId[];
  readonly orderState: string;
  readonly ticketPortalUrlDisplayMode: 'qr_code' | 'url' | 'qr_code_and_url';
  readonly useTicketQrCode: boolean;
  readonly modulePosRestaurant: boolean;
}

export interface ReceiptConditions {
  readonly basicReceipt: boolean;
  readonly displayVat: boolean;
  readonly displayQrCode: boolean;
  readonly displayUrl: boolean;
  readonly useSelfInvoicing: boolean;
  readonly modulePosRestaurant: boolean;
}

/** order_receipt_generate_data's conditions: QR only when the portal mode allows it and the order is not a draft. */
export function computeReceiptConditions(input: ReceiptConditionsInput): ReceiptConditions {
  return {
    basicReceipt: input.basicReceipt,
    displayVat:
      input.companyCountryId !== null && input.europeCountryIds.includes(input.companyCountryId),
    displayQrCode: input.ticketPortalUrlDisplayMode !== 'url' && input.orderState !== 'draft',
    displayUrl: input.ticketPortalUrlDisplayMode !== 'qr_code',
    useSelfInvoicing: input.useTicketQrCode,
    modulePosRestaurant: input.modulePosRestaurant,
  };
}

export interface TipsConfigurationInput {
  readonly setTipAfterPayment: boolean;
  readonly amountTotal: number;
  readonly tipPercentages: readonly number[];
  readonly formatCurrency: (amount: number) => string;
}

export interface TipsConfiguration {
  /** The percentages to offer, false when tips are not configured. */
  readonly percentages: readonly number[] | false;
  /** [label, formatted amount] pairs. */
  readonly configuration: readonly (readonly [string, string])[] | false;
}

/** order_receipt_generate_data's tip values: only after payment on a positive total. */
export function computeTipsConfiguration(input: TipsConfigurationInput): TipsConfiguration {
  if (!input.setTipAfterPayment || input.amountTotal <= 0) {
    return { percentages: false, configuration: false };
  }
  return {
    percentages: input.tipPercentages,
    configuration: input.tipPercentages.map(
      (percentage) =>
        [`${percentage}%`, input.formatCurrency((input.amountTotal * percentage) / 100)] as const,
    ),
  };
}

export interface PresetCustomerInput {
  readonly email?: string | null;
  readonly mobile?: string | null;
  readonly contactAddressInline?: string | null;
}

export interface PresetCustomerInfo {
  readonly email: string | false;
  readonly phone: string | false;
  readonly address: string | false;
}

/** _get_preset_customer_info: the customer block of a preparation ticket, false when empty. */
export function getPresetCustomerInfo(input: PresetCustomerInput): PresetCustomerInfo | false {
  const email: string | false = input.email || false;
  const phone: string | false = input.mobile || false;
  const address: string | false = input.contactAddressInline || false;
  const info: PresetCustomerInfo = { email, phone, address };
  return email || phone || address ? info : false;
}
