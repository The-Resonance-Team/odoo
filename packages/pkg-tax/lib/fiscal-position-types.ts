// Inputs of the fiscal position functions (account/models/partner.py, `account.fiscal.position`).
// Pure data with opaque ids: the caller reads the records and does all database work.
import type { OpaqueId } from './types';

export interface FiscalPositionInput {
  readonly id: OpaqueId;
  /**
   * `tax_map`: source tax id to the destination tax ids, in Odoo's order. Odoo stores it as JSON, whose
   * keys are `str(id)`; the port keys by the id itself, compared with strict equality.
   */
  readonly taxMap: ReadonlyMap<OpaqueId, readonly OpaqueId[]>;
  /** `account_map`: source account id to destination account id (same keying as `taxMap`). */
  readonly accountMap: ReadonlyMap<OpaqueId, OpaqueId>;
}

/** A tax handed to `map_tax`, with the ids of the fiscal positions it is restricted to. */
export interface MappedTaxInput {
  readonly id: OpaqueId;
  readonly fiscalPositionIds: readonly OpaqueId[];
}

/** A destination tax of a position (`position.tax_ids`) with its `original_tax_ids`, both in read order. */
export interface DestTaxInput {
  readonly id: OpaqueId;
  readonly originalTaxIds: readonly OpaqueId[];
}

/** A line of `position.account_ids`, in id order. */
export interface AccountLineInput {
  readonly srcId: OpaqueId;
  readonly destId: OpaqueId;
}

/**
 * A fiscal position as the matching reads it (`account.fiscal.position`). Empty values are `null`, `''` or
 * `[]`; Odoo treats `False` and `''` alike. The caller passes active positions only.
 */
export interface FiscalPositionMatchInput {
  readonly id: OpaqueId;
  readonly sequence: number;
  /** `company_id` (required in Odoo). */
  readonly companyId: OpaqueId;
  /** `company_id.parent_ids`: the company and its ancestors; only the count (depth) is read here. */
  readonly companyParentIds: readonly OpaqueId[];
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly zipFrom: string | null;
  readonly zipTo: string | null;
  readonly stateIds: readonly OpaqueId[];
  readonly countryId: OpaqueId | null;
  readonly countryGroupId: OpaqueId | null;
  /** `country_group_id.exclude_state_ids`. */
  readonly countryGroupExcludeStateIds: readonly OpaqueId[];
}

/** A partner as the matching reads it. The caller reads the records and the company-dependent property. */
export interface FiscalPartnerInput {
  readonly countryId: OpaqueId | null;
  readonly stateId: OpaqueId | null;
  readonly zip: string | null;
  readonly vat: string | null;
  /** Ids of the country groups that contain `countryId`; pkg-tax does not derive membership. */
  readonly countryGroupIds: readonly OpaqueId[];
  /** `with_company(company).property_account_position_id`; returned first whatever it is. */
  readonly manualFiscalPositionId: OpaqueId | null;
}

/** The company of `env.company` as `_get_fiscal_position` reads it. */
export interface FiscalCompanyInput {
  readonly countryId: OpaqueId | null;
  readonly vat: string | null;
  /** `parent_ids` of the company, itself included: the companies whose positions are visible. */
  readonly parentIds: readonly OpaqueId[];
  /** `res.country.code` of the countries of `base.europe`. */
  readonly euCountryCodes: readonly string[];
}
