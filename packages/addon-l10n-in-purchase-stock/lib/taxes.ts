// Pure port of the tax flattening read by Odoo 20 l10n_in_purchase_stock.
// Source: odoo-old/addons/l10n_in_purchase_stock/models/stock_move.py:15 calls
// `tax_ids.flatten_taxes_hierarchy()`, which is
// odoo-old/addons/account/models/account_tax.py:4863-4864 ->
// `_flatten_taxes_and_sort_them` :877-903 (Odoo 20 @ 67611077d3ee).

/**
 * The fields of `account.tax` the flatten and the price-include guard read.
 * `id` is a pkg-tax-style numeric id; canonical database identities are not
 * needed because Odoo only sorts and unions these records.
 */
export interface L10nInTaxRef {
  readonly id: number;
  /** `sequence` */
  readonly sequence: number;
  /** The computed `price_include` field (account_tax.py:314-320). */
  readonly priceInclude: boolean;
  /** `amount_type`; only 'group' expands its children. */
  readonly amountType: string;
  /** `children_tax_ids` of a group tax. */
  readonly children?: readonly L10nInTaxRef[];
}

/** sort_key (account_tax.py:890-891): (sequence, id). Unsaved records are not modelled. */
function compareTaxes(left: L10nInTaxRef, right: L10nInTaxRef): number {
  return left.sequence - right.sequence || left.id - right.id;
}

/**
 * `_flatten_taxes_and_sort_them` (account_tax.py:877-903), whose first element
 * is `flatten_taxes_hierarchy` (:4863-4864). The taxes are sorted by
 * (sequence, id); a group tax is replaced by its sorted children, one level
 * only, and every other tax is kept. Like Odoo's recordset union (`|=`), a tax
 * id appears once, at its first position.
 */
export function flattenTaxesHierarchy(taxes: readonly L10nInTaxRef[]): L10nInTaxRef[] {
  const flattened: L10nInTaxRef[] = [];
  const seen = new Set<number>();
  const add = (tax: L10nInTaxRef): void => {
    if (seen.has(tax.id)) return;
    seen.add(tax.id);
    flattened.push(tax);
  };
  for (const tax of [...taxes].sort(compareTaxes)) {
    if (tax.amountType === 'group') {
      for (const child of [...(tax.children ?? [])].sort(compareTaxes)) add(child);
    } else {
      add(tax);
    }
  }
  return flattened;
}

/**
 * The `any(tax.price_include for tax in ...flatten_taxes_hierarchy())` guard
 * of stock_move.py:15. A group that expands is replaced by its children, so
 * its own flag is read only when it survives as a nested group's child
 * (flattening is one level deep, account_tax.py:896-902).
 */
export function hasPriceIncludedTax(taxes: readonly L10nInTaxRef[]): boolean {
  return flattenTaxesHierarchy(taxes).some((tax) => tax.priceInclude);
}
