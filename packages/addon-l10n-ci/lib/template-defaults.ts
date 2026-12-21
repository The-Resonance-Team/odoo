import type { CiChartBundle, CiChartCode, CiTranslatedText } from './bundle';
import { CI_CHARTS } from './bundle';
import { CiDataError } from './errors';

/**
 * Chart-template defaults of l10n_ci template_ci.py and template_ci_syscebnl.py
 * as pure data.
 *
 * These are the values Odoo's account.chart.template applies to res.company
 * when it loads the `ci` or `ci_syscebnl` template. Keys are the Odoo field
 * names; references are template xmlids, not database ids.
 *
 * `_get_ci_template_data` (template_ci.py:8-14) and
 * `_get_ci_syscebnl_template_data` (template_ci_syscebnl.py:8-14) are
 * represented by `name`, `parent` and `codeDigits`.
 * `_get_ci_res_company` (template_ci.py:16-26) and
 * `_get_ci_syscebnl_res_company` (template_ci_syscebnl.py:16-26) are the
 * `company` mapping; both start from `super()._get_syscohada_res_company()`,
 * whose fields belong to the unported l10n_syscohada parent and are not
 * represented (see docs/diff/l10n-ci.md).
 * `_get_ci_account_account` (template_ci.py:28-30) and
 * `_get_ci_syscebnl_account_account` (template_ci_syscebnl.py:28-30) parse the
 * account.account CSV of the parent l10n_syscohada chart, which this addon
 * does not own, so no account defaults are represented.
 */

/** The model of a template reference, named by its Odoo xmlid. */
export type CiTemplateRefModel = 'account.tax' | 'res.country';

/** One value of a chart-template default. */
export type CiTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: CiTranslatedText }
  | { readonly kind: 'ref'; readonly model: CiTemplateRefModel; readonly xmlid: string };

/** A row's field-name to default-value mapping. */
export type CiTemplateFieldValues = Readonly<Record<string, CiTemplateDefaultValue>>;

/** One chart template's declarative defaults. */
export interface CiChartTemplate {
  readonly code: CiChartCode;
  /** `name` of the template data (the fr.po translation is the fr_FR value). */
  readonly name: CiTranslatedText;
  /** `parent`: the chart template this one extends (l10n_syscohada). */
  readonly parent: string;
  /** `code_digits`: account codes are padded to 6 digits. */
  readonly codeDigits: string;
  /** `_get_ci_res_company` / `_get_ci_syscebnl_res_company` values. */
  readonly company: CiTemplateFieldValues;
}

const ref = (model: CiTemplateRefModel, xmlid: string): CiTemplateDefaultValue => ({
  kind: 'ref',
  model,
  xmlid,
});

const DECLARED: readonly [CiChartTemplate, CiChartTemplate] = [
  {
    code: 'ci',
    // template_ci.py:11; fr.po: "SYSCOHADA pour Sociétés"
    name: { en_US: 'SYSCOHADA for Companies', fr_FR: 'SYSCOHADA pour Sociétés' },
    parent: 'syscohada',
    codeDigits: '6',
    company: {
      // template_ci.py:21-23
      accountFiscalCountryId: ref('res.country', 'base.ci'),
      accountSaleTaxId: ref('account.tax', 'tva_sale_18'),
      accountPurchaseTaxId: ref('account.tax', 'tva_purchase_18'),
    },
  },
  {
    code: 'ci_syscebnl',
    // template_ci_syscebnl.py:11; fr.po: "SYSCEBNL pour Associations"
    name: { en_US: 'SYSCEBNL for Associations', fr_FR: 'SYSCEBNL pour Associations' },
    parent: 'syscebnl',
    codeDigits: '6',
    company: {
      // template_ci_syscebnl.py:21-23
      accountFiscalCountryId: ref('res.country', 'base.ci'),
      accountSaleTaxId: ref('account.tax', 'syscebnl_tva_sale_18'),
      accountPurchaseTaxId: ref('account.tax', 'syscebnl_tva_purchase_18'),
    },
  },
];

/**
 * Both template default sets keyed by chart code. The bundle argument exists
 * for the fail-closed check: with the shipped CI bundle every target resolves,
 * and a bundle missing one throws a typed
 * `unknown_template_default_target` instead of returning a dangling default.
 */
export function ciChartTemplateDefaults(
  charts: readonly CiChartBundle[] = CI_CHARTS,
): Readonly<Record<CiChartCode, CiChartTemplate>> {
  const validate = (template: CiChartTemplate): CiChartTemplate => {
    const chart = charts.find((candidate) => candidate.code === template.code);
    if (!chart) {
      throw new CiDataError('unknown_chart', `unknown_chart: ${template.code}`);
    }
    assertCiTemplateTargets(template, chart);
    return template;
  };
  return { ci: validate(DECLARED[0]), ci_syscebnl: validate(DECLARED[1]) };
}

function assertCiTemplateTargets(template: CiChartTemplate, chart: CiChartBundle): void {
  // base.ci has no CI bundle row of its own; the tax groups declare the CI
  // country (applied from the chart template), so their codes are the evidence.
  const known: Readonly<Record<CiTemplateRefModel, ReadonlySet<string>>> = {
    'account.tax': new Set(chart.taxes.map((row) => row.xmlid)),
    'res.country': new Set(chart.taxGroups.map((row) => `base.${row.countryCode.toLowerCase()}`)),
  };
  for (const [field, value] of Object.entries(template.company)) {
    if (value.kind !== 'ref') continue;
    if (!known[value.model].has(value.xmlid)) {
      throw new CiDataError(
        'unknown_template_default_target',
        `unknown_template_default_target: ${chart.code}.company.${field} -> ${value.model} ${value.xmlid}`,
      );
    }
  }
}
