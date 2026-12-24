// Plain payment notification/response values shared by the Adyen helpers.
// These mirror the keys Odoo reads from `payment_data`; they carry no ORM.

/** The `amount` sub-document. */
export interface AmountData {
  readonly value?: number | null;
  readonly currency?: string | null;
}

/** The `paymentMethod` sub-document sent by the checkout endpoints. */
export interface AdyenPaymentMethodData {
  readonly type?: string;
  readonly brand?: string;
}

/** The subset of Adyen payment data Odoo 20 payment_adyen reads. */
export interface AdyenPaymentData {
  readonly eventCode?: string | null;
  readonly pspReference?: string | null;
  readonly paymentMethod?: AdyenPaymentMethodData | string | null;
  readonly resultCode?: string | null;
  readonly refusalReason?: string | null;
  readonly reason?: string | null;
  readonly amount?: AmountData | null;
  readonly merchantReference?: string | null;
  readonly originalReference?: string | null;
  readonly merchantAccountCode?: string | null;
  readonly success?: string | null;
  readonly additionalData?: Record<string, string> | null;
}
