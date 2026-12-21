import type { CoTranslatedText } from './types';

/**
 * DIAN document type codes of l10n_co.
 *
 * Source: l10n_co/tools/partner_identifiers.py:6-20 (Odoo 20).
 */

/** TIN of a Colombian legal entity (NIT). */
export const CO_NIT_DIAN_CODE = '31';
/** NIT of another country (foreign VAT). */
export const CO_FOREIGN_VAT_DIAN_CODE = '50';
/** Foreign identification document. */
export const CO_FOREIGN_ID_DIAN_CODE = '42';

/** Identifier key -> DIAN code (partner_identifiers.py:10-20). */
export const CO_DIAN_CODES: Readonly<Record<string, string>> = {
  CO_CC: '13',
  CO_CE: '22',
  CO_NIUP: '91',
  CO_PEP: '47',
  CO_PPT: '48',
  CO_RC: '11',
  CO_TE: '21',
  CO_TI: '12',
  PASSPORT: '41',
};

/** One additional identifier's metadata (res_partner.py:22-70). */
export interface CoAdditionalIdentifierMetadata {
  readonly label: CoTranslatedText;
  readonly help: CoTranslatedText;
  /** CN = citizen number; see odoo/tools/partner_identifiers.py:57-58. */
  readonly category: string;
  readonly countries: readonly string[];
}

/**
 * The identifiers l10n_co adds to res.partner.additional_identifiers
 * (partner_identifiers.py:22-70). Labels and helps are LazyTranslate
 * sources; the es_419 values are its Spanish translations.
 */
export const CO_ADDITIONAL_IDENTIFIERS_METADATA: Readonly<
  Record<string, CoAdditionalIdentifierMetadata>
> = {
  CO_CC: {
    label: { en_US: 'Cédula de ciudadanía', es_419: 'Cédula de ciudadanía' },
    help: {
      en_US: 'Colombian citizenship ID card (Cédula de ciudadanía).',
      es_419: 'Cédula de ciudadanía colombiana.',
    },
    category: 'CN',
    countries: ['CO'],
  },
  CO_CE: {
    label: { en_US: 'Cédula de extranjería', es_419: 'Cédula de extranjería' },
    help: {
      en_US: 'Colombian foreigner ID card (Cédula de extranjería).',
      es_419: 'Cédula de extranjería.',
    },
    category: 'CN',
    countries: ['CO'],
  },
  CO_NIUP: {
    label: { en_US: 'NIUP', es_419: 'NIUP' },
    help: {
      en_US: 'Número de Identificación Único Personal.',
      es_419: 'Número de Identificación Único Personal.',
    },
    category: 'CN',
    countries: ['CO'],
  },
  CO_PEP: {
    label: { en_US: 'PEP', es_419: 'PEP' },
    help: {
      en_US: 'Permiso Especial de Permanencia.',
      es_419: 'Permiso Especial de Permanencia.',
    },
    category: 'CN',
    countries: ['CO'],
  },
  CO_PPT: {
    label: { en_US: 'PPT', es_419: 'PPT' },
    help: {
      en_US: 'Permiso por Protección Temporal.',
      es_419: 'Permiso por Protección Temporal.',
    },
    category: 'CN',
    countries: ['CO'],
  },
  CO_RC: {
    label: { en_US: 'Registro Civil', es_419: 'Registro civil' },
    help: {
      en_US: 'Colombian civil registration document (Registro Civil).',
      es_419: 'Registro civil colombiano.',
    },
    category: 'CN',
    countries: ['CO'],
  },
  CO_TE: {
    label: { en_US: 'Tarjeta de extranjería', es_419: 'Tarjeta de extranjería' },
    help: {
      en_US: 'Colombian foreigner card (Tarjeta de extranjería).',
      es_419: 'Tarjeta de extranjería.',
    },
    category: 'CN',
    countries: ['CO'],
  },
  CO_TI: {
    label: { en_US: 'Tarjeta de Identidad', es_419: 'Tarjeta de identidad' },
    help: {
      en_US: 'Colombian identity card for minors (Tarjeta de Identidad).',
      es_419: 'Tarjeta de identidad.',
    },
    category: 'CN',
    countries: ['CO'],
  },
};

