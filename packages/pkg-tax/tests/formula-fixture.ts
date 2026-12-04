// The field table the Odoo test cases and the unit tests answer `fieldPredicate` from: what `product.product`
// and `uom.uom` have as non-relational fields (the vectors record the real answers).
import type { FormulaFieldPredicate } from '../formula';

const ACCESSIBLE: Record<string, readonly string[]> = {
  'product.product': ['volume', 'weight', 'list_price', 'standard_price', 'sale_ok'],
  'uom.uom': ['relative_factor', 'factor'],
};

export const fixturePredicate: FormulaFieldPredicate = (model, field) =>
  ACCESSIBLE[model]!.includes(field);
