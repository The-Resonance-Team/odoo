// `_get_fiscal_position` of account/models/partner.py:261-291: the manual position, the delivery address
// and the company-visible auto-apply positions. Pure: the caller reads partners, company and positions.
import { getFirstMatchingFpos, hasVat } from './fiscal-position-match';
import { pySliceStart } from './py-string';
import type {
  FiscalCompanyInput,
  FiscalPartnerInput,
  FiscalPositionMatchInput,
} from './fiscal-position-types';
import type { OpaqueId } from './types';

/**
 * `_get_fiscal_position(partner, delivery)`: the id of the fiscal position, or null.
 *
 * `fiscalPositions` is what `search` sees in `(sequence, id)` order, without the active filter applied
 * by the caller; this function keeps the auto-apply ones whose company is in `company.parentIds`.
 * A manual position of the delivery partner (else the billing partner) is returned first, found or not.
 * Without a country on the billing partner the result is null. The delivery partner is replaced by the
 * billing one when it is missing, or when both VATs are EU numbers with the same prefix and the
 * billing country is the company's. Positions are then matched against the (possibly replaced) delivery.
 */
export function getFiscalPosition(
  fiscalPositions: readonly FiscalPositionMatchInput[],
  partner: FiscalPartnerInput | null,
  company: FiscalCompanyInput,
  delivery: FiscalPartnerInput | null = null,
): OpaqueId | null {
  if (!partner) return null;

  let intraEu = false;
  let vatExclusion = false;
  if (hasVat(company.vat) && hasVat(partner.vat)) {
    const eu = new Set(company.euCountryCodes);
    const companyPrefix = pySliceStart(company.vat!, 2);
    const partnerPrefix = pySliceStart(partner.vat!, 2);
    intraEu = eu.has(companyPrefix) && eu.has(partnerPrefix);
    vatExclusion = companyPrefix === partnerPrefix;
  }

  const matched =
    !delivery || (intraEu && vatExclusion && partner.countryId === company.countryId)
      ? partner
      : delivery;

  const manual = matched.manualFiscalPositionId ?? partner.manualFiscalPositionId;
  if (manual !== null) return manual;
  if (partner.countryId === null) return null;

  const visible = fiscalPositions.filter(
    (fpos) => fpos.autoApply && company.parentIds.includes(fpos.companyId),
  );
  return getFirstMatchingFpos(visible, matched);
}
