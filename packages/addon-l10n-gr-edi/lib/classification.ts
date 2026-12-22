/**
 * Pure myDATA classification helpers from Odoo 20
 * `l10n_gr_edi/models/preferred_classification.py`.
 */
import {
  CLASSIFICATION_CATEGORY_EXPENSE,
  CLASSIFICATION_MAP,
  CLASSIFICATION_VAT_TYPES,
} from './classification-data';

/** Whether an invoice type is an `associate` type (linked to another move). */
export function isAssociateInvoiceType(invType: string | null | undefined): boolean {
  return !!invType && CLASSIFICATION_MAP[invType] === 'associate';
}

/**
 * Comma-separated available classification categories for an invoice type.
 *
 * Odoo 20 `l10n_gr_edi/models/preferred_classification.py:919-937`
 * (`_get_l10n_gr_edi_available_cls_category`). `categoryType` is `'0'`
 * (all, default), `'1'` (income only) or `'2'` (expense only). Associate
 * types expose nothing here.
 */
export function availableClassificationCategory(
  invType: string | null | undefined,
  categoryType: '0' | '1' | '2' = '0',
): string {
  const entry = invType ? CLASSIFICATION_MAP[invType] : undefined;
  if (!entry || entry === 'associate') {
    return '';
  }
  const categories = Object.keys(entry);
  if (categoryType === '1') {
    return categories.filter((category) => category.startsWith('category1')).join(',');
  }
  if (categoryType === '2') {
    return categories.filter((category) => category.startsWith('category2')).join(',');
  }
  return categories.join(',');
}

/**
 * Comma-separated available classification types for a category.
 *
 * Odoo 20 `l10n_gr_edi/models/preferred_classification.py:939-965`
 * (`_get_l10n_gr_edi_available_cls_type`). `all_above` unions the tuple types
 * of the other categories in the same group (`category1*` or `category2*`);
 * Odoo builds that union in a Python `set`, whose order is unspecified, so
 * this port keeps first-seen order and callers must not rely on it. A
 * non-array entry (`blank`) exposes nothing.
 */
export function availableClassificationType(
  invType: string | null | undefined,
  clsCategory: string | null | undefined,
): string {
  const entry = invType ? CLASSIFICATION_MAP[invType] : undefined;
  if (!entry || entry === 'associate' || !clsCategory || !(clsCategory in entry)) {
    return '';
  }
  const available = entry[clsCategory];
  if (available === 'all_above') {
    const collected = new Set<string>();
    const group = clsCategory.slice(0, 9);
    for (const [otherCategory, types] of Object.entries(entry)) {
      if (otherCategory.slice(0, 9) === group && Array.isArray(types)) {
        for (const type of types) {
          collected.add(type);
        }
      }
    }
    return [...collected].join(',');
  }
  return Array.isArray(available) ? available.join(',') : '';
}

/**
 * Comma-separated VAT classification codes for an expense category.
 *
 * Odoo 20 `l10n_gr_edi/models/preferred_classification.py:967-981`
 * (`_get_l10n_gr_edi_available_cls_vat`): only expense categories of a known
 * invoice type expose the VAT codes.
 */
export function availableClassificationVat(
  invType: string | null | undefined,
  clsCategory: string | null | undefined,
): string {
  const entry = invType ? CLASSIFICATION_MAP[invType] : undefined;
  if (
    !entry ||
    entry === 'associate' ||
    !clsCategory ||
    !(clsCategory in entry) ||
    !(CLASSIFICATION_CATEGORY_EXPENSE as readonly string[]).includes(clsCategory)
  ) {
    return '';
  }
  return CLASSIFICATION_VAT_TYPES.join(',');
}
