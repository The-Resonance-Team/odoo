// Pure ports of Odoo 20 `payment_custom` provider decisions.
// Source: addons/payment_custom/models/payment_provider.py

import { CUSTOM_PROVIDER_CODE, DEFAULT_PAYMENT_METHOD_CODES, type CustomMode } from './const';

export type DomainTerm = readonly [string, string, unknown];
export type Domain = readonly DomainTerm[];

/**
 * SQL constraint `_custom_providers_setup`:
 * "Only custom providers should have a custom mode."
 * CHECK(custom_mode IS NULL OR (code = 'custom' AND custom_mode IS NOT NULL))
 */
export function isCustomProviderSetupValid(
  code: string,
  customMode: string | null | undefined,
): boolean {
  const mode = customMode ?? null;
  return mode === null || (code === CUSTOM_PROVIDER_CODE && mode !== null);
}

/**
 * _compute_partner_bank_id:
 * provider.partner_bank_id = provider.company_id.partner_id.bank_ids[:1]
 * Returns the first bank id (Odoo recordset order) or null.
 */
export function computePartnerBankId(bankIds: readonly bigint[]): bigint | null {
  return bankIds[0] ?? null;
}

/**
 * copy_data: when the provider is a wire transfer custom provider, force
 * is_live=True on each copied vals dict. Other modes delegate to super.
 */
export function applyCopyDataValues<T extends Record<string, unknown>>(
  customMode: string | null | undefined,
  valsList: readonly T[],
): T[] {
  if (customMode !== 'wire_transfer') {
    return valsList.map((v) => ({ ...v }));
  }
  return valsList.map((v) => ({ ...v, is_live: true }));
}

/**
 * _get_default_payment_method_codes: for pay_on_invoice or wire_transfer
 * custom modes returns the addon default codes; otherwise delegates to super.
 * Returns null to signal "delegate to super".
 */
export function getDefaultPaymentMethodCodes(
  customMode: string | null | undefined,
): ReadonlySet<string> | null {
  if (customMode !== 'pay_on_invoice' && customMode !== 'wire_transfer') {
    return null;
  }
  return DEFAULT_PAYMENT_METHOD_CODES;
}

/**
 * _get_custom_bank_account: only wire transfer providers expose a bank account.
 * Returns the partner bank id to display, or null.
 */
export function getCustomBankAccountId(
  customMode: string | null | undefined,
  partnerBankId: bigint | null | undefined,
): bigint | null {
  if (customMode === 'wire_transfer') {
    return partnerBankId ?? null;
  }
  return null;
}

/**
 * _get_provider_domain: when looking up a 'custom' provider with a specific
 * custom_mode, narrows the domain by custom_mode.
 */
export function getProviderDomain(
  baseDomain: readonly DomainTerm[],
  providerCode: string,
  customMode: string | null | undefined,
): DomainTerm[] {
  if (providerCode === CUSTOM_PROVIDER_CODE && customMode) {
    return [...baseDomain, ['custom_mode', '=', customMode]];
  }
  return [...baseDomain];
}

/**
 * _get_removal_values: nullify the custom_mode field on provider removal.
 */
export function getRemovalValues<T extends Record<string, unknown>>(
  baseValues: T,
): T & { custom_mode: null } {
  return { ...baseValues, custom_mode: null };
}

export type { CustomMode };
