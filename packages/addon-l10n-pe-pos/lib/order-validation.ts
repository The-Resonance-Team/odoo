/**
 * Payment validation decisions from
 * l10n_pe_pos/static/src/app/utils/order_payment_validation.js:6-26.
 */

/** The partner fields the validation reads (Odoo's Char is false when unset). */
export interface ValidationPartner {
  readonly vat?: string | false | null;
}

/** The values `isOrderValid` decides on. */
export interface OrderValidationInput {
  /** What `super.isOrderValid()` returned. */
  readonly baseValid: boolean;
  readonly isPeruvianCompany: boolean;
  /** `this.order.getPartner()`. */
  readonly partner: ValidationPartner | null | undefined;
}

/** The dialog the patch opens when the identification is missing. */
export interface MissingIdentificationDialog {
  readonly title: 'Missing Field';
  readonly body: 'An Identification Number Is Required';
}

/** What the caller does after the decision. */
export interface OrderValidationDecision {
  readonly valid: boolean;
  /** `pos.editPartner(currentPartner)` before the dialog. */
  readonly editPartner: boolean;
  readonly dialog: MissingIdentificationDialog | null;
}

const MISSING_IDENTIFICATION: MissingIdentificationDialog = Object.freeze({
  title: 'Missing Field',
  body: 'An Identification Number Is Required',
});

/**
 * `isOrderValid` (order_payment_validation.js:7-25): outside Peru the base
 * result stands. In Peru an order with a partner but no VAT is refused, and
 * the partner form plus an alert dialog are opened. A missing partner is
 * allowed, and an already invalid base order stays invalid without a dialog.
 */
export function validateOrder(input: OrderValidationInput): OrderValidationDecision {
  if (!input.isPeruvianCompany && input.baseValid) {
    return { valid: input.baseValid, editPartner: false, dialog: null };
  }
  if (!input.baseValid) {
    return { valid: false, editPartner: false, dialog: null };
  }
  if (input.partner && !input.partner.vat) {
    return { valid: false, editPartner: true, dialog: MISSING_IDENTIFICATION };
  }
  return { valid: true, editPartner: false, dialog: null };
}
