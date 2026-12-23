// Pure port of the `res.partner` extension. Source:
// odoo-old/addons/l10n_vn_edi_viettel_pos/models/res_partner.py.
// The master-data record and the ORM search stay in the caller.

import type { PosDomain, PosDomainLeaf } from './types';

export interface WalkInCustomerUnlinkValues {
  /** Id of the walk-in customer, when the data record exists. */
  readonly walkInCustomerId: number | null | undefined;
  /** Ids of the partners being unlinked (`self` of the ondelete method). */
  readonly partnerIds: readonly number[];
  /** `walk_in_customer.display_name`, interpolated in the message. */
  readonly walkInCustomerDisplayName: string;
}

/**
 * `_vn_unlink_except_master_data` (res_partner.py:11-22): refuse to delete the
 * walk-in customer. Odoo raises `UserError`; the port returns the message so
 * the caller decides, and `null` when the deletion is allowed.
 */
export function walkInCustomerUnlinkError(values: WalkInCustomerUnlinkValues): string | null {
  if (
    values.walkInCustomerId === null ||
    values.walkInCustomerId === undefined ||
    !values.partnerIds.includes(values.walkInCustomerId)
  ) {
    return null;
  }
  return `Deleting the partner ${values.walkInCustomerDisplayName} is not allowed because it is required by the Vietnam point of sale.`;
}

/** `Domain.OR([domain, [('id', '=', walk_in_customer_id)]])`
 * (res_partner.py:30), kept as a tagged tree because the ORM search is not
 * ported. Semantically it is "the base domain OR the walk-in customer". */
export interface PosDomainOr {
  readonly op: 'or';
  readonly operands: readonly [PosDomain, PosDomainLeaf];
}

export interface PosPartnerDomainValues {
  /** The base `_load_pos_data_domain` result. */
  readonly domain: PosDomain;
  /** `env.company.country_id.code` (res_partner.py:28). */
  readonly countryCode: string | null | undefined;
  readonly walkInCustomerId: number;
}

/**
 * `_load_pos_data_domain` (res_partner.py:24-31): outside Vietnam the base
 * domain is unchanged; for Vietnam it is ORed with the walk-in customer so the
 * POS always loads it. `Domain.OR` over an empty (TRUE) domain is TRUE; the
 * tree keeps that meaning rather than pre-simplifying it.
 */
export function posPartnerDomain(values: PosPartnerDomainValues): PosDomain | PosDomainOr {
  if (values.countryCode !== 'VN') {
    return values.domain;
  }
  return {
    op: 'or',
    operands: [values.domain, ['id', '=', values.walkInCustomerId]],
  };
}
