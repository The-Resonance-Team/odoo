// Chart-template defaults declared by l10n_cg, as pure data.
//
// Source: odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_cg/models/template_cg.py and template_cg_syscebnl.py. The Odoo
// methods write res.company and account.account values through
// account.chart.template; this module keeps only the values and their xmlid
// targets so a caller can apply them without the ORM.
import {
  CG_CHARTS,
  isCgChartCode,
  type CgChartBundle,
  type CgChartCode,
  type CgTranslatedText,
} from './bundle';
import { CgDataError } from './errors';

/** The country xmlid every l10n_cg template references (base.cg). */
export const CG_COUNTRY_XMLID = 'base.cg';
/** ISO alpha-2 code of base.cg, as spelled in the xmlid. */
export const CG_COUNTRY_CODE = 'CG';

/** A template default's target model, referenced by its Odoo xmlid. */
export type CgTemplateRefModel = 'res.country' | 'account.tax' | 'account.account';

/** One value of a chart-template default. */
export type CgTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: CgTranslatedText }
  | { readonly kind: 'ref'; readonly model: CgTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type CgTemplateFieldValues = Readonly<Record<string, CgTemplateDefaultValue>>;

/** The l10n_cg contribution to one chart template. */
export interface CgChartTemplate {
  readonly code: CgChartCode;
  /** `_get_cg_template_data` / `_get_cg_syscebnl_template_data` name. */
  readonly name: CgTranslatedText;
  /** Parent chart template the accounts and company defaults come from. */
  readonly parent: string;
  /** Account codes are padded to 6 digits. */
  readonly codeDigits: string;
  /** Module whose `account.account` CSV the template parses. */
  readonly accountTemplateSource: string;
  /**
   * The `res.company` values l10n_cg writes on top of the parent's defaults
   * (the `.update(...)` of the Odoo method, not the inherited mapping).
   */
  readonly company: CgTemplateFieldValues;
  /** `account.account` overrides keyed by account xmlid (none in l10n_cg). */
  readonly accounts: Readonly<Record<string, CgTemplateFieldValues>>;
}

const ref = (model: CgTemplateRefModel, xmlid: string): CgTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * Both templates of the addon.
 *
 * - `cg`: template_cg.py:8-14 (name, parent, code digits), :16-26 (company),
 *   :28-30 (account CSV delegation).
 * - `cg_syscebnl`: template_cg_syscebnl.py:8-14, :16-26, :28-30.
 *
 * The French names are the fr.po translations of the `_()` msgids
 * (i18n/fr.po:63-70 in the reference tree); Odoo resolves the generic `fr`
 * locale as a fallback for any French language code
 * (account/models/chart_template.py:57-61).
 */
const CG_CHART_TEMPLATES: Readonly<Record<CgChartCode, CgChartTemplate>> = {
  cg: {
    code: 'cg',
    name: { en_US: 'SYSCOHADA for Companies', fr: 'SYSCOHADA pour Sociétés' },
    parent: 'syscohada',
    codeDigits: '6',
    accountTemplateSource: 'l10n_syscohada',
    company: {
      // template_cg.py:21-23
      accountFiscalCountryId: ref('res.country', CG_COUNTRY_XMLID),
      accountSaleTaxId: ref('account.tax', 'tva_sale_18_9'),
      accountPurchaseTaxId: ref('account.tax', 'tva_purchase_18_9'),
    },
    accounts: {},
  },
  cg_syscebnl: {
    code: 'cg_syscebnl',
    name: { en_US: 'SYSCEBNL for Associations', fr: 'SYSCEBNL pour Associations' },
    parent: 'syscebnl',
    codeDigits: '6',
    accountTemplateSource: 'l10n_syscohada',
    company: {
      // template_cg_syscebnl.py:21-23
      accountFiscalCountryId: ref('res.country', CG_COUNTRY_XMLID),
      accountSaleTaxId: ref('account.tax', 'syscebnl_tva_sale_18_9'),
      accountPurchaseTaxId: ref('account.tax', 'syscebnl_tva_purchase_18_9'),
    },
    accounts: {},
  },
};

/**
 * One template's defaults, validated against the chart's tax bundle.
 *
 * Source: template_cg.py:8-30 and template_cg_syscebnl.py:8-30.
 * `account.account` targets belong to the not-ported l10n_syscohada parent, so
 * they are carried as xmlids and cannot be resolved here; `account.tax`
 * targets must be a tax of this chart and the country must be base.cg. A
 * missing target raises a typed `unknown_template_default_target` instead of
 * returning a dangling default.
 */
export function cgChartTemplate(
  code: string,
  charts: Readonly<Record<CgChartCode, CgChartBundle>> = CG_CHARTS,
): CgChartTemplate {
  if (!isCgChartCode(code)) {
    throw new CgDataError('unknown_chart_template', `unknown_chart_template: ${code}`);
  }
  const template = CG_CHART_TEMPLATES[code];
  assertTemplateTargets(template, charts[code]);
  return template;
}

function assertTemplateTargets(template: CgChartTemplate, chart: CgChartBundle): void {
  const taxXmlids = new Set(chart.taxes.map((tax) => tax.xmlid));
  const visit = (where: string, fields: CgTemplateFieldValues): void => {
    for (const [field, value] of Object.entries(fields)) {
      if (value.kind !== 'ref') continue;
      const known =
        value.model === 'account.tax'
          ? taxXmlids.has(value.xmlid)
          : value.model === 'res.country'
            ? value.xmlid === CG_COUNTRY_XMLID
            : true; // account.account: owned by the parent module.
      if (!known) {
        throw new CgDataError(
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
