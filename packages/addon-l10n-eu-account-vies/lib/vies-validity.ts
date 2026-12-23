// Batch plan for the `vies_valid` compute and the IAP update cron.
//
// Source: odoo-old/addons/l10n_eu_account_vies/models/res_partner.py
// (Odoo 20 @ 67611077d3ee).

import { hasVat } from './partner';
import { viesStatusUpdate, type ViesStatus } from './status';

/** The parent record values `partner.parent_id` exposes to the compute. */
export interface ViesPartnerParent {
  id: string;
  vat: string | null;
  viesValid: boolean;
}

/** One partner in the `vies_valid` batch. */
export interface ViesPartnerRecord {
  id: string;
  vat: string | null;
  parent: ViesPartnerParent | null;
  viesValid: boolean;
}

/** The outcome for one partner in the batch. */
export interface ViesPartnerUpdate {
  id: string;
  viesValid: boolean;
  message: string | null;
  /** The VIES status when the partner was checked; null when skipped or inherited. */
  status: ViesStatus | null;
}

export interface ViesValidityPlanInput {
  partners: readonly ViesPartnerRecord[];
  /** `res.company.search_count([('vat_check_vies', '=', True)]) > 0`. */
  anyCompanyVatCheckVies: boolean;
  /** `partner._check_vies_validity_iap()`, the IAP call for one VAT. */
  checkVat: (vat: string) => ViesStatus;
}

/**
 * `_compute_vies_valid` (res_partner.py:43-58): with no company enabling the
 * VIES check every partner becomes invalid. Otherwise partners are processed
 * parents first (a stable sort on `bool(parent_id)`, like Odoo's
 * `recordset.sorted`): a partner without a usable VAT is invalid, a child
 * sharing its parent's VAT inherits the parent's value, and every other
 * partner asks IAP and applies `_update_vies_status`.
 *
 * The batch is modelled explicitly: a parent in the batch contributes its
 * current value, a parent outside it its input record value. Updates come back
 * in processing order.
 */
export function planViesValidity(input: ViesValidityPlanInput): ViesPartnerUpdate[] {
  const { partners, anyCompanyVatCheckVies, checkVat } = input;
  if (!anyCompanyVatCheckVies) {
    return partners.map((partner) => ({
      id: partner.id,
      viesValid: false,
      message: null,
      status: null,
    }));
  }

  const current = new Map(partners.map((partner) => [partner.id, partner.viesValid]));
  const ordered = [...partners].sort(
    (a, b) => Number(a.parent !== null) - Number(b.parent !== null),
  );
  const updates: ViesPartnerUpdate[] = [];
  for (const partner of ordered) {
    const vat = partner.vat;
    if (!hasVat(vat)) {
      current.set(partner.id, false);
      updates.push({ id: partner.id, viesValid: false, message: null, status: null });
      continue;
    }
    if (partner.parent && partner.parent.vat === vat) {
      const inherited = current.get(partner.parent.id) ?? partner.parent.viesValid;
      current.set(partner.id, inherited);
      updates.push({ id: partner.id, viesValid: inherited, message: null, status: null });
      continue;
    }
    const status = checkVat(vat);
    const update = viesStatusUpdate(status);
    current.set(partner.id, update.viesValid);
    updates.push({ id: partner.id, ...update, status });
  }
  return updates;
}

/** One `_read_group` row of partners sharing a VAT. */
export interface ViesVatGroup {
  vat: string;
  partnerIds: string[];
  status: ViesStatus;
}

export interface ViesGroupPartner {
  id: string;
  vat: string | null;
}

/**
 * `_cron_check_vies_validity_iap` grouping (res_partner.py:136-148):
 * `_read_group(domain=[('vat', 'in', vats)], groupby=['vat'],
 * aggregates=['id:recordset'])` keeps only partners whose VAT is a key of the
 * IAP response, one group per VAT. Odoo does not order `_read_group` rows;
 * this port keeps the response's key order and the input partner order, and
 * drops VATs with no partner.
 */
export function groupPartnersByVat(
  partners: readonly ViesGroupPartner[],
  vatToStatus: Readonly<Record<string, ViesStatus>>,
): ViesVatGroup[] {
  const groups = new Map<string, string[]>(Object.keys(vatToStatus).map((vat) => [vat, []]));
  for (const partner of partners) {
    if (partner.vat && groups.has(partner.vat)) {
      groups.get(partner.vat)?.push(partner.id);
    }
  }
  return [...groups]
    .filter(([, partnerIds]) => partnerIds.length > 0)
    .map(([vat, partnerIds]) => ({ vat, partnerIds, status: vatToStatus[vat] }));
}

/** The cron's full update plan: every grouped partner gets its VAT's status. */
export function planViesUpdate(
  partners: readonly ViesGroupPartner[],
  vatToStatus: Readonly<Record<string, ViesStatus>>,
): ViesPartnerUpdate[] {
  return groupPartnersByVat(partners, vatToStatus).flatMap((group) => {
    const update = viesStatusUpdate(group.status);
    return group.partnerIds.map((id) => ({ id, ...update, status: group.status }));
  });
}
