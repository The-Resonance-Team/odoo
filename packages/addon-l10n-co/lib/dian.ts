/**
 * DIAN identification of a Colombian partner.
 *
 * Ported from odoo-old/addons/l10n_co/models/res_partner.py
 * (Odoo 20 @67611077d3ee): the computed l10n_co_dian_id_code /
 * l10n_co_dian_id_value pair, the metadata registration and the portal
 * whitelist. Base's identifier registry and its preferred-identifier
 * selection (`_get_preferred_legal_entity_identifier_vals`) are not ported;
 * coDianId takes the vals that method returns.
 */
import {
  CO_ADDITIONAL_IDENTIFIERS_METADATA,
  CO_DIAN_CODES,
  CO_FOREIGN_ID_DIAN_CODE,
  CO_FOREIGN_VAT_DIAN_CODE,
  CO_NIT_DIAN_CODE,
  type CoIdentifierMetadata,
} from './partner-identifiers';

/**
 * The identifier vals l10n_co reads from base's
 * `_get_preferred_legal_entity_identifier_vals()`: `key` and `value` plus the
 * metadata spread into the dict (`category`, `countries`, `sequence`, ...).
 */
export interface CoLegalEntityIdentifierVals {
  readonly key: string;
  readonly value: string;
  readonly category?: string;
  readonly countries?: readonly string[];
}

/** The two DIAN fields Odoo computes on res.partner. */
export interface CoDianId {
  readonly code: string;
  readonly value: string;
}

/** base's TIN_CATEGORIES (odoo/tools/partner_identifiers.py:56). */
const TIN_CATEGORIES: readonly string[] = ['TIN', 'VAT', 'GST'];

/**
 * DIAN document code for one preferred identifier.
 * res_partner.py:41-48: a key of CO_DIAN_CODES wins; otherwise the category
 * decides between the foreign-document code (42), the Colombian NIT (31,
 * country CO) and the foreign VAT (50).
 */
export function coDianCodeForIdentifier(vals: CoLegalEntityIdentifierVals): string {
  const mapped = CO_DIAN_CODES[vals.key];
  if (mapped) return mapped;
  if (!TIN_CATEGORIES.includes(vals.category ?? '')) return CO_FOREIGN_ID_DIAN_CODE;
  if ((vals.countries ?? []).includes('CO')) return CO_NIT_DIAN_CODE;
  return CO_FOREIGN_VAT_DIAN_CODE;
}

/**
 * The DIAN identification of one partner, or null when there is no preferred
 * legal-entity identifier (Odoo sets both fields to False).
 * res_partner.py:33-50.
 */
export function coDianId(vals: CoLegalEntityIdentifierVals | null | undefined): CoDianId | null {
  if (!vals) return null;
  return { code: coDianCodeForIdentifier(vals), value: vals.value };
}

/**
 * CO metadata layered over the base registry: CO entries replace base ones
 * with the same key (the spread order of res_partner.py:52-54).
 */
export function coAllAdditionalIdentifiersMetadata<T>(
  base: Readonly<Record<string, T>>,
): Readonly<Record<string, T | CoIdentifierMetadata>> {
  return { ...base, ...CO_ADDITIONAL_IDENTIFIERS_METADATA };
}

/** Arguments of coPortalAdditionalIdentifiersWhitelist. */
export interface CoPortalWhitelistArgs {
  /** The whitelist returned by the base implementation (Odoo's super()). */
  readonly base?: Iterable<string>;
  /** `company.account_fiscal_country_id.code`; null when there is no company. */
  readonly companyFiscalCountryCode?: string | null;
  /** `country.code`; null when no country was given. */
  readonly countryCode?: string | null;
}

/**
 * The portal identifiers whitelist for a CO company: always PASSPORT, and
 * CO_CC/CO_CE when the partner country is Colombia too.
 * res_partner.py:56-63.
 */
export function coPortalAdditionalIdentifiersWhitelist(
  args: CoPortalWhitelistArgs = {},
): Set<string> {
  const whitelist = new Set(args.base ?? []);
  if (args.companyFiscalCountryCode === 'CO') {
    whitelist.add('PASSPORT');
    if (args.countryCode === 'CO') {
      whitelist.add('CO_CC');
      whitelist.add('CO_CE');
    }
  }
  return whitelist;
}
