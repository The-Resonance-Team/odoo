// Defaults of the Spanish Facturae fields.
//
// Source: odoo-old/addons/l10n_es_edi_facturae/models/account_move.py:158-168
// (Odoo 20 @ 67611077d3ee): the two stored computes. Only a Spanish move gets
// a default, and an existing value is never overwritten.

import { DEFAULT_PAYMENT_MEANS, DEFAULT_REASON_CODE } from './constants';

/**
 * _compute_l10n_es_edi_facturae_reason_code (account_move.py:158-161): for a
 * Spanish move the reason code defaults to '10'; other countries keep what
 * they have.
 */
export function defaultReasonCode(
  countryCode: string | null | undefined,
  current: string | null | undefined,
): string | null | undefined {
  if (countryCode !== 'ES') return current;
  return current || DEFAULT_REASON_CODE;
}

/**
 * _compute_l10n_es_payment_means (account_move.py:163-168): for a Spanish move
 * the payment means defaults to '04'; other countries keep what they have.
 */
export function defaultPaymentMeans(
  countryCode: string | null | undefined,
  current: string | null | undefined,
): string | null | undefined {
  if (countryCode !== 'ES') return current;
  return current || DEFAULT_PAYMENT_MEANS;
}
