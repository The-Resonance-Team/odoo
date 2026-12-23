/**
 * Screen decisions from l10n_pe_pos/static/src/overrides/components/.
 */

/**
 * `PaymentScreen.onMounted` (paymentt_screen/payment_screen.js:5-10): a
 * Peruvian company forces the current order to be invoiced.
 */
export function shouldForceInvoice(isPeru: boolean): boolean {
  return isPeru;
}

/** What `setPartnerToRefundOrder` decides. */
export type RefundPartnerAction = 'super' | 'set-partner' | 'none';

/** The record identities the ticket-screen override compares. */
export interface RefundPartnerInput {
  readonly isPeruvianCompany: boolean;
  /** The partner being applied to the refund order. */
  readonly partnerId: number | null | undefined;
  /** `destinationOrder.getPartner()?.id`. */
  readonly destinationPartnerId: number | null | undefined;
  /** `pos.config._consumidor_final_anonimo_id`. */
  readonly consumidorFinalId: number | null | undefined;
}

/**
 * `TicketScreen.setPartnerToRefundOrder` (ticket_screen/ticket_screen.js:4-16):
 * outside Peru the base method runs; in Peru the partner is set when the
 * destination has none or only the anonymous final consumer. Otherwise the
 * override does nothing. The action word is returned instead of performing the
 * `super` call or the assignment.
 */
export function refundPartnerAction(input: RefundPartnerInput): RefundPartnerAction {
  if (!input.isPeruvianCompany) {
    return 'super';
  }
  if (
    input.partnerId &&
    (!input.destinationPartnerId || input.destinationPartnerId === input.consumidorFinalId)
  ) {
    return 'set-partner';
  }
  return 'none';
}
