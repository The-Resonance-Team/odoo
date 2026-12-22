// account.tax extensions: tax-details grouping for Veri*Factu and the applicability labels.
import type { TaxGroupingKey } from './types';

/** `_l10n_es_get_sujeto_tax_types` at the pin (l10n_es/models/account_tax.py:81-82). */
export const SUJETO_TAX_TYPES: readonly string[] = ['sujeto', 'sujeto_isp', 'sujeto_agricultura'];

/** `_l10n_es_get_main_tax_types` at the pin (l10n_es/models/account_tax.py:85-86). */
export const MAIN_TAX_TYPES: readonly string[] = [
  'exento',
  'sujeto',
  'sujeto_agricultura',
  'sujeto_isp',
  'no_sujeto',
  'no_sujeto_loc',
  'no_deducible',
];

/** One `account.tax` reduced to the fields the grouping reads. */
export interface VerifactuTax {
  id: string;
  amount: number;
  l10nEsType: string;
  l10nEsExemptReason?: string | null;
  l10nEsRegimeCode?: string | null;
  l10nEsBienInversion?: boolean;
  l10nEsApplicability?: string | null;
}

/** `tax_data` of a base line tax: the tax and whether it is a reverse-charge one. */
export interface VerifactuTaxData {
  tax: VerifactuTax;
  isReverseCharge: boolean;
}

/** A base line: its flattened tax hierarchy (Odoo's `tax_ids` after `flatten_taxes_hierarchy`). */
export interface VerifactuBaseLine {
  taxIds: VerifactuTax[];
}

export interface TaxDetailsContext {
  /** Regime code when the tax has none of its own: the company's special VAT regime mapping or '01'. */
  fallbackRegimeCode: string;
  /** `account.tax._l10n_es_regime_code_aeat`, which belongs to l10n_es and is the caller's. */
  regimeCodeAeat: (sourceCode: string) => string;
  sujetoTaxTypes?: readonly string[];
}

/**
 * `base_line_filter` (account_tax.py:58-59): keep a base line when one of its taxes is not
 * of type 'ignore'.
 */
export function baseLineFilter(baseLine: VerifactuBaseLine): boolean {
  return baseLine.taxIds.some((tax) => tax.l10nEsType !== 'ignore');
}

/**
 * `total_grouping_function` (account_tax.py:61-65): a tax data counts for the totals when it
 * exists, is not reverse charged, is not a -100% tax and is neither 'ignore' nor 'retencion'.
 */
export function totalGroupingFunction(
  _baseLine: VerifactuBaseLine,
  taxData: VerifactuTaxData | null | undefined,
): boolean {
  return Boolean(
    taxData &&
    !taxData.isReverseCharge &&
    taxData.tax.amount !== -100.0 &&
    taxData.tax.l10nEsType !== 'ignore' &&
    taxData.tax.l10nEsType !== 'retencion',
  );
}

/**
 * `tax_details_grouping_function` (account_tax.py:67-84): the DetalleDesglose grouping key
 * of a tax: rate, the base line's recargo taxes (only for "sujeto" taxes), exemption reason
 * only for exempt taxes, the tax type and applicability ('05' when unset) and the AEAT
 * ClaveRegimen of the tax's own regime code or the company fallback.
 */
export function taxDetailsGroupingFunction(
  baseLine: VerifactuBaseLine,
  taxData: VerifactuTaxData | null | undefined,
  context: TaxDetailsContext,
): TaxGroupingKey | null {
  if (!taxData || !totalGroupingFunction(baseLine, taxData)) return null;
  const tax = taxData.tax;
  const sujetoTaxTypes = context.sujetoTaxTypes ?? SUJETO_TAX_TYPES;
  const recargoTaxes = sujetoTaxTypes.includes(tax.l10nEsType)
    ? baseLine.taxIds.filter((entry) => entry.l10nEsType === 'recargo').map((entry) => entry.id)
    : [];
  const regimeSourceCode = tax.l10nEsRegimeCode || context.fallbackRegimeCode;
  return {
    amount: tax.amount,
    recargoTaxes,
    l10nEsBienInversion: tax.l10nEsBienInversion,
    l10nEsExemptReason: tax.l10nEsType === 'exento' ? (tax.l10nEsExemptReason ?? null) : null,
    l10nEsType: tax.l10nEsType,
    l10nEsApplicability: applicabilityOrOther(tax.l10nEsApplicability),
    claveRegimen: context.regimeCodeAeat(regimeSourceCode),
  };
}

/** `_l10n_es_get_applicability` override (account_tax.py:42-50): unset falls back to '05' ("Other"). */
export function applicabilityOrOther(applicability: string | null | undefined): string {
  return applicability || '05';
}

/**
 * `_l10n_es_edi_verifactu_get_applicability_name_map` (account_tax.py:30-40): the four
 * applicability labels, '05' always being "Other".
 */
export function applicabilityNameMap(
  selectionLabels: Record<string, string | undefined>,
): Record<string, string | undefined> {
  return {
    '01': selectionLabels['01'],
    '02': selectionLabels['02'],
    '03': selectionLabels['03'],
    '05': 'Other',
  };
}

/**
 * `_l10n_es_regime_code_labels` (account_tax.py:8-20): the Veri*Factu-only ClaveRegimen
 * labels added on top of the shared l10n_es catalog.
 */
export function verifactuRegimeCodeLabels(): Record<string, string> {
  return {
    '11_vf': '11 - Business premises lease',
    '18_iva': '18 - Equivalence surcharge',
    '19_iva': '19 - REAGYP',
    '20': '20 - Simplified regime',
  };
}
