import { GW_CHARTS, type GwTaxBundleRow, type GwTemplateId, type GwTranslatedText } from './bundle';
import { GwBundleError } from './errors';

/**
 * Chart-template defaults of l10n_gw as pure data.
 *
 * Odoo registers them with the @template decorator and the generic loader
 * applies them to res.company, account.account and the chart mapping
 * (addons/account/models/chart_template.py:_get_chart_template_data,
 * :855-892). This module exposes only the l10n_gw delta: the parent chart's
 * own defaults are applied by the parent template and are not repeated here.
 *
 * The template names are _()-wrapped msgids. l10n_gw/i18n/pt.po carries no
 * translated string for either name, so only the en_US source is recorded.
 */
export interface GwChartTemplate {
  readonly templateId: GwTemplateId;
  /** `name` of the template data. */
  readonly name: GwTranslatedText;
  /** `parent`: the SYSCOHADA chart this one overlays. */
  readonly parent: string;
  /** `code_digits`: account codes are padded to 6. */
  readonly codeDigits: string;
  /** res.company values set on top of the parent chart's own. */
  readonly company: {
    readonly accountFiscalCountryId: string;
    readonly accountSaleTaxId: string;
    readonly accountPurchaseTaxId: string;
  };
}

/**
 * The two templates of models/template_gw.py:8-14 and
 * models/template_gw_syscebnl.py:8-14. The company tax defaults are from
 * template_gw.py:16-26 (tva_sale_5 / tva_purchase_5) and
 * template_gw_syscebnl.py:16-26 (syscebnl_tva_sale_5 /
 * syscebnl_tva_purchase_5); both set account_fiscal_country_id to base.gw.
 */
const GW_CHART_TEMPLATES: Readonly<Record<GwTemplateId, GwChartTemplate>> = {
  gw: {
    templateId: 'gw',
    name: { en_US: 'SYSCOHADA for Companies' },
    parent: 'syscohada',
    codeDigits: '6',
    company: {
      accountFiscalCountryId: 'base.gw',
      accountSaleTaxId: 'tva_sale_5',
      accountPurchaseTaxId: 'tva_purchase_5',
    },
  },
  gw_syscebnl: {
    templateId: 'gw_syscebnl',
    name: { en_US: 'SYSCEBNL for Associations' },
    parent: 'syscebnl',
    codeDigits: '6',
    company: {
      accountFiscalCountryId: 'base.gw',
      accountSaleTaxId: 'syscebnl_tva_sale_5',
      accountPurchaseTaxId: 'syscebnl_tva_purchase_5',
    },
  },
};

/** The template ids in Odoo registration order (template_gw.py, then template_gw_syscebnl.py). */
export const GW_TEMPLATE_IDS: readonly GwTemplateId[] = ['gw', 'gw_syscebnl'];

/**
 * The template defaults, after checking that both company tax references
 * exist in the chart's tax rows.
 *
 * Odoo resolves 'tva_sale_5' and the other tax xmlids against the loaded chart
 * records (chart_template.py:_load_data, env.ref); a missing xmlid aborts the
 * load. Here a missing tax throws a typed GwBundleError instead, so a partial
 * bundle fails closed. Pass `taxes` to check a candidate bundle; the default is
 * the shipped chart of `templateId`.
 *
 * Sources: models/template_gw.py:8-26, models/template_gw_syscebnl.py:8-26.
 */
export function gwChartTemplate(
  templateId: GwTemplateId,
  taxes: readonly GwTaxBundleRow[] = GW_CHARTS[templateId].taxes,
): GwChartTemplate {
  const template = GW_CHART_TEMPLATES[templateId];
  const known = new Set(taxes.map((tax) => tax.xmlid));
  for (const field of ['accountSaleTaxId', 'accountPurchaseTaxId'] as const) {
    const xmlid = template.company[field];
    if (!known.has(xmlid)) {
      throw new GwBundleError(
        'unknown_tax_reference',
        `chart template ${templateId}: company.${field} references account.tax ${xmlid}, which the bundle does not define`,
      );
    }
  }
  return template;
}
