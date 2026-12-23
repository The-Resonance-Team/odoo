/**
 * `pos.payment.method.l10n_eg_edi_pos_payment_code`
 * (l10n_eg_edi_pos/models/pos_payment_method.py:8-22): the ETA payment codes in
 * selection order, with `C` (Cash) as the field default.
 */
export const ETA_PAYMENT_CODES = [
  { value: 'C', label: 'Cash' },
  { value: 'V', label: 'Visa' },
  { value: 'P', label: 'Points' },
  { value: 'CC', label: 'Cash with contractor' },
  { value: 'VC', label: 'Visa with contractor' },
  { value: 'VO', label: 'Vouchers' },
  { value: 'PR', label: 'Promotion' },
  { value: 'GC', label: 'Gift Card' },
  { value: 'O', label: 'Others' },
] as const;

export type EtaPaymentCode = (typeof ETA_PAYMENT_CODES)[number]['value'];

export const ETA_DEFAULT_PAYMENT_CODE: EtaPaymentCode = 'C';

/**
 * `pos.order._l10n_eg_edi_pos_get_payment_method` (models/pos_order.py:322-326):
 * the first payment's method code, or Cash when there is no payment or the
 * code is unset.
 */
export function etaPaymentMethodCode(
  firstPaymentMethodCodes: readonly (string | null | undefined)[],
): string {
  return firstPaymentMethodCodes[0] || ETA_DEFAULT_PAYMENT_CODE;
}
