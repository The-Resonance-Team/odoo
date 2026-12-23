/**
 * POS frontend order, payment and ticket decisions.
 *
 * l10n_tw_edi_ecpay_pos/static/src/app/models/pos_order.js,
 * screens/payment_screen/payment_screen.js,
 * screens/ticket_screen/invoice_button/invoice_button.js and
 * screens/ticket_screen/ticket_screen.js. Dialogs, RPC calls and record
 * writes stay with the caller: these functions decide the values written and
 * whether a branch runs.
 */

import type { EcpayInfoPayload } from './carrier';

/** The five ECPay values `setEcpayInvoiceInfo` assigns (pos_order.js:35-47). */
export interface EcpayInvoiceInfo {
  l10n_tw_edi_is_print: boolean;
  l10n_tw_edi_love_code: string | false;
  l10n_tw_edi_carrier_type: string | false;
  l10n_tw_edi_carrier_number: string | false;
  l10n_tw_edi_carrier_number_2: string | false;
}

export interface EcpayInvoiceInfoInput {
  readonly l10n_tw_edi_is_print?: boolean;
  readonly l10n_tw_edi_love_code?: string | false;
  readonly l10n_tw_edi_carrier_type?: string | false;
  readonly l10n_tw_edi_carrier_number?: string | false;
  readonly l10n_tw_edi_carrier_number_2?: string | false;
}

/**
 * pos_order.js:35-47 `setEcpayInvoiceInfo`: every field is assigned, and the
 * destructuring defaults mean an omitted key is written as false. A null
 * value would not take the default in JS; the input type therefore allows
 * only undefined for an omitted key.
 */
export function ecpayInvoiceInfo(input: EcpayInvoiceInfoInput = {}): EcpayInvoiceInfo {
  return {
    l10n_tw_edi_is_print: input.l10n_tw_edi_is_print ?? false,
    l10n_tw_edi_love_code: input.l10n_tw_edi_love_code ?? false,
    l10n_tw_edi_carrier_type: input.l10n_tw_edi_carrier_type ?? false,
    l10n_tw_edi_carrier_number: input.l10n_tw_edi_carrier_number ?? false,
    l10n_tw_edi_carrier_number_2: input.l10n_tw_edi_carrier_number_2 ?? false,
  };
}

export interface OrderSetupInput {
  readonly fiscalCountryCode: string | null | undefined;
  readonly isEcpayEnabled: boolean;
  readonly partnerId: number | null;
  readonly walkInCustomerId: number | null;
  /** `commercial_partner_id.is_company` of the partner after any walk-in assignment. */
  readonly commercialPartnerIsCompany: boolean;
}

export interface OrderSetupPlan {
  /** The `partner_id` written by `this.update`, or null. */
  readonly assignPartnerId: number | null;
  /** The `l10n_tw_edi_is_b2b` assigned, or null when the patch does nothing. */
  readonly isB2b: boolean | null;
}

/**
 * pos_order.js:8-18 `setup`: in a TW ECPay POS an order without partner takes
 * the walk-in customer, and an order with a partner gets the B2B flag from
 * that partner's commercial entity. The unit test "set the default customer
 * and check the invoice button by default" covers the walk-in assignment.
 */
export function orderSetupPlan(input: OrderSetupInput): OrderSetupPlan {
  if (input.fiscalCountryCode !== 'TW' || !input.isEcpayEnabled) {
    return { assignPartnerId: null, isB2b: null };
  }
  const assignPartnerId =
    !input.partnerId && input.walkInCustomerId !== null ? input.walkInCustomerId : null;
  const effectivePartnerId = input.partnerId ?? assignPartnerId;
  return {
    assignPartnerId,
    isB2b: effectivePartnerId !== null ? input.commercialPartnerIsCompany : null,
  };
}

export interface PartnerEcpayInput {
  readonly fiscalCountryCode: string | null | undefined;
  readonly isEcpayEnabled: boolean;
  readonly hasPartner: boolean;
  readonly commercialPartnerIsCompany: boolean;
}

