// Place of supply and fiscal-position state selection of Odoo 20's l10n_in
// (l10n_in/models/account_invoice.py:113-190). Plain state values stand in for
// res.country.state recordsets; the fiscal-position search itself stays in the
// account module.

import type { GstTreatment } from './gst';

/** A state value the caller resolved: database id, GST TIN and country code. */
export interface SupplyState {
  readonly id: number;
  /** `l10n_in_tin`: '24' Gujarat, '96' foreign country, ... */
  readonly tin: string | null;
  readonly countryCode: string | null;
}

/** The partner fields the two computes read. */
export interface SupplyPartner {
  /** `commercial_partner_id.id`, null for an empty recordset. */
  readonly commercialPartnerId: number | null;
  readonly state: SupplyState | null;
  readonly countryCode: string | null;
  /** `property_account_position_id.id`, null when the partner has none. */
  readonly accountPositionId?: number | null;
}

/** The move fields `_compute_l10n_in_state_id` reads (account_invoice.py:113-133). */
export interface PlaceOfSupplyMove {
  readonly countryCode: string | null;
  readonly isSaleDocument: boolean;
  readonly journalType: string;
  readonly partner: SupplyPartner;
  readonly partnerShipping: SupplyPartner;
  /** `move.partner_id.commercial_partner_id.state_id`. */
  readonly commercialPartnerState: SupplyState | null;
  readonly companyState: SupplyState | null;
}

const sameState = (left: SupplyState | null, right: SupplyState | null): boolean =>
  left === null || right === null ? left === right : left.id === right.id;

/**
 * `_compute_l10n_in_state_id` (account_invoice.py:113-133): for an Indian sale
 * document the place of supply is the shipping partner when it shares the
 * commercial entity, at the partner, commercial partner or company state, and
 * the foreign state when that state is not Indian. Purchase documents use the
 * company state. Returns null when Odoo clears the field.
 */
export function computePlaceOfSupply<S extends SupplyState>(
  move: PlaceOfSupplyMove,
  foreignState: S,
): S | null {
  if (move.countryCode === 'IN' && move.isSaleDocument) {
    const partner =
      move.partner.commercialPartnerId !== null &&
      move.partner.commercialPartnerId === move.partnerShipping.commercialPartnerId
        ? move.partnerShipping
        : move.partner;
    if (partner.countryCode && partner.countryCode !== 'IN') return foreignState;
    const partnerState = partner.state ?? move.commercialPartnerState ?? move.companyState;
    const countryCode = partnerState?.countryCode ?? move.countryCode;
    if (countryCode !== 'IN') return foreignState;
    return partnerState as S | null;
  }
  if (move.countryCode === 'IN' && move.journalType === 'purchase') {
    return move.companyState as S | null;
  }
  return null;
}

/** The move fields `_get_fiscal_state` reads (account_invoice.py:134-190). */
export interface FiscalStateMove {
  readonly countryCode: string | null;
  readonly isInvoice: boolean;
  readonly partnerAccountPositionId: number | null;
  readonly partnerShippingAccountPositionId: number | null;
  readonly gstTreatment: GstTreatment | null;
  readonly isSaleDocument: boolean;
  readonly isPurchaseDocument: boolean;
  readonly placeOfSupplyState: SupplyState | null;
  readonly partnerState: SupplyState | null;
  readonly partnerCountryCode: string | null;
  readonly companyState: SupplyState | null;
}

/**
 * `_get_fiscal_state` (account_invoice.py:139-185): the state whose fiscal
 * position an invoice should get. Partner-set positions win (null here, the
 * standard module handles them), SEZ supply goes to the foreign state, sale
 * documents compare the place of supply with '96', and purchase documents
 * compare the place of supply with the vendor state and the company state.
 */
export function fiscalStateForMove<S extends SupplyState>(
  move: FiscalStateMove,
  foreignState: S,
  sezState: S,
): S | null {
  if (
    move.countryCode !== 'IN' ||
    !move.isInvoice ||
    move.partnerShippingAccountPositionId ||
    move.partnerAccountPositionId
  ) {
    return null;
  }
  if (move.gstTreatment === 'special_economic_zone') return sezState;
  if (move.isSaleDocument) {
    return move.placeOfSupplyState?.tin !== '96'
      ? (move.placeOfSupplyState as S | null)
      : foreignState;
  }
  if (move.isPurchaseDocument && move.partnerCountryCode === 'IN') {
    const posState = move.placeOfSupplyState as S | null;
    if (posState?.tin === '96') return posState;
    if (sameState(posState, move.partnerState as S | null)) return move.companyState as S | null;
    if (!sameState(posState, move.partnerState as S | null)) {
      return sameState(posState, move.companyState as S | null)
        ? (move.partnerState as S | null)
        : posState;
    }
  }
  return null;
}

/**
 * Odoo groups moves by `_get_fiscal_state` and then resolves each state's
 * fiscal position; this keeps the grouping half: one entry per state in first
 * appearance order, with Odoo's grouped() ordering.
 */
export function groupMovesByFiscalState<S extends SupplyState>(
  moves: readonly ({ readonly id: number } & FiscalStateMove)[],
  foreignState: S,
  sezState: S,
): { readonly state: S | null; readonly moveIds: readonly number[] }[] {
  const groups = new Map<number | null, { state: S | null; moveIds: number[] }>();
  for (const move of moves) {
    const state = fiscalStateForMove(move, foreignState, sezState);
    const key = state?.id ?? null;
    let group = groups.get(key);
    if (!group) {
      group = { state, moveIds: [] };
      groups.set(key, group);
    }
    group.moveIds.push(move.id);
  }
  return [...groups.values()];
}
