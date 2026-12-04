// Fiscal position matching of account/models/partner.py:220-255 (`_get_first_matching_fpos`,
// `_get_fpos_validation_functions`) and `has_vat` (base/models/res_partner.py:942-945). Pure functions.
import { zipInRange } from './fiscal-position-zip';
import type { FiscalPartnerInput, FiscalPositionMatchInput } from './fiscal-position-types';
import type { OpaqueId } from './types';

/** `has_vat`: a non-empty vat other than `'/'`, `'na'` and `'NA'`; exact comparison, no trimming. */
export function hasVat(vat: string | null | undefined): boolean {
  return vat != null && vat !== '' && vat !== '/' && vat !== 'na' && vat !== 'NA';
}

/** The validators of `_get_fpos_validation_functions`, in Odoo's order: vat, zip, state, country, country group. */
export function fiscalPositionValidators(
  partner: FiscalPartnerInput,
): ((fpos: FiscalPositionMatchInput) => boolean)[] {
  return [
    (fpos) => !fpos.vatRequired || hasVat(partner.vat),
    (fpos) => zipInRange(fpos.zipFrom, fpos.zipTo, partner.zip),
    (fpos) =>
      fpos.stateIds.length === 0 ||
      (partner.stateId !== null && fpos.stateIds.includes(partner.stateId)),
    (fpos) => fpos.countryId === null || partner.countryId === fpos.countryId,
    (fpos) =>
      fpos.countryGroupId === null ||
      (partner.countryId !== null &&
        partner.countryGroupIds.includes(fpos.countryGroupId) &&
        (partner.stateId === null || !fpos.countryGroupExcludeStateIds.includes(partner.stateId))),
  ];
}

/**
 * `_get_first_matching_fpos`: sorted by company depth (deepest first, `-len(parent_ids)`), then sequence;
 * the sort is stable, so ties keep the order given. Returns the first position passing every validator.
 */
export function getFirstMatchingFpos(
  fiscalPositions: readonly FiscalPositionMatchInput[],
  partner: FiscalPartnerInput,
): OpaqueId | null {
  const validators = fiscalPositionValidators(partner);
  const sorted = [...fiscalPositions].sort(
    (a, b) => b.companyParentIds.length - a.companyParentIds.length || a.sequence - b.sequence,
  );
  return sorted.find((fpos) => validators.every((valid) => valid(fpos)))?.id ?? null;
}
