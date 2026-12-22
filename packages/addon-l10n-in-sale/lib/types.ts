// Inputs of the l10n_in_sale pure functions. Odoo recordsets become plain
// values with opaque ids: the caller reads the records, applies the company
// context and resolves xmlids, and these functions decide on the values.
import type { FiscalCompanyInput, FiscalPositionMatchInput } from '@odoo/pkg-tax/fiscal-position';

/** A `res.country.state` value: database id, country id and country code. */
export interface SaleState {
  readonly id: number;
  readonly countryId: number;
  /** `country_id.code`; null when the state has no country. */
  readonly countryCode: string | null;
}

/** The `res.partner` fields the fiscal-position compute reads. */
export interface SalePartner {
  readonly id: number;
  /** `commercial_partner_id.id`; the empty recordset is null. */
  readonly commercialPartnerId: number | null;
  /** `commercial_partner_id.state_id`. */
  readonly commercialPartnerState: SaleState | null;
  readonly state: SaleState | null;
  /** `country_id.code`; null when the partner has no country. */
  readonly countryCode: string | null;
  /** `property_account_position_id.id` under the order company. */
  readonly accountPositionId: number | null;
  /** `l10n_in_gst_treatment`; read only on the partner to consider. */
  readonly gstTreatment: string | null;
}

/** The `sale.order` values `_compute_fiscal_position_id` reads. */
export interface SaleOrderFiscalInput {
  readonly id: number;
  /** `order.country_code`: the partner's country code, or the company's. */
  readonly countryCode: string | null;
  readonly companyId: number;
  readonly companyState: SaleState | null;
  readonly partner: SalePartner | null;
  readonly partnerInvoice: SalePartner | null;
  readonly partnerShipping: SalePartner | null;
}

/** The values the fiscal-position compute reads from the environment. */
export interface SaleFiscalContext {
  /** `_get_fiscal_position` inputs per company id, for `with_company`. */
  readonly companies: ReadonlyMap<number, FiscalCompanyInput>;
  /** Every active `account.fiscal.position`, in `(sequence, id)` order. */
  readonly fiscalPositions: readonly FiscalPositionMatchInput[];
  /** `res.country.group.country_ids` inverted: country id to group ids. */
  readonly countryGroupIdsByCountry: ReadonlyMap<number, readonly number[]>;
  /** `l10n_in.state_in_oc`, Odoo's SEZ state (GST TIN 96). */
  readonly sezState: SaleState;
  /** Odoo's virtual 'Not India' state: country code '!!'. */
  readonly foreignState: SaleState;
}

/** What the compute assigns to one order. */
export interface SaleFiscalPositionAssignment {
  readonly orderId: number;
  /**
   * The assigned position id, or null. For a non-Indian order the standard
   * compute owns the value, so null here is not a claim about its result.
   */
  readonly fiscalPositionId: number | null;
  /**
   * 'standard' for a non-Indian order (delegated), 'manual' when a partner
   * position won, 'auto' when the state was matched against auto-apply
   * positions.
   */
  readonly source: 'standard' | 'manual' | 'auto';
}
