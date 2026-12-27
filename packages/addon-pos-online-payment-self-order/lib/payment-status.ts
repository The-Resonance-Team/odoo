export interface PaymentStatusValues {
  pos_primary_color?: string;
  [key: string]: unknown;
}

export interface PaymentStatusConfig {
  selfOrderPrimaryColor: string | false | null | undefined;
}

/**
 * Odoo `PosPaymentStatusSelfOrder._update_payment_status_values`: expose the
 * self-order primary color to the online payment status page.
 */
export function addSelfOrderPrimaryColor<T extends PaymentStatusValues>(
  values: T,
  config: PaymentStatusConfig,
): T & { pos_primary_color: string | false | null | undefined } {
  return {
    ...values,
    pos_primary_color: config.selfOrderPrimaryColor,
  };
}
