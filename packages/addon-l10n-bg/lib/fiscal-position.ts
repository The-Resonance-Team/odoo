import {
  getFiscalPosition,
  type FiscalCompanyInput,
  type FiscalPartnerInput,
  type FiscalPositionMatchInput,
} from '@odoo/pkg-tax/fiscal-position';

import { BG_FISCAL_POSITIONS, type BgFiscalPositionBundleRow } from './bundle';
import { BgError } from './errors';

/**
 * The BG fiscal positions as the generic matching sees them.
 *
 * l10n_bg defines four auto-apply positions in
 * data/template/account.fiscal.position-bg.csv: Domestic (country BG),
 * EU B2B (Europe group, VAT required), EU B2C (Europe group) and Outside EU
 * (no country or group). Matching itself is account/models/partner.py and is
 * already ported by @odoo/pkg-tax/fiscal-position; this module only supplies
 * the BG rows as its pure input. Ids are opaque strings chosen by the caller
 * (xmlids in the tests), because pkg-tax compares them without dereferencing.
 * The generic algorithm is _get_fiscal_position of
 * odoo-old/addons/account/models/partner.py:261-291.
 */

export interface BgFiscalPositionIds {
  /** Id of the company that owns the positions. */
  readonly companyId: string;
  /** Id of the `base.bg` country record. */
  readonly bgCountryId: string;
  /** Id of the `account.europe_vat` country group record. */
  readonly europeCountryGroupId: string;
}

const BG_COUNTRY_XMLID = 'base.bg';
const EUROPE_GROUP_XMLID = 'account.europe_vat';

export interface BgFiscalPositionMatchRow extends FiscalPositionMatchInput {
  readonly xmlid: string;
}

/**
 * Map the four BG positions onto pkg-tax's matching input. Odoo's
 * account.fiscal.position has no zip or state columns in this template, and
 * the Europe group has no excluded states in the BG data.
 */
export function bgFiscalPositionMatchRows(
  ids: BgFiscalPositionIds,
  positions: readonly BgFiscalPositionBundleRow[] = BG_FISCAL_POSITIONS,
): readonly BgFiscalPositionMatchRow[] {
  return positions.map((position) => {
    if (position.countryXmlid !== null && position.countryXmlid !== BG_COUNTRY_XMLID) {
      throw new BgError(
        'inconsistent_bundle',
        `inconsistent_bundle: ${position.xmlid} has unknown country ${position.countryXmlid}`,
      );
    }
    if (position.countryGroupXmlid !== null && position.countryGroupXmlid !== EUROPE_GROUP_XMLID) {
      throw new BgError(
        'inconsistent_bundle',
        `inconsistent_bundle: ${position.xmlid} has unknown country group ${position.countryGroupXmlid}`,
      );
    }
    return {
      xmlid: position.xmlid,
      id: position.xmlid,
      sequence: position.sequence ?? 0,
      companyId: ids.companyId,
      companyParentIds: [ids.companyId],
      autoApply: position.autoApply,
      vatRequired: position.vatRequired,
      zipFrom: null,
      zipTo: null,
      stateIds: [],
      countryId: position.countryXmlid === null ? null : ids.bgCountryId,
      countryGroupId: position.countryGroupXmlid === null ? null : ids.europeCountryGroupId,
      countryGroupExcludeStateIds: [],
    };
  });
}

export interface BgFiscalPositionQuery {
  /** The billing partner, as _get_fiscal_position reads it. */
  readonly partner: FiscalPartnerInput;
  /** The company of env.company. */
  readonly company: FiscalCompanyInput;
  /** The delivery partner, when it differs or is known. */
  readonly delivery?: FiscalPartnerInput | null;
}

/**
 * _get_fiscal_position(partner, delivery) over the BG positions: the returned
 * value is the xmlid of the matched position, or null. The generic algorithm
 * (manual position first, country requirement, auto-apply filtering and
 * sequence order) is pkg-tax's port; this function only binds the BG rows.
 */
export function bgFiscalPositionFor(
  ids: BgFiscalPositionIds,
  query: BgFiscalPositionQuery,
  positions: readonly BgFiscalPositionBundleRow[] = BG_FISCAL_POSITIONS,
): string | null {
  const matched = getFiscalPosition(
    bgFiscalPositionMatchRows(ids, positions),
    query.partner,
    query.company,
    query.delivery ?? null,
  );
  return matched === null ? null : String(matched);
}
