/**
 * POS order values copied to the ECPay invoice.
 *
 * l10n_tw_edi_ecpay_pos/models/pos_order.py. The ORM, `_prepare_invoice_vals`
 * `super()`, invoice creation/sending and the ECPay HTTP client stay with the
 * caller: these functions decide the values, the consolidation errors and the
 * send plan.
 */

/**
 * pos_order.py:44-47 `_compute_l10n_tw_edi_is_b2b`: the commercial partner of
 * the order partner is a company. An empty partner resolves to False in Odoo,
 * so the caller passes that boolean.
 */
export function computeIsB2b(commercialPartnerIsCompany: boolean): boolean {
  return commercialPartnerIsCompany;
}

/** One POS order as `_prepare_invoice_vals` reads it. */
export interface PosOrderEcpaySource {
  readonly companyId: number;
  /** `config_id.is_ecpay_enabled`. */
  readonly configIsEcpayEnabled: boolean;
  readonly isPrint: boolean;
  readonly loveCode: string | false;
  readonly carrierType: string | false;
  readonly carrierNumber: string | false;
  readonly carrierNumber2: string | false;
  /**
   * `refunded_order_id.account_move`, or null when there is no refunded order.
   * An existing refunded order without a move is `{ ecpayInvoiceId: false,
   * invoiceCreateDate: false }`.
   */
  readonly refundedMove: {
    readonly ecpayInvoiceId: string | false;
    readonly invoiceCreateDate: Date | false;
  } | null;
}

export interface PrepareInvoiceValsInput {
  /** `source_order.company_id.account_fiscal_country_id.code`. */
  readonly fiscalCountryCode: string | false | null;
  readonly orders: readonly PosOrderEcpaySource[];
}

/** The ECPay keys `_prepare_invoice_vals` writes onto the invoice values. */
export interface PosOrderInvoiceFields {
  l10n_tw_edi_is_print: boolean;
  l10n_tw_edi_love_code: string | false;
  l10n_tw_edi_carrier_type: string | false;
  l10n_tw_edi_carrier_number: string | false;
  l10n_tw_edi_carrier_number_2: string | false;
  l10n_tw_edi_ecpay_invoice_id?: string | false;
  l10n_tw_edi_invoice_create_date?: Date | false;
  l10n_tw_edi_refund_agreement_type?: 'offline';
  l10n_tw_edi_allowance_notify_way?: 'email';
}

export type PrepareInvoiceValsResult<T extends object> =
  | { readonly values: T & Partial<PosOrderInvoiceFields>; readonly error: null }
  | { readonly values: null; readonly error: string };

/**
 * pos_order.py:49-73 `_prepare_invoice_vals`:
 *
 * - orders of different companies cannot be consolidated, whatever the country;
 * - for a TW company the ECPay values of the first order are copied, and
 *   several orders cannot be consolidated when any config has ECPay enabled;
 * - a refund also copies the original invoice id and creation date and forces
 *   the offline agreement with e-mail notification.
 *
 * Odoo raises `UserError`; this returns the error string with no values. Odoo
 * mutates the `super()` dict; this returns a merged copy and leaves `base`
 * untouched.
 */
export function prepareInvoiceVals<T extends object>(
  base: T,
  input: PrepareInvoiceValsInput,
): PrepareInvoiceValsResult<T> {
  const source = input.orders[0];
  if (!source) {
    throw new Error('prepareInvoiceVals: at least one order is required');
  }
  const companyIds = new Set(input.orders.map((order) => order.companyId));
  if (companyIds.size > 1) {
    return {
      values: null,
      error: 'POS orders from different companies cannot be consolidated into one invoice.',
    };
  }

  const values: T & Partial<PosOrderInvoiceFields> = { ...base };
  if (input.fiscalCountryCode === 'TW') {
    if (input.orders.length > 1 && input.orders.some((order) => order.configIsEcpayEnabled)) {
      return {
        values: null,
        error: 'With EcPay enabled, POS orders cannot be consolidated into one invoice.',
      };
    }
    Object.assign(values, {
      l10n_tw_edi_is_print: source.isPrint,
      l10n_tw_edi_love_code: source.loveCode,
      l10n_tw_edi_carrier_type: source.carrierType,
      l10n_tw_edi_carrier_number: source.carrierNumber,
      l10n_tw_edi_carrier_number_2: source.carrierNumber2,
    });
    if (source.refundedMove) {
      Object.assign(values, {
        l10n_tw_edi_ecpay_invoice_id: source.refundedMove.ecpayInvoiceId,
        l10n_tw_edi_invoice_create_date: source.refundedMove.invoiceCreateDate,
        l10n_tw_edi_refund_agreement_type: 'offline',
        l10n_tw_edi_allowance_notify_way: 'email',
      });
    }
  }
  return { values, error: null };
}

export interface PosOrderInvoiceSendPlan {
  /** Whether `_generate_and_send` runs after invoicing. */
  readonly send: boolean;
  /** The `with_context` values of that call, or null when nothing is sent. */
  readonly context: { readonly skip_invoice_sync: true } | null;
}

/**
 * pos_order.py:169-174 `_generate_pos_order_invoice`: after `super()`, a TW
 * company with complete ECPay credentials sends the invoice with
 * `skip_invoice_sync=True`. The send itself is out of scope.
 */
export function posOrderInvoiceSendPlan(input: {
  readonly fiscalCountryCode: string | false | null;
  readonly isEcpayEnabled: boolean;
}): PosOrderInvoiceSendPlan {
  const send = input.fiscalCountryCode === 'TW' && input.isEcpayEnabled;
  return { send, context: send ? { skip_invoice_sync: true } : null };
}
