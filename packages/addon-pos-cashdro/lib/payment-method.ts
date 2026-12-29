// Pure ports of Odoo 20 pos_cashdro pos.payment.method extension decisions.
// Source: odoo-old/addons/pos_cashdro/models/pos_payment_method.py

import { CASHDRO_PROVIDER } from './protocol';

export const CASHDRO_PAYMENT_METHOD_FIELDS = [
  'cashdro_ip',
  'cashdro_username',
  'cashdro_password',
  'cashdro_use_lna',
] as const;

export type CashdroPaymentMethodField = (typeof CASHDRO_PAYMENT_METHOD_FIELDS)[number];

export type CashdroPaymentMethodValues = {
  readonly cashdroIp: string | null;
  readonly cashdroUsername: string | null;
  readonly cashdroPassword: string | null;
  readonly cashdroUseLna: boolean;
};

/**
 * Odoo _get_cash_machine_selection: append ('cashdro', 'Cashdro') to the
 * existing cash machine selections.
 */
export function getCashMachineSelection(
  existing: readonly (readonly [string, string])[],
): (readonly [string, string])[] {
  return [...existing, [CASHDRO_PROVIDER, 'Cashdro']];
}

/**
 * Odoo _load_pos_data_fields: add Cashdro connection fields to the loaded POS
 * payment method payload.
 */
export function getLoadedPosDataFields(existing: readonly string[]): string[] {
  return [...existing, ...CASHDRO_PAYMENT_METHOD_FIELDS];
}

/** Neutralize target for data/neutralize.sql. */
export const CASHDRO_NEUTRALIZE_SQL = "UPDATE pos_payment_method\n   SET cashdro_ip = '0.0.0.0';";
