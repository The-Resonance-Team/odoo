// Plain values transcribed from the Odoo 20 test setup
// (l10n_in_sale/tests/test_l10n_in_sale_fiscal_position.py and
// l10n_in/tests/common.py) and from the l10n_in chart template
// (l10n_in/models/template_in.py:61-117, data/res_country_group.xml).
import type { FiscalCompanyInput, FiscalPositionMatchInput } from '@odoo/pkg-tax/fiscal-position';

import type { SaleFiscalContext, SaleOrderFiscalInput, SalePartner, SaleState } from '../index';

/** Opaque country id; only equality matters. */
export const IN_COUNTRY = 105;

/** Gujarat: the company state in the Odoo tests. */
export const GJ: SaleState = { id: 24, countryId: IN_COUNTRY, countryCode: 'IN' };
/** Maharashtra. */
export const MH: SaleState = { id: 27, countryId: IN_COUNTRY, countryCode: 'IN' };
/** Himachal Pradesh. */
export const HP: SaleState = { id: 2, countryId: IN_COUNTRY, countryCode: 'IN' };
/** l10n_in.state_in_oc: 'Foreign Country', country India, GST TIN 96. */
export const OC: SaleState = { id: 96, countryId: IN_COUNTRY, countryCode: 'IN' };
/** Odoo's virtual 'Not India' state, whose country has code '!!'. */
export const FOREIGN: SaleState = { id: -1, countryId: -1, countryCode: '!!' };

/** l10n_in.inter_state_group: country India, excluding state_in_oc. */
export const INTER_STATE_GROUP = 10;
export const COUNTRY_GROUPS = new Map<number, readonly number[]>([
  [IN_COUNTRY, [INTER_STATE_GROUP]],
]);

export function companyInput(
  id: number,
  overrides: Partial<FiscalCompanyInput> = {},
): FiscalCompanyInput {
  return {
    countryId: IN_COUNTRY,
    vat: null,
    parentIds: [id],
    euCountryCodes: [],
    ...overrides,
  };
}

export function fiscalPosition(
  id: number,
  overrides: Partial<FiscalPositionMatchInput> = {},
): FiscalPositionMatchInput {
  return {
    id,
    sequence: id,
    companyId: 1,
    companyParentIds: [1],
    autoApply: true,
    vatRequired: false,
    zipFrom: null,
    zipTo: null,
    stateIds: [],
    countryId: null,
    countryGroupId: null,
    countryGroupExcludeStateIds: [],
    ...overrides,
  };
}

/**
 * The four auto-apply positions of template_in.py:61-117 for one company:
 * intra state (state + India), inter state (India group without state_in_oc),
 * SEZ (state_in_oc + India) and export (no constraint). Ids are company*10+1..4.
 */
export function inFiscalPositions(
  companyId = 1,
  companyState: SaleState = GJ,
): FiscalPositionMatchInput[] {
  const base = { companyId, companyParentIds: [companyId] };
  return [
    fiscalPosition(companyId * 10 + 1, {
      ...base,
      sequence: 1,
      stateIds: [companyState.id],
      countryId: IN_COUNTRY,
    }),
    fiscalPosition(companyId * 10 + 2, {
      ...base,
      sequence: 2,
      countryGroupId: INTER_STATE_GROUP,
      countryGroupExcludeStateIds: [OC.id],
    }),
    fiscalPosition(companyId * 10 + 3, {
      ...base,
      sequence: 3,
      stateIds: [OC.id],
      countryId: IN_COUNTRY,
    }),
    fiscalPosition(companyId * 10 + 4, { ...base, sequence: 4 }),
  ];
}

export function salePartner(id: number, overrides: Partial<SalePartner> = {}): SalePartner {
  return {
    id,
    commercialPartnerId: id,
    commercialPartnerState: null,
    state: null,
    countryCode: 'IN',
    accountPositionId: null,
    gstTreatment: 'regular',
    ...overrides,
  };
}

export function saleOrder(
  id: number,
  overrides: Partial<SaleOrderFiscalInput> = {},
): SaleOrderFiscalInput {
  const partner = overrides.partner === undefined ? salePartner(1) : overrides.partner;
  return {
    id,
    countryCode: 'IN',
    companyId: 1,
    companyState: GJ,
    partner,
    partnerInvoice: partner,
    partnerShipping: partner,
    ...overrides,
  };
}

export function saleContext(overrides: Partial<SaleFiscalContext> = {}): SaleFiscalContext {
  return {
    companies: new Map([[1, companyInput(1)]]),
    fiscalPositions: inFiscalPositions(),
    countryGroupIdsByCountry: COUNTRY_GROUPS,
    sezState: OC,
    foreignState: FOREIGN,
    ...overrides,
  };
}
