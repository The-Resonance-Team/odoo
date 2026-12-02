// The evaluation context of `account.tax._eval_tax_amount_formula` (`account_tax_python/models/account_tax.py`):
// `price_unit`, `quantity` and `base` are floats, and `product` and `uom` hold exactly the fields the formula
// reads, each as `value or default` with the default `0` for an integer field and `0.0` for a float or
// monetary field. Odoo takes the type of each field from the model, which pkg-tax does not know: the caller
// lists every field the formula reads with its type, and `value: null` stands for a missing product or unit.
// Any other field type is a `KeyError` of Odoo's `default_value_map` (`unsupported_field_type`). The maps are `Map`s: `product['__proto__']` is a missing key, not a lookup
// on a prototype.
import { pyFloat, pyInt, raise, type PyValue } from './py-value';

/** A field value of the product or its unit, with its Odoo field type. `null` stands for `False`/empty. */
export type FormulaFieldValue =
  | { type: 'integer'; value: bigint | null }
  | { type: 'float' | 'monetary'; value: number | null }
  | { type: 'other' };

export type FormulaFieldMap = Readonly<Record<string, FormulaFieldValue>>;

export interface FormulaContext {
  priceUnit: number;
  quantity: number;
  base: number;
  /** The fields the formula reads, typed; no product is `value: null` per field. Absent is an empty map. */
  product?: FormulaFieldMap;
  uom?: FormulaFieldMap;
}

function fieldValue(map: FormulaFieldMap | undefined, field: string): PyValue {
  if (map === undefined || !Object.hasOwn(map, field)) return raise('key_error', { key: field });
  const entry = map[field] as FormulaFieldValue;
  const value = (entry as { value?: unknown }).value;
  switch (entry.type) {
    case 'integer':
      if (value === null || value === undefined) return pyInt(0n);
      if (typeof value !== 'bigint') return raise('non_primitive_context', { field });
      return pyInt(value);
    case 'float':
    case 'monetary':
      if (value === null || value === undefined) return pyFloat(0);
      if (typeof value !== 'number') return raise('non_primitive_context', { field });
      return pyFloat(value === 0 ? 0 : value); // `-0.0 or 0.0` is 0.0
    default:
      return raise('unsupported_field_type', { field, fieldType: String(entry.type) });
  }
}

function buildDict(map: FormulaFieldMap | undefined, fields: readonly string[]): PyValue {
  const entries = new Map<string, PyValue>();
  for (const field of fields) entries.set(field, fieldValue(map, field));
  return { kind: 'dict', entries };
}

/** The names of the formula: what `expr_eval` receives as `context`. */
export function buildContext(
  context: FormulaContext,
  productFields: readonly string[],
  uomFields: readonly string[],
): ReadonlyMap<string, PyValue> {
  return new Map<string, PyValue>([
    ['price_unit', pyFloat(context.priceUnit)],
    ['quantity', pyFloat(context.quantity)],
    ['base', pyFloat(context.base)],
    ['product', buildDict(context.product, productFields)],
    ['uom', buildDict(context.uom, uomFields)],
  ]);
}
