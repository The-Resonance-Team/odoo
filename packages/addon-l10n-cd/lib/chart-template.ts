// Chart-template defaults declared by l10n_cd, as pure data.
//
// Source: odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_cd/models/template_cd.py and template_cd_syscebnl.py. The Odoo
// methods write res.company and account.account values through
// account.chart.template; this module keeps only the values and their xmlid
// targets so a caller can apply them without the ORM.
import {
  CD_CHARTS,
  isCdChartCode,
  type CdChartBundle,
  type CdChartCode,
  type CdTranslatedText,
} from './bundle';
import { CdDataError } from './errors';

/** The country xmlid every l10n_cd template references (base.cd). */
export const CD_COUNTRY_XMLID = 'base.cd';
/** ISO alpha-2 code of base.cd, as spelled in the xmlid. */
export const CD_COUNTRY_CODE = 'CD';

/** A template default's target model, referenced by its Odoo xmlid. */
export type CdTemplateRefModel = 'res.country' | 'account.tax' | 'account.account';

/** One value of a chart-template default. */
export type CdTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: CdTranslatedText }
  | { readonly kind: 'ref'; readonly model: CdTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type CdTemplateFieldValues = Readonly<Record<string, CdTemplateDefaultValue>>;

/** The l10n_cd contribution to one chart template. */
export interface CdChartTemplate {
  readonly code: CdChartCode;
  /** `_get_cd_template_data` / `_get_cd_syscebnl_template_data` name. */
  readonly name: CdTranslatedText;
  /** Parent chart template the accounts and company defaults come from. */
  readonly parent: string;
  /** Account codes are padded to 6 digits. */
  readonly codeDigits: string;
  /** Module whose `account.account` CSV the template parses. */
  readonly accountTemplateSource: string;
  /**
   * The `res.company` values l10n_cd writes on top of the parent's defaults
   * (the `.update(...)` of the Odoo method, not the inherited mapping).
   */
  readonly company: CdTemplateFieldValues;
  /** `account.account` overrides keyed by account xmlid. */
  readonly accounts: Readonly<Record<string, CdTemplateFieldValues>>;
}

const ref = (model: CdTemplateRefModel, xmlid: string): CdTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Both templates of the addon.
 *
 * - `cd`: template_cd.py:8-14 (name, parent, code digits), :16-27 (company),
 *   :29-36 (account overrides).
 * - `cd_syscebnl`: template_cd_syscebnl.py:8-14, :16-26, :28-30.
 *
 * The French names are the fr.po translations of the `_()` msgids
 * (i18n/fr.po:63-70); Odoo resolves the generic `fr` locale as a fallback for
 * any French language code (account/models/chart_template.py:58-61).
 */
const CD_CHART_TEMPLATES: Readonly<Record<CdChartCode, CdChartTemplate>> = {
  cd: {
    code: 'cd',
    name: { en_US: 'SYSCOHADA for Companies', fr: 'SYSCOHADA pour Sociétés' },
    parent: 'syscohada',
    codeDigits: '6',
    accountTemplateSource: 'l10n_syscohada',
    company: {
      // template_cd.py:21-24
      accountFiscalCountryId: ref('res.country', CD_COUNTRY_XMLID),
      accountSaleTaxId: ref('account.tax', 'tva_sale_16'),
      accountPurchaseTaxId: ref('account.tax', 'tva_purchase_good_16'),
      accountStockValuationId: ref('account.account', 'pcg_382'),
    },
    accounts: {
      // template_cd.py:32-35
      pcg_382: {
        accountStockExpenseId: ref('account.account', 'pcg_6021'),
        accountStockVariationId: ref('account.account', 'pcg_6032'),
      },
    },
  },
  cd_syscebnl: {
    code: 'cd_syscebnl',
    name: { en_US: 'SYSCEBNL for Associations', fr: 'SYSCEBNL pour Associations' },
    parent: 'syscebnl',
    codeDigits: '6',
    accountTemplateSource: 'l10n_syscohada',
    company: {
      // template_cd_syscebnl.py:21-23
      accountFiscalCountryId: ref('res.country', CD_COUNTRY_XMLID),
      accountSaleTaxId: ref('account.tax', 'syscebnl_tva_sale_16'),
      accountPurchaseTaxId: ref('account.tax', 'syscebnl_tva_purchase_good_16'),
    },
    accounts: {},
  },
};

/**
 * One template's defaults, validated against the chart's tax bundle.
 *
 * Source: template_cd.py:8-36 and template_cd_syscebnl.py:8-30.
 * `account.account` targets belong to the not-ported l10n_syscohada parent,
 * so they are carried as xmlids and cannot be resolved here; `account.tax`
 * targets must be a tax of this chart and the country must be base.cd. A
 * missing target raises a typed `unknown_template_default_target` instead of
 * returning a dangling default.
 */
export function cdChartTemplate(
  code: string,
  charts: Readonly<Record<CdChartCode, CdChartBundle>> = CD_CHARTS,
): CdChartTemplate {
  if (!isCdChartCode(code)) {
    throw new CdDataError('unknown_chart_template', `unknown_chart_template: ${code}`);
  }
  const template = CD_CHART_TEMPLATES[code];
  assertTemplateTargets(template, charts[code]);
  return template;
}

function assertTemplateTargets(template: CdChartTemplate, chart: CdChartBundle): void {
  const taxXmlids = new Set(chart.taxes.map((tax) => tax.xmlid));
  const visit = (where: string, fields: CdTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      const known =
        value.model === 'account.tax'
          ? taxXmlids.has(value.xmlid)
          : value.model === 'res.country'
            ? value.xmlid === CD_COUNTRY_XMLID
            : true; // account.account: owned by the parent module.
      if (!known) {
        throw new CdDataError(
          'unknown_template_default_target',
          `unknown_template_default_target: ${where}.${field} -> ${value.model} ${value.xmlid}`,
        );
      }
    }
  };
  visit('company', template.company);
  for (const [xmlid, fields] of Object.entries(template.accounts)) {
    visit(`account.${xmlid}`, fields);
  }
}
