import type { BfChartBundle, BfChartCode, BfTranslatedText } from './bundle';
import { BF_CHARTS } from './bundle';
import { BfDataError } from './errors';

/**
 * Chart-template defaults of l10n_bf template_bf.py and template_bf_syscebnl.py
 * as pure data.
 *
 * The addon defines no loader of its own: these are the values Odoo's
 * account.chart.template applies to res.company when it loads the `bf` or
 * `bf_syscebnl` template. Keys are the Odoo field names; references are the
 * template xmlids, not database ids.
 *
 * `_get_bf_template_data` (template_bf.py:8-14) and
 * `_get_bf_syscebnl_template_data` (template_bf_syscebnl.py:8-14) are
 * represented by `name`, `parent` and `codeDigits`.
 * `_get_bf_res_company` (template_bf.py:16-26) and
 * `_get_bf_syscebnl_res_company` (template_bf_syscebnl.py:16-26) are the
 * `company` mapping. `_get_bf_account_account` (template_bf.py:28-30) and
 * `_get_bf_syscebnl_account_account` (template_bf_syscebnl.py:28-30) parse the
 * account.account CSV of the parent l10n_syscohada chart, which this addon
 * does not own, so no account defaults are represented.
 */

/** The model of a template reference, named by its Odoo xmlid. */
export type BfTemplateRefModel = 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type BfTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: BfTranslatedText }
  | { readonly kind: 'ref'; readonly model: BfTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type BfTemplateFieldValues = Readonly<Record<string, BfTemplateDefaultValue>>;

/** One chart template's declarative defaults. */
export interface BfChartTemplate {
  readonly code: BfChartCode;
  /** `name` of the template data (the fr.po translation is the fr_FR value). */
  readonly name: BfTranslatedText;
  /** `parent`: the chart template this one extends (l10n_syscohada). */
  readonly parent: string;
  /** `code_digits`: account codes are padded to 6 digits. */
  readonly codeDigits: string;
  /** `_get_bf_res_company` / `_get_bf_syscebnl_res_company` values. */
  readonly company: BfTemplateFieldValues;
}

const ref = (model: BfTemplateRefModel, xmlid: string): BfTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

const DECLARED: readonly [BfChartTemplate, BfChartTemplate] = [
  {
    code: 'bf',
    // template_bf.py:12; fr.po: "SYSCOHADA pour Sociétés"
    name: { en_US: 'SYSCOHADA for Companies', fr_FR: 'SYSCOHADA pour Sociétés' },
    parent: 'syscohada',
    codeDigits: '6',
    company: {
      // template_bf.py:22-24
      accountFiscalCountryId: ref('res.country', 'base.bf'),
      accountSaleTaxId: ref('account.tax', 'tva_sale_18'),
      accountPurchaseTaxId: ref('account.tax', 'tva_purchase_18'),
    },
  },
  {
    code: 'bf_syscebnl',
    // template_bf_syscebnl.py:12; fr.po: "SYSCEBNL pour Associations"
    name: { en_US: 'SYSCEBNL for Associations', fr_FR: 'SYSCEBNL pour Associations' },
    parent: 'syscebnl',
    codeDigits: '6',
    company: {
      // template_bf_syscebnl.py:22-24
      accountFiscalCountryId: ref('res.country', 'base.bf'),
      accountSaleTaxId: ref('account.tax', 'syscebnl_tva_sale_18'),
      accountPurchaseTaxId: ref('account.tax', 'syscebnl_tva_purchase_18'),
    },
  },
];

/**
 * Both template default sets keyed by chart code. The bundle arguments exist
 * for the fail-closed check: with the shipped BF bundle every target
 * resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function bfChartTemplateDefaults(
  charts: readonly BfChartBundle[] = BF_CHARTS,
): Readonly<Record<BfChartCode, BfChartTemplate>> {
  const validate = (template: BfChartTemplate): BfChartTemplate => {
    const chart = charts.find((candidate) => candidate.code === template.code);
    if (!chart) {
      throw new BfDataError('unknown_chart', `unknown_chart: ${template.code}`);
    }
    assertBfTemplateTargets(template, chart);
    return template;
  };
  return { bf: validate(DECLARED[0]), bf_syscebnl: validate(DECLARED[1]) };
}

function assertBfTemplateTargets(template: BfChartTemplate, chart: BfChartBundle): void {
  // base.bf has no BF bundle row of its own; the tax groups declare the BF
  // country (applied from the chart template), so their codes are the evidence.
  const known: Readonly<Record<BfTemplateRefModel, ReadonlySet<string>>> = {
    'account.tax': new Set(chart.taxes.map((row) => row.xmlid)),
    'res.country': new Set(chart.taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  for (const [field, value] of Object.entries(template.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new BfDataError(
        'unknown_template_default_target',
        `unknown_template_default_target: ${chart.code}.company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
