/**
 * Pure myDATA line classification values from Odoo 20
 * `l10n_gr_edi/models/account_move.py` and `account_tax.py`.
 */
import {
  CLASSIFICATION_CATEGORY_EXPENSE,
  TYPES_WITH_VAT_CATEGORY_8,
  TYPES_WITH_VAT_EXEMPT,
  VALID_TAX_CATEGORY_MAP,
} from './classification-data';

/** One `icls`/`ecls` entry of the myDATA detail payloads. */
export interface ClassificationValue {
  category: string;
  type: string;
  amount: number;
}

/**
 * myDATA VAT category of a tax.
 *
 * Odoo 20 `l10n_gr_edi/models/account_tax.py:16-26`
 * (`_l10n_gr_edi_get_vat_category`): the 4% article 31 taxes are category 10
 * (they share the 4% rate with category 6), everything else maps by amount
 * through `VALID_TAX_CATEGORY_MAP`. Odoo truncates the amount with `int()`;
 * an amount outside the map raises `KeyError` there and a `RangeError` here.
 */
export function vatCategoryForTax(input: { amount: number; isArticle31Vat4Tax?: boolean }): number {
  if (input.isArticle31Vat4Tax) {
    return 10;
  }
  const category = VALID_TAX_CATEGORY_MAP[Math.trunc(input.amount)];
  if (category === undefined) {
    throw new RangeError(`Unknown Greek VAT amount: ${input.amount}`);
  }
  return category;
}

/**
 * VAT category and exemption category of one invoice line.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move.py:444-470`
 * (`_l10n_gr_edi_get_invoices_xml_vals`, per-line loop): the category starts
 * at 8 (no tax, or a VAT-exempt invoice type); a taxed line takes its tax's
 * category; category 7 becomes 8 for the `TYPES_WITH_VAT_CATEGORY_8` types,
 * and otherwise needs the line's tax exemption category.
 */
export function resolveLineVat(input: {
  hasTaxes: boolean;
  invType: string | null | undefined;
  taxAmount?: number;
  isArticle31Vat4Tax?: boolean;
  taxExemptionCategory?: string | null;
}): { vatCategory: number; vatExemptionCategory: string } {
  let vatCategory = 8;
  if (
    input.hasTaxes &&
    !(TYPES_WITH_VAT_EXEMPT as readonly string[]).includes(input.invType ?? '')
  ) {
    vatCategory = vatCategoryForTax({
      amount: input.taxAmount ?? 0,
      isArticle31Vat4Tax: input.isArticle31Vat4Tax,
    });
  }
  if (
    vatCategory === 7 &&
    (TYPES_WITH_VAT_CATEGORY_8 as readonly string[]).includes(input.invType ?? '')
  ) {
    vatCategory = 8;
  }
  const vatExemptionCategory = vatCategory === 7 ? input.taxExemptionCategory || '' : '';
  return { vatCategory, vatExemptionCategory };
}

/**
 * Classification entries of one base line.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move.py:359-389`
 * (`_l10n_gr_edi_common_base_line_details_values`): a category is routed to
 * `ecls` when it is an expense category and to `icls` otherwise; a type
 * starting with `X` loses that prefix (duplicate E3 type on invoice type
 * 17.5); a VAT classification is appended with an empty category.
 */
export function commonBaseLineDetailsValues(input: {
  clsCategory: string | null | undefined;
  clsType?: string | null;
  clsVat?: string | null;
  /** Odoo `raw_total_excluded`. */
  netAmount: number;
}): { ecls: ClassificationValue[]; icls: ClassificationValue[] } {
  const values: { ecls: ClassificationValue[]; icls: ClassificationValue[] } = {
    ecls: [],
    icls: [],
  };
  if (!input.clsCategory) {
    return values;
  }
  const list = (CLASSIFICATION_CATEGORY_EXPENSE as readonly string[]).includes(input.clsCategory)
    ? values.ecls
    : values.icls;
  let type = input.clsType || '';
  if (type.length > 0 && type[0] === 'X') {
    type = type.slice(1);
  }
  list.push({ category: input.clsCategory, type, amount: input.netAmount });
  if (input.clsVat) {
    list.push({ category: '', type: input.clsVat, amount: input.netAmount });
  }
  return values;
}

/**
 * Aggregate the classification entries of every detail into summaries.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move.py:391-442`
 * (`_l10n_gr_edi_add_sum_classification_vals`): entries are summed by
 * `(category, type)` in first-seen order, separately for `icls` and
 * `ecls`. Odoo mutates the passed dictionary; this port returns the two
 * summary lists.
 */
export function sumClassificationValues(
  details: readonly {
    icls: readonly ClassificationValue[];
    ecls: readonly ClassificationValue[];
  }[],
): { summaryIcls: ClassificationValue[]; summaryEcls: ClassificationValue[] } {
  const sum = (key: 'icls' | 'ecls'): ClassificationValue[] => {
    const totals = new Map<string, ClassificationValue>();
    for (const detail of details) {
      for (const value of detail[key]) {
        const mapKey = `${value.category}\u0000${value.type}`;
        const existing = totals.get(mapKey);
        if (existing) {
          existing.amount += value.amount;
        } else {
          totals.set(mapKey, { ...value });
        }
      }
    }
    return [...totals.values()];
  };
  return { summaryIcls: sum('icls'), summaryEcls: sum('ecls') };
}
