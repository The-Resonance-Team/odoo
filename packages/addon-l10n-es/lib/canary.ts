/**
 * Canary Islands switching for Spanish companies, ported from Odoo 20's
 * l10n_es res.company extension and the mainland country group. The write
 * hooks and ChartTemplate.ref lookups stay in the database layer; these
 * functions return the pure plans they apply.
 */

/**
 * The four excluded territories of the `l10n_es.mainland_es` country group
 * (l10n_es/data/res_country_group.xml): Ceuta, Melilla, Tenerife and Gran
 * Canaria. The Canary check itself only tests the two Canary provinces.
 */
export const MAINLAND_ES_EXCLUDED_STATE_CODES: readonly string[] = ['CE', 'ML', 'TF', 'GC'];

/**
 * `_l10n_es_is_canary` (l10n_es/models/res_company.py:61-63): a company in
 * Tenerife or Gran Canaria. Ceuta and Melilla are not Canary.
 */
export function isCanaryState(stateCode: string | null): boolean {
  return stateCode === 'GC' || stateCode === 'TF';
}

/** Input of the tax-regime switch: the company's fiscal country and state. */
export interface EsCanarySwitchInput {
  readonly fiscalCountryCode: string | null;
  readonly stateCode: string | null;
}

/** What `_l10n_es_archive_taxes_by_state` applies to a company. */
export interface EsCanaryTaxSwitchPlan {
  readonly isCanary: boolean;
  /** IGIC taxes (l10n_es_applicability '03') are active exactly here. */
  readonly canaryTaxesActive: boolean;
  /** IVA taxes (any other applicability) are active exactly here. */
  readonly mainlandTaxesActive: boolean;
  /** The chart template xmlid of the default sale tax. */
  readonly saleTaxXmlid: string;
  /** The chart template xmlid of the default purchase tax. */
  readonly purchaseTaxXmlid: string;
}

/**
 * `_l10n_es_archive_taxes_by_state` (l10n_es/models/res_company.py:65-105):
 * for a Spanish company with a state, Canary companies activate IGIC and
 * archive mainland IVA taxes while the others do the opposite, then each gets
 * its default sale/purchase tax. Taxes without an applicability (IRPF
 * withholdings) are untouched. Returns null when Odoo does nothing: a
 * non-Spanish company or one without a state.
 */
export function canaryTaxSwitchPlan(input: EsCanarySwitchInput): EsCanaryTaxSwitchPlan | null {
  if (input.fiscalCountryCode !== 'ES' || !input.stateCode) return null;
  const isCanary = isCanaryState(input.stateCode);
  return {
    isCanary,
    canaryTaxesActive: isCanary,
    mainlandTaxesActive: !isCanary,
    saleTaxXmlid: isCanary ? 'account_tax_template_igic_r_7' : 'account_tax_template_s_iva21b',
    purchaseTaxXmlid: isCanary
      ? 'account_tax_template_igic_sop_7'
      : 'account_tax_template_p_iva21_bc',
  };
}

/**
 * Fiscal positions whose `auto_apply` is forced to false on the Canary
 * Islands and true on the mainland, from
 * `_l10n_es_apply_fiscal_positions_by_state`
 * (l10n_es/models/res_company.py:107-131).
 */
export const MAINLAND_FISCAL_POSITION_XMLIDS: readonly string[] = [
  'l10n_es_domestic_fiscal_position',
  'fp_intra_private',
  'fp_intra',
  'fp_extra',
];

/** Fiscal positions auto-applied only on the Canary Islands. */
export const CANARY_FISCAL_POSITION_XMLIDS: readonly string[] = ['fp_canary_1', 'fp_extra_canary'];

/**
 * The `auto_apply` values `_l10n_es_apply_fiscal_positions_by_state` writes.
 * Odoo skips xmlids that do not resolve; the caller resolves each key and
 * drops the missing ones.
 */
export function fiscalPositionAutoApplyPlan(isCanary: boolean): Readonly<Record<string, boolean>> {
  const plan: Record<string, boolean> = {};
  for (const xmlid of MAINLAND_FISCAL_POSITION_XMLIDS) plan[xmlid] = !isCanary;
  for (const xmlid of CANARY_FISCAL_POSITION_XMLIDS) plan[xmlid] = isCanary;
  return plan;
}
