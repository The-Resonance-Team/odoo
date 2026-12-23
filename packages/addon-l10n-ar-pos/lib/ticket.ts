// Pure port of the Argentina ticket-validation screen layout.
//
// Source: odoo-old/addons/l10n_ar_pos/views/templates.xml:4-29 (Odoo 20 @
// 67611077d3ee). QWeb rendering, the portal controller and the access token
// stay in the caller: this function decides which blocks the template shows.

/** Input of `ticketValidationLayout`. */
export interface TicketValidationInput {
  /** `pos_order.company_id.country_code`. */
  readonly companyCountryCode: string | null;
  /** `pos_order.is_singly_invoiced`. */
  readonly isSinglyInvoiced: boolean;
}

/** The blocks of `ticket_validation_screen` that depend on the company. */
export interface TicketValidationLayout {
  /** `get_my_invoice` is rendered: `country_code != 'AR'` (templates.xml:8). */
  readonly showGetMyInvoice: boolean;
  /** The unavailable-invoice warning: AR and not singly invoiced (line 11). */
  readonly showInvoiceUnavailable: boolean;
  /** `portal_details` is rendered: `country_code != 'AR'` (line 16). */
  readonly showPortalDetails: boolean;
  /** `get_info_div` is rendered: `country_code != 'AR'` (line 19). */
  readonly showGetInfo: boolean;
  /** The sign-in hint follows `get_info_div`: AR (line 22). */
  readonly showSignIn: boolean;
}

/**
 * `ticket_validation_screen` (templates.xml:4-29): an Argentine company hides
 * the "Get my Invoice" button and the partner form, warns when the order is
 * not singly invoiced, and offers a sign-in hint instead; any other company
 * keeps the invoice button and the partner form. `country_code` is a Char, so
 * an unset country is not AR.
 */
export function ticketValidationLayout(input: TicketValidationInput): TicketValidationLayout {
  const isAr = input.companyCountryCode === 'AR';
  return {
    showGetMyInvoice: !isAr,
    showInvoiceUnavailable: isAr && !input.isSinglyInvoiced,
    showPortalDetails: !isAr,
    showGetInfo: !isAr,
    showSignIn: isAr,
  };
}

/** The English warning of templates.xml:11 (translations are out of scope). */
export const INVOICE_UNAVAILABLE_MESSAGE =
  'Invoice not available. You can contact us for more info';

/** The English sign-in hint of templates.xml:23-25 (translations are out of scope). */
export const SIGN_IN_HINT_MESSAGE = 'Please Sign in in order to save your contact info';
