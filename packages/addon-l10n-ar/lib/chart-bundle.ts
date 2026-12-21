/**
 * Typed view over the generated l10n_ar chart-template bundle
 * (lib/chart-bundle.json, written by generate/bundle.ts).
 *
 * Each template keeps the rows of its own Odoo CSV. Odoo loads a template
 * together with its parents (ar_ex -> ar_base, ar_ri -> ar_ex -> ar_base), so
 * a row may reference an xmlid defined by a parent: use
 * `arChartTemplateChain` when resolving references.
 */
import bundle from './chart-bundle.json';

export interface ArTranslatedText {
  readonly en_US?: string;
  readonly es?: string;
}

export interface ArAccountBundleRow {
  readonly xmlid: string;
  readonly parentXmlid: string | null;
  readonly active: boolean;
  readonly code: string | null;
  readonly accountType: string;
  readonly name: ArTranslatedText;
  readonly reconcile: boolean;
  readonly nonTrade: boolean;
  readonly description: ArTranslatedText;
  readonly depreciationModelXmlid: string | null;
  readonly taxXmlids: readonly string[];
}

export interface ArTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: ArTranslatedText;
  readonly vatAfipCode: string | null;
  readonly countryCode: string | null;
  readonly sequence: number | null;
  readonly tributeAfipCode: string | null;
}

export interface ArRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly factorPercent: string | null;
  readonly accountXmlid: string | null;
  readonly tagNames: readonly string[];
}

export interface ArTaxBundleRow {
  readonly xmlid: string;
  readonly name: ArTranslatedText;
  readonly description: ArTranslatedText;
  readonly invoiceLabel: ArTranslatedText;
  readonly sequence: number | null;
  readonly active: boolean;
  readonly amountType: string;
  readonly amount: string | null;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly childrenTaxXmlids: readonly string[];
  readonly repartitionLines: readonly ArRepartitionBundleRow[];
}

export interface ArFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: ArTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly active: boolean;
  readonly countryCode: string | null;
  readonly responsibilityTypeXmlids: readonly string[];
}

export interface ArDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number;
  readonly methodPeriod: number;
  readonly methodProgressFactor: string | null;
}

export interface ArChartTemplateBundle {
  readonly accounts: readonly ArAccountBundleRow[];
  readonly taxGroups: readonly ArTaxGroupBundleRow[];
  readonly taxes: readonly ArTaxBundleRow[];
  readonly fiscalPositions: readonly ArFiscalPositionBundleRow[];
  readonly depreciationModels: readonly ArDepreciationModelBundleRow[];
}

export interface ArChartBundle {
  readonly provenance: {
    readonly module: string;
    readonly odooCommit: string;
    readonly sources: readonly string[];
  };
  readonly counts: Readonly<Record<string, number>>;
  readonly templates: Readonly<Record<ArChartTemplateCode, ArChartTemplateBundle>>;
}

/** The chart templates l10n_ar ships (template_ar_base/ex/ri.py). */
export const AR_CHART_TEMPLATE_CODES = ['ar_base', 'ar_ex', 'ar_ri'] as const;
export type ArChartTemplateCode = (typeof AR_CHART_TEMPLATE_CODES)[number];

/**
 * The `parent` of each template: ar_ex extends ar_base and ar_ri extends ar_ex
 * (models/template_ar_ex.py:12-13, models/template_ar_ri.py:12-13).
 */
export const AR_CHART_TEMPLATE_PARENTS: Readonly<
  Record<ArChartTemplateCode, readonly ArChartTemplateCode[]>
> = {
  ar_base: [],
  ar_ex: ['ar_base'],
  ar_ri: ['ar_ex', 'ar_base'],
};

/** The template itself followed by its parents, in loading order. */
export function arChartTemplateChain(template: ArChartTemplateCode): ArChartTemplateCode[] {
  return [template, ...AR_CHART_TEMPLATE_PARENTS[template]];
}

export const AR_CHART_BUNDLE = bundle as unknown as ArChartBundle;

/** The rows of every template, keyed by template code. */
export const AR_CHART_TEMPLATES = AR_CHART_BUNDLE.templates;

/** The rows of one template (without its parents'). */
export function arChartTemplate(template: ArChartTemplateCode): ArChartTemplateBundle {
  return AR_CHART_TEMPLATES[template];
}
