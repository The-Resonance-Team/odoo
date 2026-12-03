// Port of `_is_price_included` (odoo-old/addons/account/models/account_tax.py:905-925) and the
// derived `price_include` field (:313-319).
import type { SpecialMode, TaxInput, TaxMode } from './types';

export function isPriceIncluded(
  tax: Pick<TaxInput, 'priceIncludeOverride' | 'companyPriceInclude' | 'hasNegativeFactor'>,
  documentTaxMode?: TaxMode | false | null,
  specialMode: SpecialMode = false,
): boolean {
  if (tax.hasNegativeFactor) return false;
  if (specialMode === 'total_included') return true;
  if (specialMode === 'total_excluded') return false;
  if (tax.priceIncludeOverride) return tax.priceIncludeOverride === 'tax_included';
  if (documentTaxMode) return documentTaxMode === 'tax_included';
  // `price_include` is derived: with no override it follows the company setting.
  return tax.companyPriceInclude === 'tax_included';
}
