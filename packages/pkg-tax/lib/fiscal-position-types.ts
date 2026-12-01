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
