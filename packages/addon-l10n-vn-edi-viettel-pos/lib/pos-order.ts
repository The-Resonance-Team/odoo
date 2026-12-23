// Pure port of the `pos.order` extension. Source:
// odoo-old/addons/l10n_vn_edi_viettel_pos/models/pos_order.py and
// static/src/overrides/models/pos_order.js.
// Recordsets, the account.move creation and the invoice posting stay in the
// caller.

import type { InvoiceVals, PosSymbolRef } from './types';

export interface SinvoicePdfValues {
  /** `account_move.l10n_vn_edi_sinvoice_pdf_file` (binary or falsy). */
  readonly sinvoicePdfFile: unknown;
}

/**
 * `_compute_sinvoice_has_pdf` (pos_order.py:13-16):
 * `bool(account_move.l10n_vn_edi_sinvoice_pdf_file)`.
 */
export function hasSinvoicePdf(values: SinvoicePdfValues): boolean {
  return Boolean(values.sinvoicePdfFile);
}

export interface PosOrderInvoiceContextValues {
  /** `company_id.country_id.code` (pos_order.py:20). */
  readonly countryCode: string | null | undefined;
  /** `config_id.l10n_vn_auto_send_to_sinvoice`. */
  readonly autoSendToSinvoice: boolean;
}

/** Context keys `_generate_pos_order_invoice` adds (pos_order.py:18-26). */
export interface PosOrderInvoiceContext {
  readonly generate_pdf: true;
  readonly skip_fetch_sinvoice_files: true;
}

/**
 * `_generate_pos_order_invoice` (pos_order.py:18-26): in Vietnam, when
 * auto-sending, invoice with `generate_pdf=True` (so the deferred-PDF path
 * still submits to SInvoice) and `skip_fetch_sinvoice_files=True` (to keep
 * the checkout fast). Returns `null` when the base context is unchanged.
 */
export function posOrderInvoiceContext(
  values: PosOrderInvoiceContextValues,
): PosOrderInvoiceContext | null {
  if (values.countryCode !== 'VN' || !values.autoSendToSinvoice) {
    return null;
  }
  return { generate_pdf: true, skip_fetch_sinvoice_files: true };
}

export interface PreparePosInvoiceValsValues {
  /** Values from the base `_prepare_invoice_vals`. */
  readonly vals: Readonly<InvoiceVals>;
  /** `company_id.country_id.code` (pos_order.py:31). */
  readonly countryCode: string | null | undefined;
  /** `config_id.l10n_vn_auto_send_to_sinvoice`. */
  readonly autoSendToSinvoice: boolean;
  /**
   * `config_id.sudo().l10n_vn_pos_symbol` then
   * `company_id.l10n_vn_pos_default_symbol`, in that order.
   */
  readonly configSymbol: PosSymbolRef | null | undefined;
  readonly companyDefaultSymbol: PosSymbolRef | null | undefined;
  /** `amount_total`; a negative total marks a refund (credit note). */
  readonly amountTotal: number;
  /** `l10n_vn_credit_note_reason` (pos_order.py:44). */
  readonly creditNoteReason: string | null | undefined;
}

/**
 * `_prepare_invoice_vals` (pos_order.py:28-49): outside Vietnam, or without
 * auto-send, the base values are returned untouched. Otherwise the resolved
 * symbol is stamped on the invoice; a refund also gets the money-adjustment
 * type and, when both exist, appends the credit-note reason to `ref`.
 */
export function preparePosInvoiceVals(values: PreparePosInvoiceValsValues): InvoiceVals {
  const vals: InvoiceVals = { ...values.vals };
  if (values.countryCode !== 'VN' || !values.autoSendToSinvoice) {
    return vals;
  }

  const sinvoiceSymbol = values.configSymbol || values.companyDefaultSymbol;
  if (!sinvoiceSymbol) {
    return vals;
  }
  vals.l10n_vn_edi_invoice_symbol = sinvoiceSymbol.id;

  if (values.amountTotal < 0) {
    vals.l10n_vn_edi_adjustment_type = '1';
    const currentRef = vals.ref;
    if (currentRef && values.creditNoteReason) {
      vals.ref = `${String(currentRef)}, ${values.creditNoteReason}`;
    }
  }

  return vals;
}

export interface PosOrderSetupValues {
  /** `company.account_fiscal_country_id.code` (pos_order.js:9). */
  readonly fiscalCountryCode: string | null | undefined;
  /** Order lines; a refunded order line marks a return order. */
  readonly lines: readonly { readonly refundedOrderlineId?: unknown }[];
  /** `vals.to_invoice` passed to `setup`. */
  readonly toInvoice: boolean | undefined;
  /** Already assigned `this.partner_id`. */
  readonly partnerId: unknown;
  /** `models["res.partner"].get(session._default_customer_id)`. */
  readonly defaultPartner: unknown;
}

export interface PosOrderSetupResult {
  readonly toInvoice: boolean | undefined;
  readonly partnerId: unknown;
}

/**
 * `PosOrder.setup` (pos_order.js:7-20): in a Vietnamese company, invoice by
 * default unless the order is a return (`to_invoice` stays as given when a
 * line is refunded), and fall back to the session's default customer when no
 * partner is set.
 */
export function setupVnPosOrder(values: PosOrderSetupValues): PosOrderSetupResult {
  let toInvoice = values.toInvoice;
  let partnerId = values.partnerId;
  if (values.fiscalCountryCode === 'VN') {
    if (!values.lines.some((line) => line.refundedOrderlineId)) {
      toInvoice = values.toInvoice !== false;
    }
    partnerId = partnerId || values.defaultPartner;
  }
  return { toInvoice, partnerId };
}
