import { canonicalJson } from './canonical-json';
import {
  LINE_FIELD_DEFINITIONS,
  LINE_FIELDS,
  ORDER_FIELD_DEFINITIONS,
  orderFieldsFor,
  type HashFieldDefinition,
  type LineField,
  type OrderField,
} from './hash-fields';
import { fieldValueToString, relationalValueToString } from './python-values';
import type { FieldValue } from './types';

/** One `pos.order.line` as `read(LINE_FIELDS, load='')` returns it. */
export interface HashLineInput {
  readonly id: number;
  readonly values: Readonly<Partial<Record<LineField, FieldValue>>>;
}

/** One `pos.order` as `read(<union of order fields>, load='')` returns it. */
export interface HashOrderInput {
  readonly id: number;
  /** `pos_version`; falsy selects the pre-17.4 field list. */
  readonly posVersion?: string | false | null;
  readonly values: Readonly<Partial<Record<OrderField, FieldValue>>>;
  /** The order's lines in read order. Their ids are the hash keys. */
  readonly lines: readonly HashLineInput[];
  /**
   * For each comodel, the ids sorted by the model's `_order`, exactly as
   * `search([('id', 'in', ids)]).ids` returns them in
   * `collect_sorted_relational_ids` (models/pos.py:113-133).
   */
  readonly sortedRelationalIds?: Readonly<Partial<Record<string, readonly number[]>>>;
}

function valueString(
  value: FieldValue,
  definition: HashFieldDefinition,
  sortedRelationalIds: HashOrderInput['sortedRelationalIds'],
): string {
  if (definition.type === 'many2many' || definition.type === 'one2many') {
    const sortedIds = definition.comodel ? (sortedRelationalIds?.[definition.comodel] ?? []) : [];
    return relationalValueToString(value, sortedIds);
  }
  return fieldValueToString(value, definition.type);
}

/**
 * The `values` dict `_compute_string_to_hash` builds before serializing it
 * (models/pos.py:159-177): one entry per order field of the order's version,
 * then `line_<line id>_<field>` for every line field.
 */
export function orderHashValues(input: HashOrderInput): Record<string, string> {
  const values: Record<string, string> = {};
  for (const field of orderFieldsFor(input.posVersion)) {
    values[field] = valueString(
      input.values[field],
      ORDER_FIELD_DEFINITIONS[field],
      input.sortedRelationalIds,
    );
  }
  for (const line of input.lines) {
    for (const field of LINE_FIELDS) {
      values[`line_${line.id}_${field}`] = valueString(
        line.values[field],
        LINE_FIELD_DEFINITIONS[field],
        input.sortedRelationalIds,
      );
    }
  }
  return values;
}

/**
 * `pos.order._compute_string_to_hash` (models/pos.py:102-183): the canonical
 * JSON string the inalterability hash is computed over. The database reads,
 * the multi-order relational id collection and the stored compute field are
 * the caller's; this function decides the serialized value from plain reads.
 */
export function orderStringToHash(input: HashOrderInput): string {
  return canonicalJson(orderHashValues(input));
}
