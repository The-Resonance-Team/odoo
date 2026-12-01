// Builders for the ported fiscal position matching tests: plain inputs with defaults for the empty fields.
import type {
  FiscalCompanyInput,
  FiscalPartnerInput,
  FiscalPositionMatchInput,
} from '@odoo/pkg-tax/fiscal-position';

export const EU = ['AT', 'BE', 'DE', 'FR', 'GR', 'IT', 'NL'];
export const BE_VAT = 'BE0477472701';

export function partner(fields: Partial<FiscalPartnerInput> = {}): FiscalPartnerInput {
  return {
    countryId: null,
    stateId: null,
    zip: null,
    vat: null,
    countryGroupIds: [],
    manualFiscalPositionId: null,
    ...fields,
  };
}

/** A partner whose country groups are derived from `groups` the way the caller would. */
export function partnerIn(
  groups: Record<string, readonly string[]>,
  fields: Partial<FiscalPartnerInput> = {},
): FiscalPartnerInput {
  const countryGroupIds = Object.entries(groups)
    .filter(
      ([, countries]) => fields.countryId != null && countries.includes(fields.countryId as string),
    )
    .map(([id]) => id);
  return partner({ countryGroupIds, ...fields });
}

export function fpos(
  id: string,
  sequence: number,
  fields: Partial<FiscalPositionMatchInput> = {},
): FiscalPositionMatchInput {
  return {
    id,
    sequence,
    companyId: 'main',
    companyParentIds: ['main'],
    autoApply: true,
    vatRequired: false,
    zipFrom: null,
    zipTo: null,
    stateIds: [],
    countryId: null,
    countryGroupId: null,
    countryGroupExcludeStateIds: [],
    ...fields,
  };
}

export function company(fields: Partial<FiscalCompanyInput> = {}): FiscalCompanyInput {
  return { countryId: null, vat: null, parentIds: ['main'], euCountryCodes: EU, ...fields };
}