export interface PartnerEcpayPlan {
  readonly applies: boolean;
  /** The `to_invoice` assigned, or null when the patch does nothing. */
  readonly toInvoice: boolean | null;
  /** The full `setEcpayInvoiceInfo` payload, or null when not called. */
  readonly ecpayInfo: EcpayInvoiceInfo | null;
  /** The `l10n_tw_edi_is_b2b` assigned, or null. */
  readonly isB2b: boolean | null;
}

/**
 * pos_order.js:20-33 `setPartner`: a partner turns invoicing on, sets the
 * print flag (which also resets the other four ECPay values to false) and
 * copies the B2B flag; no partner clears all of it.
 */
export function partnerEcpayPlan(input: PartnerEcpayInput): PartnerEcpayPlan {
  if (input.fiscalCountryCode !== 'TW' || !input.isEcpayEnabled) {
    return { applies: false, toInvoice: null, ecpayInfo: null, isB2b: null };
  }
  if (input.hasPartner) {
    return {
      applies: true,
      toInvoice: true,
      ecpayInfo: ecpayInvoiceInfo({ l10n_tw_edi_is_print: true }),
      isB2b: input.commercialPartnerIsCompany,
    };
  }
  return {
    applies: true,
    toInvoice: false,
    ecpayInfo: ecpayInvoiceInfo({}),
    isB2b: false,
  };
}

export interface IsPrintEcpayInvoiceInput {
  readonly isEcpayEnabled: boolean;
  readonly fiscalCountryCode: string | null | undefined;
  readonly isToInvoice: boolean;
  readonly isPrint: boolean;
  readonly isB2b: boolean;
  /** Any order line has a `refunded_orderline_id`. */
  readonly hasRefundedOrderLine: boolean;
}

/**
 * pos_order.js:49-58 `isPrintEcpayInvoice`: TW ECPay POS, order to invoice,
 * print flag, not B2B and no refunded line. The pos_store and printer plugins
 * use it to fetch and print the uniform invoice.
 */
export function isPrintEcpayInvoice(input: IsPrintEcpayInvoiceInput): boolean {
  return (
    input.isEcpayEnabled &&
    input.fiscalCountryCode === 'TW' &&
    input.isToInvoice &&
    input.isPrint &&
    !input.isB2b &&
    !input.hasRefundedOrderLine
  );
}

export interface AskEcpayInfoInput {
  readonly fiscalCountryCode: string | null | undefined;
  readonly isEcpayEnabled: boolean;
  /** `partner || order.getPartner()`. */
  readonly hasOrderPartner: boolean;
  readonly isToInvoice: boolean;
  readonly hasRefundedOrderLine: boolean;
  readonly isB2b: boolean;
}

export interface AskEcpayInfoPlan {
  readonly ask: boolean;
  /** When not asking, `setEcpayInvoiceInfo({})` runs and the method returns true. */
  readonly clearInfo: boolean;
}

/**
 * pos_order.js:98-103: the popup payload (camelCase) mapped to the four ORM
 * field names. Omitted keys stay undefined, so `setEcpayInvoiceInfo` writes
 * them as false.
 */
export function ecpayInfoFromPopup(payload: EcpayInfoPayload): EcpayInvoiceInfoInput {
  return {
    l10n_tw_edi_love_code: payload.loveCode,
    l10n_tw_edi_carrier_type: payload.carrierType,
    l10n_tw_edi_carrier_number: payload.carrierNumber,
    l10n_tw_edi_carrier_number_2: payload.carrierNumber2,
  };
}

/** pos_order.js:60-74 `askAndSetEcpayInvoiceInfo`, up to the dialog. */
export function askEcpayInfoPlan(input: AskEcpayInfoInput): AskEcpayInfoPlan {
  const ask =
    input.fiscalCountryCode === 'TW' &&
    input.isEcpayEnabled &&
    input.hasOrderPartner &&
    !input.isToInvoice &&
    !input.hasRefundedOrderLine &&
    !input.isB2b;
  return { ask, clearInfo: !ask };
}