/**
 * _get_all_additional_identifiers_metadata (res_partner.py:52-54):
 * `{**super(), **CO_ADDITIONAL_IDENTIFIERS_METADATA}`, so a CO entry wins on
 * a key collision with the caller's base metadata.
 */
export function coAdditionalIdentifiersMetadata(
  base: Readonly<Record<string, CoAdditionalIdentifierMetadata>> = {},
): Record<string, CoAdditionalIdentifierMetadata> {
  return { ...base, ...CO_ADDITIONAL_IDENTIFIERS_METADATA };
}

/**
 * The preferred legal entity identifier of a partner, as returned by
 * res.partner._get_preferred_legal_entity_identifier_vals
 * (odoo/addons/base/models/res_partner.py:1806-1821): `key`, `value` and the
 * winning identifier's metadata. Only the fields the CO decision reads are
 * modelled.
 */
export interface CoPreferredIdentifier {
  readonly key: string;
  readonly value: string;
  readonly category?: string;
  readonly countries?: readonly string[];
}

/** The DIAN identification a partner is invoiced with. */
export interface CoDianIdentification {
  /** l10n_co_dian_id_code: the DIAN document type. */
  readonly code: string;
  /** l10n_co_dian_id_value: the identifier value. */
  readonly value: string;
}

// odoo/tools/partner_identifiers.py:56. The base package owns this list; it
// is repeated because the CO decision branches on it.
const TIN_CATEGORIES: readonly string[] = ['TIN', 'VAT', 'GST'];

/**
 * _compute_l10n_co_dian_id (res_partner.py:31-50): pair the partner's
 * preferred identifier with the DIAN code describing which document it is.
 *
 * A known additional identifier key uses its CO_DIAN_CODES entry. Otherwise
 * a category that is not a TIN category (including no category) is a foreign
 * identification document (42); a TIN issued in CO is a NIT (31); any other
 * TIN is a foreign VAT (50). Returns null where Odoo writes False to both
 * fields.
 */
export function coDianIdentification(
  vals: CoPreferredIdentifier | null | undefined,
): CoDianIdentification | null {
  if (!vals) return null;
  // Object.hasOwn: a plain record inherits Object.prototype, unlike a dict.
  let code = Object.hasOwn(CO_DIAN_CODES, vals.key) ? CO_DIAN_CODES[vals.key] : undefined;
  if (!code) {
    if (!vals.category || !TIN_CATEGORIES.includes(vals.category)) {
      code = CO_FOREIGN_ID_DIAN_CODE;
    } else if ((vals.countries ?? []).includes('CO')) {
      code = CO_NIT_DIAN_CODE;
    } else {
      code = CO_FOREIGN_VAT_DIAN_CODE;
    }
  }
  return { code, value: vals.value };
}

/** A company as the portal whitelist reads it. */
export interface CoPortalCompany {
  /** company.account_fiscal_country_id.code */
  readonly accountFiscalCountryCode?: string | null;
}

/** A country as the portal whitelist reads it. */
export interface CoPortalCountry {
  /** country.code */
  readonly code?: string | null;
}

/**
 * _get_portal_additional_identifiers_whitelist (res_partner.py:56-63): the
 * additional identifiers exposed on the portal and eCommerce checkout forms.
 *
 * For a CO-fiscal-country company, PASSPORT is exposed; for a CO country as
 * well, CO_CC and CO_CE. Odoo mutates the set returned by super(); this pure
 * form takes that base set (account's base implementation returns an empty
 * set) and returns a new set without touching the argument.
 */
export function coPortalAdditionalIdentifiersWhitelist(
  base: ReadonlySet<string> = new Set(),
  company: CoPortalCompany | null = null,
  country: CoPortalCountry | null = null,
): Set<string> {
  const whitelist = new Set(base);
  if (company && company.accountFiscalCountryCode === 'CO') {
    whitelist.add('PASSPORT');
    if (country && country.code === 'CO') {
      whitelist.add('CO_CC');
      whitelist.add('CO_CE');
    }
  }
  return whitelist;
}
