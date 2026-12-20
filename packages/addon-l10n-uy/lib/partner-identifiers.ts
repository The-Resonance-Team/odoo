/**
 * Uruguayan partner identifiers.
 * Source: addons/l10n_uy/tools/partner_identifiers.py and
 * addons/l10n_uy/models/res_partner.py.
 */
import { UyError } from './errors';

/** Weight vector of the CI/NIE check digit (partner_identifiers.py:13). */
const CI_NIE_VECTOR = [2, 9, 8, 7, 6, 3, 4] as const;

/**
 * `_uy_ci_nie_validate` (partner_identifiers.py:16-28): remove the accepted
 * separators, require digits only, pad the body to seven digits, and compare
 * the last digit with `-sum % 10`. NIE skips the first body digit. The
 * normalized digits are returned. Non-ASCII decimal digits are a documented
 * gap (Odoo's `\d`/`int()` accept them, this port does not).
 */
function ciNieValidate(value: string, isNie: boolean): string {
  const digits = value.replace(/[\s.,:-]/g, '');
  if (!/^[0-9]+$/.test(digits)) {
    throw new UyError('invalid_identifier_format', `invalid_identifier_format: ${value}`);
  }
  const verifDigit = Number(digits[digits.length - 1]);
  const rawBody = isNie ? digits.slice(1, -1) : digits.slice(0, -1);
  const body = String(Number(rawBody || '0')).padStart(7, '0');
  if (body.length > 7) {
    throw new UyError('invalid_identifier_format', `invalid_identifier_format: ${value}`);
  }
  let sum = 0;
  for (let i = 0; i < 7; i += 1) {
    sum += Number(body[i]) * (CI_NIE_VECTOR[i] as number);
  }
  if ((10 - (sum % 10)) % 10 !== verifDigit) {
    throw new UyError('invalid_identifier_checksum', `invalid_identifier_checksum: ${value}`);
  }
  return digits;
}

/** `uy_ci_validate` (partner_identifiers.py:31-33): Uruguayan CI. */
export function uyCiValidate(value: string): string {
  return ciNieValidate(value, false);
}

/** `uy_nie_validate` (partner_identifiers.py:36-38): Uruguayan NIE. */
export function uyNieValidate(value: string): string {
  return ciNieValidate(value, true);
}

/**
 * Countries DGI treats specially (partner_identifiers.py:41): a Mercosur
 * national's document is the DNI.
 */
export const DGI_FOREIGN_COUNTRY_CODES: ReadonlySet<string> = new Set(['AR', 'BR', 'CL', 'PY']);

/** One additional-identifier metadata entry. */
export interface UyAdditionalIdentifierMetadata {
  readonly label: string;
  readonly help: string;
  readonly placeholder?: string;
  readonly category?: string;
  readonly countries?: readonly string[];
  readonly validationFunction?: (value: string) => string;
}

/**
 * `UY_ADDITIONAL_IDENTIFIERS_METADATA` (partner_identifiers.py:43-75). The
 * LazyTranslate values are ported as their English msgids; the ORM metadata
 * plumbing is out of scope.
 */
export const UY_ADDITIONAL_IDENTIFIERS_METADATA: Readonly<
  Record<string, UyAdditionalIdentifierMetadata>
> = {
  UY_CI: {
    label: 'CI',
    help: 'Cédula de Identidad (Uruguayan ID card).',
    placeholder: '3:402.010-1',
    category: 'CN',
    validationFunction: uyCiValidate,
    countries: ['UY'],
  },
  UY_DNI: {
    label: 'DNI',
    help: 'Documento Nacional de Identidad (AR, BR, CL or PY).',
    category: 'CN',
    countries: ['UY'],
  },
  UY_NIE: {
    label: 'NIE',
    help: 'Foreigner Identity Number.',
    placeholder: '93:402.010-1',
    category: 'CN',
    validationFunction: uyNieValidate,
    countries: ['UY'],
  },
  UY_NIFE: {
    label: 'NIFE',
    help: 'Foreign tax identification number.',
    category: 'EN',
    countries: ['UY'],
  },
  UY_OTR: {
    label: 'Otros',
    help: 'Other identification document.',
    countries: ['UY'],
  },
};

/** What the portal whitelist decision reads. */
export interface UyPortalWhitelistValues {
  readonly companyFiscalCountryCode: string | null;
  readonly countryCode: string | null;
}

/**
 * `_get_portal_additional_identifiers_whitelist` (res_partner.py:16-25): for
 * a Uruguayan company the portal exposes PASSPORT, plus UY_CI/UY_NIE for a
 * Uruguayan partner country or UY_DNI for a DGI special country. The super
 * implementation (account/models/partner.py:840-845) returns an empty set.
 */
export function portalAdditionalIdentifiersWhitelist(
  values: UyPortalWhitelistValues,
): ReadonlySet<string> {
  const whitelist = new Set<string>();
  if (values.companyFiscalCountryCode !== 'UY') return whitelist;
  whitelist.add('PASSPORT');
  if (values.countryCode === 'UY') {
    whitelist.add('UY_CI');
    whitelist.add('UY_NIE');
  } else if (values.countryCode !== null && DGI_FOREIGN_COUNTRY_CODES.has(values.countryCode)) {
    whitelist.add('UY_DNI');
  }
  return whitelist;
}
