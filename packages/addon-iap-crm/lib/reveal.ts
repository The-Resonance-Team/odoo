// Pure ports of the iap_crm crm.lead extension.
// Source: odoo-old/addons/iap_crm/models/crm_lead.py (pinned 67611077d3ee):
// - reveal_id field       :10
// - _merge_get_fields     :12-13
// The merged value rule comes from crm.lead._merge_data
// (addons/crm/models/crm_lead.py:1460-1508): a char field is not a text
// aggregate and not a m2m/o2m, so _get_first_not_null takes the first truthy
// value in recordset order, or False.

/** Metadata of the crm.lead.reveal_id field contributed by iap_crm (:10). */
export interface RevealIdFieldMetadata {
  /** Field name, also the entry appended to the merge field list. */
  readonly name: 'reveal_id';
  readonly type: 'char';
  /** Odoo's `string` attribute, i.e. the field label. */
  readonly string: 'Reveal ID';
  /** Odoo index mode; the column and index themselves are storage. */
  readonly index: 'btree_not_null';
  /** fields.Char defaults to False in Odoo; False is null in the rewrite. */
  readonly default: null;
}

export const REVEAL_ID_FIELD: RevealIdFieldMetadata = {
  name: 'reveal_id',
  type: 'char',
  string: 'Reveal ID',
  index: 'btree_not_null',
  default: null,
};

/**
 * _merge_get_fields (crm_lead.py:12-13): the inherited list plus
 * 'reveal_id'. The base list belongs to the caller (crm's own merge fields);
 * Odoo's `+` keeps a duplicate when the base already contains the name, and
 * the input list is not modified.
 */
export function getMergeFields(baseFields: readonly string[]): string[] {
  return [...baseFields, REVEAL_ID_FIELD.name];
}

/**
 * The merged reveal_id, derived from _get_first_not_null
 * (crm/models/crm_lead.py:1478-1484) as applied to a char field: the first
 * truthy value in recordset order, otherwise False (null here). An empty
 * string is skipped; a whitespace-only string is truthy in Python and is
 * kept.
 */
export function mergeRevealId(values: readonly (string | null | undefined)[]): string | null {
  for (const value of values) {
    if (value) return value;
  }
  return null;
}
