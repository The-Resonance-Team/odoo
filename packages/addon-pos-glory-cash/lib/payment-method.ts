// Odoo 20 source: addons/pos_glory_cash/models/pos_payment_method.py

export const GLORY_PAYMENT_PROVIDER = 'glory';

export const GLORY_PAYMENT_FIELDS = [
  'glory_websocket_address',
  'glory_username',
  'glory_password',
  'glory_use_lna',
] as const;

/**
 * Mirror of _get_cash_machine_selection: append the Glory provider.
 */
export function getGloryCashMachineSelection(
  base: readonly (readonly [string, string])[],
): (readonly [string, string])[] {
  return [...base, [GLORY_PAYMENT_PROVIDER, 'Glory'] as const];
}
