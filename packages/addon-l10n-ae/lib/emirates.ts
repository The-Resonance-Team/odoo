/**
 * Emirate selection of l10n_ae template_ae.py.
 *
 * The chart template picks the emirate from `self.env.company.state_id.code`
 * and falls back to Dubai when the state is unset or unknown. The codes are
 * the Odoo base res.country.state codes for country AE
 * (odoo/addons/base/data/res.country.state.csv), so they are also the state
 * xmlid suffixes (base.state_ae_az, ...).
 */

/** One emirate's state code and the records the AE chart selects for it. */
export interface AeEmirate {
  /** res.country.state.code, e.g. 'AZ'. */
  readonly stateCode: string;
  /** res.country.state xmlid in Odoo base, e.g. 'base.state_ae_az'. */
  readonly stateXmlid: string;
  /** Default sale tax of the company (_get_ae_res_company). */
  readonly saleTaxXmlid: string;
  /** Fiscal position whose sequence is reset to 1 (_get_ae_account_fiscal_position). */
  readonly fiscalPositionXmlid: string;
}

/**
 * The seven emirates in the order of the template dictionaries
 * (template_ae.py:17-24 and :73-80).
 */
export const AE_EMIRATES: readonly AeEmirate[] = [
  {
    stateCode: 'AZ',
    stateXmlid: 'base.state_ae_az',
    saleTaxXmlid: 'uae_sale_tax_5_abu_dhabi',
    fiscalPositionXmlid: 'account_fiscal_position_abu_dhabi',
  },
  {
    stateCode: 'AJ',
    stateXmlid: 'base.state_ae_aj',
    saleTaxXmlid: 'uae_sale_tax_5_ajman',
    fiscalPositionXmlid: 'account_fiscal_position_ajman',
  },
  {
    stateCode: 'DU',
    stateXmlid: 'base.state_ae_du',
    saleTaxXmlid: 'uae_sale_tax_5_dubai',
    fiscalPositionXmlid: 'account_fiscal_position_dubai',
  },
  {
    stateCode: 'FU',
    stateXmlid: 'base.state_ae_fu',
    saleTaxXmlid: 'uae_sale_tax_5_fujairah',
    fiscalPositionXmlid: 'account_fiscal_position_fujairah',
  },
  {
    stateCode: 'RK',
    stateXmlid: 'base.state_ae_rk',
    saleTaxXmlid: 'uae_sale_tax_5_ras_al_khaima',
    fiscalPositionXmlid: 'account_fiscal_position_ras_al_khaima',
  },
  {
    stateCode: 'SH',
    stateXmlid: 'base.state_ae_sh',
    saleTaxXmlid: 'uae_sale_tax_5_sharjah',
    fiscalPositionXmlid: 'account_fiscal_position_sharjah',
  },
  {
    stateCode: 'UQ',
    stateXmlid: 'base.state_ae_uq',
    saleTaxXmlid: 'uae_sale_tax_5_umm_al_quwain',
    fiscalPositionXmlid: 'account_fiscal_position_umm_al_quwain',
  },
];

/** Dubai: the dict fallback in template_ae.py:25 and :81. */
export const AE_DEFAULT_EMIRATE: AeEmirate = AE_EMIRATES.find(
  (emirate) => emirate.stateCode === 'DU',
) as AeEmirate;

/**
 * `{...}.get(company.state_id.code, dubai)` (template_ae.py:17-25 and
 * :73-81): an unset (null) or unknown state code selects Dubai.
 */
export function aeEmirate(stateCode: string | null | undefined): AeEmirate {
  return AE_EMIRATES.find((emirate) => emirate.stateCode === stateCode) ?? AE_DEFAULT_EMIRATE;
}
