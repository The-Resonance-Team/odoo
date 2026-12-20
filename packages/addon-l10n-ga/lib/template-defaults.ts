// Chart-template defaults declared by l10n_ga.
//
// Source: odoo-old (Odoo 20) addons/l10n_ga/models/template_ga.py:8-26 and
// template_ga_syscebnl.py:8-26. The Python methods feed Odoo's
// account.chart.template loader; only the declarative values are ported here
// (the ORM write, the parent-chart merge and the account CSV loading are not).
import type { GaChartName } from './types';

export interface GaChartTemplateData {
  /**
   * English source of the Odoo `_()` name. The translation catalogue is not
   * ported, so the source string is returned as-is.
   */
  readonly name: string;
  /** Parent chart template whose data this chart extends. */
  readonly parent: string;
  /**
   * Odoo stores the string '6' in the template dict and every consumer
   * coerces it with int() (chart_template.py:549, :900, :956); the semantic
   * value is the number.
   */
  readonly codeDigits: number;
}

export interface GaCompanyTemplateValues {
  /** `account_fiscal_country_id` xmlid base.ga, resolved to its country code. */
  readonly accountFiscalCountryCode: string;
  /** `account_sale_tax_id` xmlid. */
  readonly accountSaleTaxXmlid: string;
  /** `account_purchase_tax_id` xmlid. */
  readonly accountPurchaseTaxXmlid: string;
}

export interface GaChartTemplateDefaults {
  readonly template: GaChartTemplateData;
  readonly company: GaCompanyTemplateValues;
}

/**
 * Both l10n_ga templates, with the values of _get_ga_template_data and
 * _get_ga_res_company (template_ga.py:8-26) and their ga_syscebnl twins
 * (template_ga_syscebnl.py:8-26).
 */
export const GA_CHART_TEMPLATES: Readonly<Record<GaChartName, GaChartTemplateDefaults>> = {
  ga: {
    template: { name: 'SYSCOHADA for Companies', parent: 'syscohada', codeDigits: 6 },
    company: {
      accountFiscalCountryCode: 'GA',
      accountSaleTaxXmlid: 'tva_sale_19',
      accountPurchaseTaxXmlid: 'tva_purchase_19',
    },
  },
  ga_syscebnl: {
    template: { name: 'SYSCEBNL for Associations', parent: 'syscebnl', codeDigits: 6 },
    company: {
      accountFiscalCountryCode: 'GA',
      accountSaleTaxXmlid: 'syscebnl_tva_sale_19',
      accountPurchaseTaxXmlid: 'syscebnl_tva_purchase_19',
    },
  },
};

export function gaChartTemplateDefaults(name: GaChartName): GaChartTemplateDefaults {
  return GA_CHART_TEMPLATES[name];
}
