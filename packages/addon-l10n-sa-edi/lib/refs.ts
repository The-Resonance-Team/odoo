// Plain references shared by the ZATCA helpers.
// Source: odoo-old/addons/l10n_sa_edi/models/*.py. Odoo reads ORM recordsets;
// the rewrite passes the field values those recordsets expose, so each
// interface names the Odoo field it stands for.

/** The fields of `res.partner` (and `res.company`, via `partner_id`) ZATCA reads. */
export interface PartnerRef {
  readonly countryCode?: string | null;
  readonly vat?: string | null;
  readonly name?: string | null;
  readonly displayName?: string | null;
  readonly street?: string | null;
  readonly street2?: string | null;
  readonly city?: string | null;
  readonly zip?: string | null;
  readonly stateName?: string | null;
  readonly stateCode?: string | null;
  readonly countryName?: string | null;
  readonly phone?: string | null;
  readonly email?: string | null;
  readonly id?: number | null;
  readonly l10nSaEdiAdditionalIdentificationScheme?: string | null;
  readonly l10nSaEdiAdditionalIdentificationNumber?: string | null;
  readonly l10nSaEdiBuildingNumber?: string | null;
  readonly l10nSaEdiPlotIdentification?: string | null;
}

/** The `account.tax` fields ZATCA reads. Compatible with `TaxRef` in the UBL/CII addon. */
export interface SaTaxRef {
  readonly amount?: number;
  readonly amountType?: string;
  readonly hasNegativeFactor?: boolean;
  readonly ublCiiTaxCategoryCode?: string | null;
  readonly ublCiiTaxExemptionReason?: string | null;
  readonly ublCiiTaxExemptionReasonCode?: string | null;
  readonly ublCiiRequiresExemptionReason?: boolean;
}

/** A tax category grouping key as built by the ZATCA grouping function. */
export interface SaTaxGroupingKey {
  readonly taxCategoryCode: string;
  readonly taxExemptionReasonCode: string | null;
  readonly taxExemptionReason: string | null;
  readonly amount: number;
  readonly amountType: string;
}
