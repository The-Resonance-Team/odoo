// Pure port of base_setup's res.config.settings company computes and action.
//
// Source: odoo-old/addons/base_setup/models/res_config_settings.py
// (Odoo 20 @ 67611077d3ee). The ORM, the view lookups and the writes stay in
// the caller: these functions decide a text block, a flag and an action.
import type { WindowAction } from './action';

/** The res.company values `_compute_company_informations` reads. */
export interface CompanyInformationValues {
  readonly street?: string | null;
  readonly street2?: string | null;
  readonly zip?: string | null;
  readonly city?: string | null;
  /** `state_id.display_name`. */
  readonly stateName?: string | null;
  /** `country_id.display_name`. */
  readonly countryName?: string | null;
  /** `country_id.vat_label`; the translated `_('VAT')` fallback is applied here. */
  readonly countryVatLabel?: string | null;
  readonly vat?: string | null;
}

/**
 * `_compute_company_informations` (res_config_settings.py:113-128): the
 * company address block shown in Settings, one part per line: street,
 * street2, zip, city, state and country. A zip is followed by " - " when a
 * city follows it and by a newline otherwise; state ends its line, country
 * does not. A VAT, when set, is appended on a new line after the country's
 * vat label (or "VAT") and a colon, keeping Odoo's double space before the
 * number. The "VAT" fallback is Odoo's English source text; translation is
 * the caller's.
 */
export function computeCompanyInformations(company: CompanyInformationValues): string {
  let informations = company.street ? `${company.street}\n` : '';
  informations += company.street2 ? `${company.street2}\n` : '';
  informations += company.zip ?? '';
  informations += company.zip && !company.city ? '\n' : '';
  informations += company.zip && company.city ? ' - ' : '';
  informations += company.city ? `${company.city}\n` : '';
  informations += company.stateName ? `${company.stateName}\n` : '';
  informations += company.countryName ?? '';
  const vatDisplay = `\n${company.countryVatLabel || 'VAT'}: `;
  informations += company.vat ? `${vatDisplay} ${company.vat}` : '';
  return informations;
}

/**
 * `_compute_is_root_company` (res_config_settings.py:130-133): a company is a
 * root company when it has no parent.
 */
export function isRootCompany(parentId: number | null | undefined): boolean {
  return !parentId;
}

/**
 * `open_company` (res_config_settings.py:45-53): the window action opening the
 * current company form in the current target.
 */
export function buildCompanyAction(companyId: number): WindowAction {
  return {
    type: 'ir.actions.act_window',
    name: 'My Company',
    view_mode: 'form',
    res_model: 'res.company',
    res_id: companyId,
    target: 'current',
  };
}
