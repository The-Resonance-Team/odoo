import { SgError } from './errors';
import { validateSgUenIdentifier } from './uen';

/**
 * Partner/company UEN helpers of l10n_sg.
 *
 * res_partner.py:7-25 stores the UEN in the generic additional_identifiers JSON
 * under SG_UEN (compute/inverse), and res_company.py:10 delegates to the
 * company partner; base_document_layout.py:7 reads it from the company. The
 * ORM fields themselves are out of scope; these helpers decide the values.
 */

export const SG_UEN_IDENTIFIER = 'SG_UEN';

const VOID_IDENTIFIERS: ReadonlySet<string> = new Set(['/', 'na', 'NA', 'N/A', 'not applicable']);

/** normalize_identifier (odoo/tools/partner_identifiers.py:1074-1076). */
export function normalizeSgIdentifier(value: string): string | null {
  if (VOID_IDENTIFIERS.has(value)) return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

/** _get_additional_identifier('SG_UEN') (base res_partner.py:1700-1705). */
export function partnerUen(
  additionalIdentifiers: Readonly<Record<string, unknown>> | null | undefined,
): string | undefined {
  const value = additionalIdentifiers?.[SG_UEN_IDENTIFIER];
  return typeof value === 'string' ? value : undefined;
}

/**
 * _inverse_l10n_sg_unique_entity_number (res_partner.py:18-20) through
 * _set_additional_identifier (base res_partner.py:1707-1723): empty removes
 * the key, otherwise the value is validated and stored normalized. Odoo raises
 * a ValidationError; this throws SgError('invalid_identifier') with the same
 * message shape.
 */
export function setPartnerUen(
  additionalIdentifiers: Readonly<Record<string, unknown>> | null | undefined,
  value: string | null | undefined,
): Record<string, string> {
  const identifiers: Record<string, string> = {};
  for (const [key, entry] of Object.entries(additionalIdentifiers ?? {})) {
    if (typeof entry === 'string') identifiers[key] = entry;
  }
  const normalized = value ? normalizeSgIdentifier(value) : null;
  if (!normalized) {
    delete identifiers[SG_UEN_IDENTIFIER];
    return identifiers;
  }
  try {
    identifiers[SG_UEN_IDENTIFIER] = validateSgUenIdentifier(normalized);
  } catch {
    throw new SgError(
      'invalid_identifier',
      `Invalid identifier: ${value} (UEN).\nExample: 00192200M`,
    );
  }
  return identifiers;
}

/**
 * _deduce_country_code (res_partner.py:22-26): a set SG_UEN wins over the
 * country the base checks deduced. `fallbackCountryCode` is that base result.
 */
export function deduceCountryCodeWithUen(
  uen: string | null | undefined,
  fallbackCountryCode: string | null,
): string | null {
  return uen ? 'SG' : fallbackCountryCode;
}

/** res_company.py:10: the company UEN is the company partner's UEN. */
export function companyUen(partnerUenValue: string | null | undefined): string | null {
  return partnerUenValue ?? null;
}

/** base_document_layout.py:7: the layout reads the company UEN. */
export function documentLayoutUen(companyUenValue: string | null | undefined): string | null {
  return companyUenValue ?? null;
}
