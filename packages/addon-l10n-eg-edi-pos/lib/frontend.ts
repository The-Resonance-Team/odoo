/**
 * Point of Sale frontend guards of l10n_eg_edi_pos. They are the decisions the
 * patched JavaScript methods make; dialogs, rendering and RPC are out of scope.
 */

/** `TicketScreen.showEtaStatus` (static/src/overrides/screens/ticket_screen.js:6-8). */
export function showEtaStatus(etaEnabled: boolean): boolean {
  return etaEnabled;
}

export interface InvoiceButtonGuardInput {
  readonly etaEnabled: boolean;
  readonly state: string | null | undefined;
}

/**
 * `InvoiceButton.click` (static/src/overrides/models/invoice_button.js:7-21):
 * blocks invoicing until the order is synchronized with ETA (`sent` or
 * `sent_test`). The caller shows the warning dialog when this is true.
 */
export function invoiceButtonBlocked(input: InvoiceButtonGuardInput): boolean {
  return input.etaEnabled && !['sent', 'sent_test'].includes(input.state ?? '');
}

export interface PartnerSelectionGuardInput {
  readonly etaEnabled: boolean;
  readonly isCompany: boolean | null | undefined;
}

/**
 * `PosStore.setPartnerToCurrentOrder`
 * (static/src/overrides/services/pos_store.js:7-16): an EG POS cannot select a
 * company partner; the caller shows the alert dialog when this is true.
 */
export function partnerSelectionBlocked(input: PartnerSelectionGuardInput): boolean {
  return input.etaEnabled && Boolean(input.isCompany);
}

export interface ThresholdPartnerGuardInput {
  /** The base `isOrderValid` answer. */
  readonly baseValid: boolean;
  /** `company.account_fiscal_country_id?.code`. */
  readonly fiscalCountryCode: string | null | undefined;
  readonly etaEnabled: boolean;
  readonly amountTotal: number;
  /** `pos.config._l10n_eg_edi_invoicing_threshold`; the JS falls back to 0. */
  readonly threshold: number | null | undefined;
  readonly partner:
    | { readonly name: string | null | undefined; readonly vat: string | null | undefined }
    | null
    | undefined;
}

/**
 * `OrderPaymentValidation.isOrderValid`
 * (static/src/overrides/utils/order_payment_validation.js:7-37): above the
 * threshold an EG POS order needs a partner with a name and a VAT/National ID.
 * The `%s` in the dialog is the threshold formatted with
 * `toLocaleString()`, which is a UI concern.
 */
export function thresholdPartnerBlocked(input: ThresholdPartnerGuardInput): boolean {
  if (!input.baseValid || input.fiscalCountryCode !== 'EG' || !input.etaEnabled) {
    return false;
  }
  const limit = input.threshold || 0;
  if (input.amountTotal < limit) return false;
  const partner = input.partner;
  return !partner || !partner.name || !partner.vat;
}
