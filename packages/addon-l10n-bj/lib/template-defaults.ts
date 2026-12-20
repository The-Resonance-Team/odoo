import type { BjChartBundle, BjChartCode, BjTranslatedText } from './bundle';
import { BJ_CHARTS } from './bundle';
import { BjDataError } from './errors';

/**
 * Chart-template defaults of l10n_bj template_bj.py and template_bj_syscebnl.py
 * as pure data.
 *
 * The addon defines no loader of its own: these are the values Odoo's
 * account.chart.template applies to res.company when it loads the `bj` or
 * `bj_syscebnl` template. Keys are the Odoo field names; references are the
 * template xmlids, not database ids.
 *
 * `_get_bj_template_data` (template_bj.py:8-14) and
 * `_get_bj_syscebnl_template_data` (template_bj_syscebnl.py:8-14) are
 * represented by `name`, `parent` and `codeDigits`.
 * `_get_bj_res_company` (template_bj.py:16-26) and
 * `_get_bj_syscebnl_res_company` (template_bj_syscebnl.py:16-26) are the
 * `company` mapping. `_get_bj_account_account` (template_bj.py:28-30) and
 * `_get_bj_syscebnl_account_account` (template_bj_syscebnl.py:28-30) parse the
 * account.account CSV of the parent l10n_syscohada chart, which this addon
 * does not own, so no account defaults are represented.
 */

/** The model of a template reference, named by its Odoo xmlid. */
export type BjTemplateRefModel = 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type BjTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: BjTranslatedText }
  | { readonly kind: 'ref'; readonly model: BjTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type BjTemplateFieldValues = Readonly<Record<string, BjTemplateDefaultValue>>;

/** One chart template's declarative defaults. */
export interface BjChartTemplate {
  readonly code: BjChartCode;
  /** `name` of the template data (the fr.po translation is the fr_FR value). */
  readonly name: BjTranslatedText;
  /** `parent`: the chart template this one extends (l10n_syscohada). */
  readonly parent: string;
  /** `code_digits`: account codes are padded to 6 digits. */
  readonly codeDigits: string;
  /** `_get_bj_res_company` / `_get_bj_syscebnl_res_company` values. */
  readonly company: BjTemplateFieldValues;
}

const ref = (model: BjTemplateRefModel, xmlid: string): BjTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

const DECLARED: readonly [BjChartTemplate, BjChartTemplate] = [
  {
    code: 'bj',
    // template_bj.py:11; fr.po: "SYSCOHADA pour Sociétés"
    name: { en_US: 'SYSCOHADA for Companies', fr_FR: 'SYSCOHADA pour Sociétés' },
    parent: 'syscohada',
    codeDigits: '6',
    company: {
      // template_bj.py:21-23
      accountFiscalCountryId: ref('res.country', 'base.bj'),
      accountSaleTaxId: ref('account.tax', 'tva_sale_18'),
      accountPurchaseTaxId: ref('account.tax', 'tva_purchase_18'),
    },
  },
  {
    code: 'bj_syscebnl',
    // template_bj_syscebnl.py:11; fr.po: "SYSCEBNL pour Associations"
    name: { en_US: 'SYSCEBNL for Associations', fr_FR: 'SYSCEBNL pour Associations' },
    parent: 'syscebnl',
    codeDigits: '6',
    company: {
      // template_bj_syscebnl.py:21-23
      accountFiscalCountryId: ref('res.country', 'base.bj'),
      accountSaleTaxId: ref('account.tax', 'syscebnl_tva_sale_18'),
      accountPurchaseTaxId: ref('account.tax', 'syscebnl_tva_purchase_18'),
    },
  },
];

/**
 * Both template default sets keyed by chart code. The bundle arguments exist
 * for the fail-closed check: with the shipped BJ bundle every target
 * resolves, and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function bjChartTemplateDefaults(
  charts: readonly BjChartBundle[] = BJ_CHARTS,
): Readonly<Record<BjChartCode, BjChartTemplate>> {
  const validate = (template: BjChartTemplate): BjChartTemplate => {
    const chart = charts.find((candidate) => candidate.code === template.code);
    if (!chart) {
      throw new BjDataError('unknown_chart', `unknown_chart: ${template.code}`);
    }
    assertBjTemplateTargets(template, chart);
    return template;
  };
  return { bj: validate(DECLARED[0]), bj_syscebnl: validate(DECLARED[1]) };
}

function assertBjTemplateTargets(template: BjChartTemplate, chart: BjChartBundle): void {
  // base.bj has no BJ bundle row of its own; the tax groups declare the BJ
  // country (applied from the chart template), so their codes are the evidence.
  const known: Readonly<Record<BjTemplateRefModel, ReadonlySet<string>>> = {
    'account.tax': new Set(chart.taxes.map((row) => row.xmlid)),
    'res.country': new Set(chart.taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  for (const [field, value] of Object.entries(template.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new BjDataError(
        'unknown_template_default_target',
        `unknown_template_default_target: ${chart.code}.company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
