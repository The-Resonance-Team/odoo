// Pure port of the DIN 5008 position-column setting.
//
// Source: odoo-old/addons/l10n_din5008/models/res_company.py:4-8,
// models/res_config_settings.py:4-10 and views/res_config_settings_views.xml:
// 5-14 (Odoo 20). The stored column is the pkg-db sidecar
// CompanyL10nDin5008.hasPositionColumn; the fields and their related write stay
// in the ORM, so this port carries only the value decisions.

/** Country codes whose settings page offers the position column. */
export const POSITION_COLUMN_COUNTRY_CODES = ['DE', 'AT', 'CH'] as const;

/**
 * The value read by the report templates
 * (`o.company_id.has_position_column`, din5008_report.xml:304, 310, 316, 320,
 * 325). Odoo's Boolean default is False, so an unset value is false.
 */
export function showsPositionColumn(hasPositionColumn: boolean | null | undefined): boolean {
  return Boolean(hasPositionColumn);
}

/**
 * `invisible="country_code not in ('DE', 'AT', 'CH')"`
 * (res_config_settings_views.xml:10-11): the setting is visible only for
 * German, Austrian and Swiss companies.
 */
export function positionColumnSettingVisible(countryCode: string | null | undefined): boolean {
  return (
    countryCode != null &&
    (POSITION_COLUMN_COUNTRY_CODES as readonly string[]).includes(countryCode)
  );
}
