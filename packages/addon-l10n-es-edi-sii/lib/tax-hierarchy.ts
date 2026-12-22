/**
 * Tax hierarchy helper.
 * Source: account/models/account_tax.py `flatten_taxes_hierarchy`.
 */
import type { SiiTax, SiiTaxOrGroup } from './types';

/** Expands group taxes into their children, depth first and in order. */
export function flattenTaxes(taxes: readonly SiiTaxOrGroup[]): SiiTax[] {
  const flattened: SiiTax[] = [];
  for (const tax of taxes) {
    if ('children' in tax) flattened.push(...flattenTaxes(tax.children));
    else flattened.push(tax);
  }
  return flattened;
}
