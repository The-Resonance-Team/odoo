// Port of `_exclude_tax_groups_from_tax_totals_summary` (odoo-old/addons/account/models/account_tax.py:3062-3096):
// a post-processor that wraps some tax groups into the base amount, used by localizations to exclude some
// taxes from the details. The source's first statement is `tax_totals = copy.deepcopy(tax_totals)`: every
// field of the input survives into the result as an independent copy, including fields outside the
// TaxTotalsSummary shape - the `nonDeductibleTaxAmount` / `nonDeductibleTaxAmountCurrency` keys
// `_get_tax_totals_summary` adds to tax groups with taxed non-deductible lines (`account_tax.py:3039-3040`)
// and any additional JSON-like metadata. `deepCopyData` below mirrors that: the supported input domain is
// JSON-like plain data (plain objects, arrays, numbers, strings, booleans, null, undefined); anything
// outside it throws instead of being copied or dropped, so parity is never claimed for unsupported values.
// A subtotal is dropped when none of its tax groups survive; a subtotal that already has no tax group is
// dropped even when nothing is excluded, as the source does. Every amount is a plain `+=` / `-=` in the
// source's order, IEEE doubles; the top level accumulates the excluded groups' amounts in subtotal, then
// group order. The input is never modified; the result shares nothing with it.

import type { TaxTotalsSubtotal, TaxTotalsSummary, TaxTotalsTaxGroup } from './document-types';

const UNSUPPORTED =
  'the supported input domain is JSON-like plain data (plain objects, arrays, numbers, strings, booleans, null, undefined)';

// `copy.deepcopy` for JSON-like data: plain objects and arrays are rebuilt key by key (own enumerable
// keys, insertion order), primitives are returned as-is. An own "__proto__" key (JSON.parse produces one)
// is copied as an own data property, never installed as a prototype. Class instances, functions, symbols,
// Map/Set and the rest throw with the offending path rather than being silently flattened or dropped.
function deepCopyData(value: unknown, path: string): unknown {
  if (value === null) return null;
  if (
    typeof value === 'number' ||
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    typeof value === 'undefined'
  ) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item, index) => deepCopyData(item, `${path}[${index}]`));
  }
  if (typeof value === 'object') {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new TypeError(
        `excludeTaxGroupsFromTaxTotalsSummary: ${path} is not a plain object; ${UNSUPPORTED}`,
      );
    }
    // Rebuilt with Object.entries + Object.fromEntries: CreateDataProperty semantics keep an own
    // "__proto__" key (what JSON.parse('{"__proto__": ...}') produces) an own data property of the copy.
    // Assigning result[key] instead would trigger the inherited setter, installing the value as the
    // copy's prototype: the own key would be lost and the injected object would leak into the chain.
    return Object.fromEntries(
      Object.entries(value).map(([key, item]): [string, unknown] => [
        key,
        deepCopyData(item, `${path}.${key}`),
      ]),
    );
  }
  throw new TypeError(
    `excludeTaxGroupsFromTaxTotalsSummary: ${path} is ${typeof value}; ${UNSUPPORTED}`,
  );
}

export function excludeTaxGroupsFromTaxTotalsSummary(
  taxTotals: TaxTotalsSummary,
  idsToExclude: readonly number[],
): TaxTotalsSummary {
  const summary = deepCopyData(taxTotals, 'taxTotals') as TaxTotalsSummary;
  const excluded = new Set(idsToExclude);
  let baseAmountCurrency = summary.baseAmountCurrency;
  let baseAmount = summary.baseAmount;
  let taxAmountCurrency = summary.taxAmountCurrency;
  let taxAmount = summary.taxAmount;

  const subtotals: TaxTotalsSubtotal[] = [];
  for (const subtotal of summary.subtotals) {
    const taxGroups: TaxTotalsTaxGroup[] = [];
    let subtotalBaseAmountCurrency = subtotal.baseAmountCurrency;
    let subtotalBaseAmount = subtotal.baseAmount;
    let subtotalTaxAmountCurrency = subtotal.taxAmountCurrency;
    let subtotalTaxAmount = subtotal.taxAmount;
    for (const taxGroup of subtotal.taxGroups) {
      if (excluded.has(taxGroup.id)) {
        // The source's order: the subtotal's four amounts first, then the summary's four.
        subtotalBaseAmountCurrency += taxGroup.taxAmountCurrency;
        subtotalBaseAmount += taxGroup.taxAmount;
        subtotalTaxAmountCurrency -= taxGroup.taxAmountCurrency;
        subtotalTaxAmount -= taxGroup.taxAmount;
        baseAmountCurrency += taxGroup.taxAmountCurrency;
        baseAmount += taxGroup.taxAmount;
        taxAmountCurrency -= taxGroup.taxAmountCurrency;
        taxAmount -= taxGroup.taxAmount;
      } else {
        taxGroups.push(taxGroup);
      }
    }
    if (taxGroups.length > 0) {
      // The spread keeps every field of the (deep-copied) subtotal, extra ones included; the four amounts
      // and the surviving tax groups are replaced, as the source does with `subtotal['tax_groups'] = ...`.
      subtotals.push({
        ...subtotal,
        baseAmountCurrency: subtotalBaseAmountCurrency,
        baseAmount: subtotalBaseAmount,
        taxAmountCurrency: subtotalTaxAmountCurrency,
        taxAmount: subtotalTaxAmount,
        taxGroups,
      });
    }
  }

  return {
    ...summary,
    subtotals,
    baseAmountCurrency,
    baseAmount,
    taxAmountCurrency,
    taxAmount,
  };
}
