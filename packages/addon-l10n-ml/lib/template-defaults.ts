import { ML_CHART_BUNDLE, ML_SYSCEBNL_CHART_BUNDLE, type MlChartBundle } from './bundle';
import { MlBundleError } from './errors';
import type { MlTranslatedText } from './types';

/** The two Mali chart templates of the addon. */
export type MlTemplateCode = 'ml' | 'ml_syscebnl';

/** A template default's target model, referenced by its Odoo xmlid. */
export type MlTemplateRefModel = 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type MlTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string }
  | { readonly kind: 'text'; readonly value: MlTranslatedText }
  | { readonly kind: 'ref'; readonly model: MlTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping, keyed by the Odoo field name. */
export type MlTemplateFieldValues = Readonly<Record<string, MlTemplateDefaultValue>>;

/** The `@template(...)` data of one template: name, parent and code digits. */
export interface MlChartTemplateData {
  readonly name: MlTranslatedText;
  readonly parent: 'syscohada' | 'syscebnl';
  readonly codeDigits: string;
}

/** Everything the two `@template` methods of one template return. */
export interface MlChartTemplateDefaults extends MlChartTemplateData {
  readonly template: MlTemplateCode;
  /**
   * The values `_get_ml_res_company` / `_get_ml_syscebnl_res_company` write
   * on top of the parent template's company values, keyed by Odoo field name.
   */
  readonly company: MlTemplateFieldValues;
}

/**
 * `_get_ml_template_data` (template_ml.py:8-14) and
 * `_get_ml_syscebnl_template_data` (template_ml_syscebnl.py:8-14).
 *
 * The two templates are independent charts: `ml` extends the SYSCOHADA
 * company chart and `ml_syscebnl` the SYSCEBNL association chart; both
 * declare six-digit account codes. The French names are the addon's fr
 * translations (i18n/fr.po).
 */
export const ML_CHART_TEMPLATE_DATA: Readonly<Record<MlTemplateCode, MlChartTemplateData>> = {
  ml: {
    name: { en_US: 'SYSCOHADA for Companies', fr_FR: 'SYSCOHADA pour Sociétés' },
    parent: 'syscohada',
    codeDigits: '6',
  },
  ml_syscebnl: {
    name: { en_US: 'SYSCEBNL for Associations', fr_FR: 'SYSCEBNL pour Associations' },
    parent: 'syscebnl',
    codeDigits: '6',
  },
};

const TEMPLATE_BUNDLE: Readonly<Record<MlTemplateCode, MlChartBundle>> = {
  ml: ML_CHART_BUNDLE,
  ml_syscebnl: ML_SYSCEBNL_CHART_BUNDLE,
};

const DEFAULT_TAXES: Readonly<
  Record<MlTemplateCode, { readonly sale: string; readonly purchase: string }>
> = {
  ml: { sale: 'tva_sale_18', purchase: 'tva_purchase_18' },
  ml_syscebnl: { sale: 'syscebnl_tva_sale_18', purchase: 'syscebnl_tva_purchase_18' },
};

const ref = (model: MlTemplateRefModel, xmlid: string): MlTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

/**
 * The template data plus the company defaults of `_get_ml_res_company`
 * (template_ml.py:16-26) or `_get_ml_syscebnl_res_company`
 * (template_ml_syscebnl.py:16-26).
 *
 * Odoo merges these three values into the parent template's company dict
 * (see `mlResCompanyDefaults`); the fiscal country is Mali and the default
 * sale/purchase taxes are the 18% taxes of the matching chart. The parent
 * chart's own defaults belong to l10n_syscohada and are not reproduced here.
 */
export function mlChartTemplateDefaults(
  template: MlTemplateCode = 'ml',
  bundle: MlChartBundle = TEMPLATE_BUNDLE[template],
): MlChartTemplateDefaults {
  const taxes = DEFAULT_TAXES[template];
  const defaults: MlChartTemplateDefaults = {
    template,
    ...ML_CHART_TEMPLATE_DATA[template],
    company: {
      account_fiscal_country_id: ref('res.country', 'base.ml'),
      account_sale_tax_id: ref('account.tax', taxes.sale),
      account_purchase_tax_id: ref('account.tax', taxes.purchase),
    },
  };
  assertTemplateTargets(defaults, bundle);
  return defaults;
}

/**
 * The `company_values[self.env.company.id].update({...})` step of
 * `_get_ml_res_company` / `_get_ml_syscebnl_res_company`: the parent
 * template's company values are kept and the three Mali values overwrite
 * them. The Odoo dict is keyed by company id; with no database the loaded
 * company is implicit, so only the values are modelled.
 */
export function mlResCompanyDefaults(
  template: MlTemplateCode,
  parentCompanyValues: MlTemplateFieldValues = {},
): MlTemplateFieldValues {
  const merged: Record<string, MlTemplateDefaultValue> = { ...parentCompanyValues };
  for (const [field, value] of Object.entries(mlChartTemplateDefaults(template).company)) {
    merged[field] = value;
  }
  return merged;
}

function assertTemplateTargets(defaults: MlChartTemplateDefaults, bundle: MlChartBundle): void {
  const taxXmlids = new Set(bundle.taxes.map((tax) => tax.xmlid));
  // base.ml has no bundle row of its own; the National fiscal position
  // declares country_id base.ml, so that reference is the evidence.
  const countryXmlids = new Set(
    bundle.fiscalPositions.flatMap((position) =>
      position.countryRef === null ? [] : [position.countryRef],
    ),
  );
  const known: Readonly<Record<MlTemplateRefModel, ReadonlySet<string>>> = {
    'account.tax': taxXmlids,
    'res.country': countryXmlids,
  };
  for (const [field, value] of Object.entries(defaults.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new MlBundleError(
        'unknown_template_default_target',
        `unknown_template_default_target: company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
