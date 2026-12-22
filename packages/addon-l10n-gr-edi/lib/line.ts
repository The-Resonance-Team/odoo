/**
 * Pure `account.move.line` myDATA decisions from Odoo 20
 * `l10n_gr_edi/models/account_move_line.py`.
 */
import { availableClassificationCategory } from './classification';
import { CLASSIFICATION_MAP, TYPES_WITH_SEND_EXPENSE } from './classification-data';

/**
 * Available classification categories of a line.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move_line.py:87-110`
 * (`_compute_l10n_gr_edi_available_cls_category`): associate invoice types
 * take their categories from the correlated invoice, and a line is income
 * when it is a sale line, the effective type is not an expense-sending type,
 * and its detail type is empty or `2`.
 */
export function lineAvailableClassificationCategory(input: {
  invType: string | null | undefined;
  correlationInvType?: string | null;
  hasCorrelation?: boolean;
  /** Odoo `line.move_type`. */
  moveType: string;
  detailType?: string | null;
}): string {
  let invType = input.invType;
  if (!invType) {
    return '';
  }
  if (CLASSIFICATION_MAP[invType] === 'associate') {
    if (!input.hasCorrelation) {
      return '';
    }
    invType = input.correlationInvType ?? null;
  }
  const isIncome =
    (input.moveType === 'out_invoice' || input.moveType === 'out_refund') &&
    !(TYPES_WITH_SEND_EXPENSE as readonly string[]).includes(invType ?? '') &&
    (!input.detailType || input.detailType === '2');
  return availableClassificationCategory(invType, isIncome ? '1' : '2');
}

/**
 * Whether a line needs a tax exemption category.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move_line.py:207-210`
 * (`_compute_l10n_gr_edi_need_exemption_category`): exactly one flattened
 * tax with a zero amount.
 */
export function needTaxExemptionCategory(taxAmounts: readonly number[]): boolean {
  return taxAmounts.length === 1 && taxAmounts[0] === 0;
}

/**
 * Default tax exemption category of a line.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move_line.py:213-220`
 * (`_compute_l10n_gr_edi_tax_exemption_category`): on Greek moves with one
 * zero-amount tax, keep the current value, else the tax default, else `1`;
 * otherwise clear it (null for Odoo `False`).
 */
export function taxExemptionCategory(input: {
  countryCode: string | null | undefined;
  taxAmounts: readonly number[];
  current?: string | null;
  taxDefault?: string | null;
}): string | null {
  if (input.countryCode === 'GR' && needTaxExemptionCategory(input.taxAmounts)) {
    return input.current || input.taxDefault || '1';
  }
  return null;
}

/**
 * CPV code copied from the product.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move_line.py:71-76`
 * (`_compute_l10n_gr_edi_cpv_code`): a line with a product takes the product
 * template's code, otherwise it is empty.
 */
export function cpvCodeForLine(productCpvCode: string | null | undefined): string | null {
  return productCpvCode || null;
}

/** One preferred myDATA classification row. */
export interface PreferredClassification {
  invType: string;
  clsCategory: string;
  clsType: string;
}

/** The fallback row Odoo creates when no preference exists (account_move_line.py:158-166). */
export const DEFAULT_PREFERRED_CLASSIFICATION: PreferredClassification = {
  invType: '1.1',
  clsCategory: 'category1_2',
  clsType: 'E3_561_007',
};

/**
 * Pick the preferred classification matching a line.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move_line.py:128-173`
 * (`_l10n_gr_edi_get_preferred_classification_id`): candidates are the
 * fiscal position's rows then the product's; the domain matches the move
 * invoice type plus the line category and available types (or the available
 * categories). When nothing matches, Odoo falls back to the `default`
 * xmlid or a created `1.1 / category1_2 / E3_561_007` row, then re-applies the
 * domain, which can still leave nothing (null).
 */
export function selectPreferredClassification(input: {
  /** Fiscal position rows first, then product-template rows. */
  candidates: readonly PreferredClassification[];
  invType: string | null | undefined;
  availableClsCategory: string;
  availableClsType?: string;
  clsCategory?: string | null;
  withCategory?: boolean;
}): PreferredClassification | null {
  const matches = (candidate: PreferredClassification): boolean => {
    if (candidate.invType !== input.invType) {
      return false;
    }
    if (input.withCategory) {
      return (
        candidate.clsCategory === input.clsCategory &&
        (input.availableClsType ?? '').split(',').includes(candidate.clsType)
      );
    }
    return input.availableClsCategory.split(',').includes(candidate.clsCategory);
  };

  const preferred = input.candidates.find(matches) ?? DEFAULT_PREFERRED_CLASSIFICATION;
  return matches(preferred) ? preferred : null;
}

/**
 * Computed classification category or type of a line.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move_line.py:175-201`
 * (`_compute_l10n_gr_edi_cls_category` and `_compute_l10n_gr_edi_cls_type`):
 * an empty available list clears the value; the preferred classification wins;
 * otherwise a current value is kept only when it is still available; else it is
 * cleared. Returns null for Odoo `False`.
 */
export function computedClassificationValue(input: {
  available: string;
  preferred: PreferredClassification | null;
  current?: string | null;
  field: 'category' | 'type';
}): string | null {
  if (!input.available) {
    return null;
  }
  if (input.preferred) {
    return input.field === 'category' ? input.preferred.clsCategory : input.preferred.clsType;
  }
  const available = input.available.split(',');
  if (input.current && available.includes(input.current)) {
    return input.current;
  }
  return null;
}