export interface PaymentScreenSetupInput {
  readonly fiscalCountryCode: string | null | undefined;
  readonly isEcpayEnabled: boolean;
  readonly hasPartner: boolean;
}

export interface PaymentScreenSetupPlan {
  readonly setToInvoice: true;
  readonly ecpayInfo: EcpayInvoiceInfo;
}

/**
 * payment_screen.js:5-15 `setup`: with a partner in a TW ECPay POS the order
 * is set to invoice and the print flag is set. Null means the patch does
 * nothing.
 */
export function paymentScreenSetupPlan(
  input: PaymentScreenSetupInput,
): PaymentScreenSetupPlan | null {
  if (input.fiscalCountryCode !== 'TW' || !input.isEcpayEnabled || !input.hasPartner) {
    return null;
  }
  return { setToInvoice: true, ecpayInfo: ecpayInvoiceInfo({ l10n_tw_edi_is_print: true }) };
}

export interface PaymentTogglePlan {
  readonly setToInvoice: false;
  readonly ecpayInfo: EcpayInvoiceInfo;
}

/**
 * payment_screen.js:17-31 `toggleIsToInvoice`: when the ECPay dialog is
 * dismissed or cancelled, invoicing and the ECPay info are cleared and
 * `super()` is not called. Null means proceed to `super()`.
 */
export function paymentTogglePlan(proceed: boolean): PaymentTogglePlan | null {
  return proceed ? null : { setToInvoice: false, ecpayInfo: ecpayInvoiceInfo({}) };
}

export interface InvoiceButtonOrder {
  readonly isPrint: boolean;
  readonly loveCode: string | false;
  readonly carrierType: string | false;
  readonly carrierNumber: string | false;
  readonly carrierNumber2: string | false;
}

export type InvoiceButtonWrite =
  | {
      readonly l10n_tw_edi_love_code: string | false;
      readonly l10n_tw_edi_carrier_type: string | false;
      readonly l10n_tw_edi_carrier_number: string | false;
      readonly l10n_tw_edi_carrier_number_2: string | false;
    }
  | { readonly l10n_tw_edi_is_print: true };

/**
 * invoice_button.js:18-29 `onWillInvoiceOrder`: after the ECPay dialog
 * succeeds, a non-print order writes the four carrier values, a print order
 * writes the print flag.
 */
export function invoiceButtonWriteValues(order: InvoiceButtonOrder): InvoiceButtonWrite {
  if (!order.isPrint) {
    return {
      l10n_tw_edi_love_code: order.loveCode,
      l10n_tw_edi_carrier_type: order.carrierType,
      l10n_tw_edi_carrier_number: order.carrierNumber,
      l10n_tw_edi_carrier_number_2: order.carrierNumber2,
    };
  }
  return { l10n_tw_edi_is_print: true };
}

export interface RefundPartnerInput {
  readonly fiscalCountryCode: string | null | undefined;
  readonly isEcpayEnabled: boolean;
  readonly currentPartnerId: number | null;
  /** `config._tw_walk_in_customer`. */
  readonly walkInCustomerId: number | null;
  readonly hasNewPartner: boolean;
}

export interface RefundPartnerPlan {
  /** The TW ECPay branch runs instead of `super()`. */
  readonly applies: boolean;
  /** Only an empty partner or the walk-in customer may be replaced. */
  readonly canSetPartner: boolean;
  readonly setPartner: boolean;
}

/** ticket_screen.js:5-21 `setPartnerToRefundOrder`. */
export function refundPartnerPlan(input: RefundPartnerInput): RefundPartnerPlan {
  if (input.fiscalCountryCode !== 'TW' || !input.isEcpayEnabled) {
    return { applies: false, canSetPartner: false, setPartner: false };
  }
  const canSetPartner =
    input.currentPartnerId === null || input.currentPartnerId === input.walkInCustomerId;
  return { applies: true, canSetPartner, setPartner: input.hasNewPartner && canSetPartner };
}
