import { PA_COUNTRY_CODE } from './country';

// Pure company behavior of Odoo 20 l10n_pa.
// Source: odoo-old/addons/l10n_pa/models/res_company.py:12-15.

/** The values `_localization_use_documents` reads on one company. */
export interface PaLocalizationDocumentsState {
  /** `company.chart_template`. */
  readonly chartTemplate: string | null;
  /** `company.account_fiscal_country_id.code`. */
  readonly fiscalCountryCode: string | null;
  /** The result of the base implementation (`super()`). */
  readonly superValue: boolean;
}

/**
 * `_localization_use_documents` (res_company.py:12-15): documents are used
 * when the company runs the Panama chart, when its fiscal country is Panama,
 * or when the base implementation already says so. Odoo's `ensure_one`
 * multi-record guard is ORM behavior and is not modelled; this function
 * decides one company.
 */
export function paLocalizationUseDocuments(state: PaLocalizationDocumentsState): boolean {
  return (
    state.chartTemplate === 'pa' || state.fiscalCountryCode === PA_COUNTRY_CODE || state.superValue
  );
}
