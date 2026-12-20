import { validateGtCui } from './cui';

/**
 * One entry of `res.partner._get_all_additional_identifiers_metadata` for
 * Guatemala. Mirrors GT_ADDITIONAL_IDENTIFIERS_METADATA,
 * l10n_gt/tools/partner_identifiers.py:25-34.
 *
 * The Odoo labels go through LazyTranslate (`_lt`, :8, :27-28); the lazy
 * translation is not ported and the English source strings are carried
 * as plain text.
 */
export interface GtIdentifierMetadata {
  readonly label: string;
  readonly help: string;
  readonly placeholder: string;
  /** Odoo's identifier category: 'CN' (company number / tax identifier). */
  readonly category: 'CN';
  readonly countries: readonly string[];
  /** Validates and normalizes; throws GtError on an invalid value. */
  readonly validationFunction: (value: string) => string;
}

/** The GT_CUI entry of l10n_gt/tools/partner_identifiers.py:26-33. */
export const GT_ADDITIONAL_IDENTIFIERS_METADATA: {
  readonly GT_CUI: GtIdentifierMetadata;
} = {
  GT_CUI: {
    label: 'CUI',
    help: 'Guatemalan unique identification code.',
    placeholder: '1234567890101',
    category: 'CN',
    validationFunction: validateGtCui,
    countries: ['GT'],
  },
};

/**
 * Merges the Guatemala identifier metadata over an existing metadata map.
 *
 * Ported from `_get_all_additional_identifiers_metadata`,
 * l10n_gt/models/res_partner.py:10-12: `{**super(), **GT_METADATA}`, so a
 * GT_CUI entry already present in the base map is replaced, not merged
 * field by field. The base entry in Odoo comes from
 * odoo/addons/base/models/res_partner.py:1769-1776.
 */
export function mergeGtAdditionalIdentifiersMetadata<T extends Record<string, unknown>>(
  base: T,
): Omit<T, 'GT_CUI'> & { readonly GT_CUI: GtIdentifierMetadata } {
  return {
    ...base,
    GT_CUI: GT_ADDITIONAL_IDENTIFIERS_METADATA.GT_CUI,
  } as Omit<T, 'GT_CUI'> & { readonly GT_CUI: GtIdentifierMetadata };
}

/** Country codes the portal whitelist decision compares. */
export interface GtPortalWhitelistInput {
  /**
   * `company.account_fiscal_country_id.code`; in this schema the fiscal
   * country lives on the CompanyAccount sidecar, so the caller resolves it.
   */
  readonly companyFiscalCountryCode?: string | null;
  /** `country.code` of the address being edited. */
  readonly countryCode?: string | null;
}

/**
 * Adds GT_CUI to the portal/eCommerce additional-identifier whitelist when
 * both the company fiscal country and the address country are Guatemala.
 *
 * Ported from `_get_portal_additional_identifiers_whitelist`,
 * l10n_gt/models/res_partner.py:14-19. Odoo mutates and returns the set its
 * `super()` produced (a fresh set, base contract at
 * account/models/partner.py:840-845); this port returns a new set and leaves
 * the argument untouched, which is observationally equivalent. A missing
 * company, fiscal country or address country is falsy in Odoo and fails the
 * equality here too (null never equals 'GT').
 */
export function gtPortalAdditionalIdentifiersWhitelist(
  base: ReadonlySet<string>,
  input: GtPortalWhitelistInput = {},
): Set<string> {
  const whitelist = new Set(base);
  if (input.companyFiscalCountryCode === 'GT' && input.countryCode === 'GT') {
    whitelist.add('GT_CUI');
  }
  return whitelist;
}
