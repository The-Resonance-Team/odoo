import { GN_CHARTS, type GnFiscalPositionDefinition, type GnTemplateCode } from './bundle';

/** The partner facts the GN fiscal positions can match on. */
export interface GnPartnerLocation {
  /** ISO alpha-2 country code, as res.country.code; null when the partner has no country. */
  readonly countryCode: string | null;
}

/**
 * The fiscal position Odoo auto-applies to a partner, for the GN data.
 *
 * This specializes account.fiscal.position._get_fiscal_position and
 * _get_first_matching_fpos (addons/account/models/partner.py:259-291,
 * :220-225): without a partner country no position applies (:286-287), a
 * manual partner position would win (:278-284, not modelled here), and the
 * remaining auto-apply positions are tried by sequence. Both GN positions set
 * vat_required false and have no zip range, state or country group, so only
 * the country decides: 'National' (country base.gn, sequence 1) for a Guinea
 * partner, 'International' (no country, sequence 3) for any other country.
 */
export function gnFiscalPositionFor(
  templateCode: GnTemplateCode,
  partner: GnPartnerLocation,
  positions: readonly GnFiscalPositionDefinition[] = GN_CHARTS[templateCode].fiscalPositions,
): GnFiscalPositionDefinition | null {
  if (partner.countryCode === null) return null;
  const autoApply = positions
    .filter((position) => position.active && position.autoApply)
    .toSorted((left, right) => left.sequence - right.sequence);
  return (
    autoApply.find(
      (position) => position.countryCode === null || position.countryCode === partner.countryCode,
    ) ?? null
  );
}
