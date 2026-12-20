/**
 * Partner AFIP identification of l10n_ar (models/res_partner.py).
 *
 * These are the pure decisions of the computes: the ORM writes the fields,
 * while the caller supplies the preferred identifier (picked by
 * ./partner-identifiers) and the province code.
 */
import {
  AR_AFIP_CODES,
  AR_CUIT_AFIP_CODE,
  AR_FOREIGN_ID_AFIP_CODE,
  AR_STATE_TO_CI_AFIP_CODE,
} from './afip-codes';
import { formatCuit } from './cuit';
import { isIdentifierVoid, type ArPreferredIdentifier } from './partner-identifiers';

/** Categories the base considers tax identifiers (odoo.tools.partner_identifiers). */
export const AR_TIN_CATEGORIES: readonly string[] = ['TIN', 'VAT', 'GST'];

/** VAT prefixes that identify a company in Argentina (models/res_partner.py:97-99). */
export const AR_COMPANY_VAT_PREFIXES: readonly string[] = ['30', '33', '34', '51', '55'];

export interface AfipIdentification {
  readonly afipCode: string | null;
  readonly afipIdValue: string | null;
}

/**
 * _compute_l10n_ar_afip_identification (models/res_partner.py:49-63).
 *
 * The preferred identifier is paired with its AFIP catalogue code: a
 * provincial CI derives its code from the state, a known identifier key has
 * its own code, an AR tax identifier without one is a CUIT, and anything
 * else is a foreign identity document. An empty identifier leaves both
 * fields empty.
 */
export function afipIdentification(
  identifier: ArPreferredIdentifier | null | undefined,
  stateCode?: string | null,
): AfipIdentification {
  if (!identifier) return { afipCode: null, afipIdValue: null };
  let afipCode: string | null;
  if (identifier.key === 'AR_CI') {
    afipCode = AR_STATE_TO_CI_AFIP_CODE[stateCode ?? ''] ?? null;
  } else {
    const isCuit =
      (identifier.countries ?? []).includes('AR') &&
      AR_TIN_CATEGORIES.includes(identifier.category ?? '');
    afipCode =
      AR_AFIP_CODES[identifier.key] ?? (isCuit ? AR_CUIT_AFIP_CODE : AR_FOREIGN_ID_AFIP_CODE);
  }
  return { afipCode, afipIdValue: identifier.value };
}

/**
 * _compute_l10n_ar_formatted_vat (models/res_partner.py:65-77): the CUIT of a
 * partner whose AFIP code is 80, formatted; the raw VAT when formatting fails
 * (stdnum never fails on a string, so this only happens for non-CUIT values);
 * and false (null here) for every other partner.
 */
export function formattedVat(
  vat: string | null | undefined,
  afipCode: string | null | undefined,
): string | null {
  if (afipCode !== AR_CUIT_AFIP_CODE || !vat) return null;
  return formatCuit(vat);
}

export interface ArCompanyIdentification {
  readonly afipCode: string | null;
  readonly vat: string | null;
  readonly countryCode: string | null;
  /** True when this partner is its own commercial partner (no parent). */
  readonly isCommercialPartner: boolean;
}

/**
 * The AR branch of _compute_is_company (models/res_partner.py:79-99).
 *
 * Returns null when the partner is not Argentine-identified, which is where
 * Odoo delegates to the generic compute (not ported here). For an identified
 * AR partner it returns whether the VAT prefix belongs to a company.
 */
export function l10nArIsCompany(input: ArCompanyIdentification): boolean | null {
  if (isIdentifierVoid(input.vat) || !input.afipCode || input.countryCode !== 'AR') return null;
  const prefix = (input.vat ?? '').slice(0, 2);
  return (
    input.afipCode === AR_CUIT_AFIP_CODE &&
    AR_COMPANY_VAT_PREFIXES.includes(prefix) &&
    input.isCommercialPartner
  );
}

/**
 * _get_id_number_sanitize (models/res_partner.py:170-180): the identifier
 * without separators, as an integer when it is all digits (a passport stays
 * alphanumeric), and 0 when the partner has no identifier - the number ARCA
 * expects for an anonymous consumer.
 */
export function sanitizeIdNumber(
  identifier: ArPreferredIdentifier | null | undefined,
): number | string {
  if (!identifier) return 0;
  const sanitized = identifier.value.replace(/[^0-9a-zA-Z]/g, '');
  return /^[0-9]+$/.test(sanitized) ? Number(sanitized) : sanitized;
}

/**
 * _check_l10n_ar_state (models/res_partner.py:101-111): a state ID (AR_CI)
 * requires a province that issues one. Returns Odoo's message, or null when
 * the values are acceptable.
 */
export function stateIdRequirementError(
  hasStateId: boolean,
  stateCode: string | null | undefined,
): string | null {
  if (!hasStateId) return null;
  if (AR_STATE_TO_CI_AFIP_CODE[stateCode ?? '']) return null;
  return (
    'The state ID (CI) requires an Argentine state on the address to determine' +
    ' its document type. Please set a state that issues a state ID (Buenos Aires,' +
    ' Córdoba, …)'
  );
}
