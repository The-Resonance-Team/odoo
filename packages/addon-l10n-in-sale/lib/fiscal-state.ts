// The two nested helpers of l10n_in_sale's _compute_fiscal_position_id,
// l10n_in_sale/models/sale_order.py:16-22 and :24-45.
import type { SaleFiscalContext, SaleOrderFiscalInput, SaleState } from './types';

/**
 * `_get_partner_fiscal` (l10n_in_sale/models/sale_order.py:16-22): the manual
 * fiscal position of the shipping partner, else the invoice partner, else the
 * order partner, under the order company. Returns null for Odoo's empty
 * recordset.
 */
export function partnerFiscalPositionId(order: SaleOrderFiscalInput): number | null {
  return (
    order.partnerShipping?.accountPositionId ??
    order.partnerInvoice?.accountPositionId ??
    order.partner?.accountPositionId ??
    null
  );
}

/**
 * `_get_fiscal_state` (l10n_in_sale/models/sale_order.py:24-45): the state
 * whose auto-apply fiscal position an Indian order should get.
 *
 * The partner to consider is the invoice partner, else the order partner. A
 * `special_economic_zone` GST treatment returns the SEZ state first. The
 * place of supply is the shipping partner when it shares the commercial
 * entity, else the partner to consider; a non-Indian country returns the
 * virtual foreign state. The state is the partner state, then the commercial
 * partner state, then the company state, and it is kept only when its country
 * (or the order's country code as fallback) is India. Returns null when Odoo
 * has no state to hand to the fiscal-position search.
 */
export function fiscalStateForSaleOrder(
  order: SaleOrderFiscalInput,
  context: SaleFiscalContext,
): SaleState | null {
  const partnerToConsider = order.partnerInvoice ?? order.partner;
  if (partnerToConsider?.gstTreatment === 'special_economic_zone') {
    return context.sezState;
  }

  const shipping = order.partnerShipping;
  // Python compares the two commercial_partner_id recordsets: two empty m2o
  // values are equal, and a non-empty shipping partner is then selected.
  const sameCommercialEntity =
    (partnerToConsider?.commercialPartnerId ?? null) === (shipping?.commercialPartnerId ?? null);
  const partner = sameCommercialEntity && shipping ? shipping : partnerToConsider;

  if (partner !== null && partner.countryCode !== null && partner.countryCode !== 'IN') {
    return context.foreignState;
  }
  const partnerState: SaleState | null =
    partner?.state ?? partnerToConsider?.commercialPartnerState ?? order.companyState ?? null;
  const countryCode = partnerState?.countryCode || order.countryCode;
  return countryCode === 'IN' ? partnerState : context.foreignState;
}
