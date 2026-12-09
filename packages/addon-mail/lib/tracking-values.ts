// Pure port of mail.message._get_tracking_values_domain.
// Source: odoo-old/addons/mail/models/mail_message.py:1072-1103.
//
// Odoo returns an ORM Domain (prefix notation). The port returns the same
// logical expression as a small tagged tree so it can be tested and later
// translated to SQL without porting the ORM.

export type TrackingDomainOperator = 'ilike' | '>=' | '<=' | '=';

export interface TrackingDomainCondition {
  readonly op: 'condition';
  readonly field: string;
  readonly operator: TrackingDomainOperator;
  readonly value: string | number;
}

export interface TrackingDomainGroup {
  readonly op: 'and' | 'or';
  readonly operands: readonly TrackingDomainExpression[];
}

export type TrackingDomainExpression = TrackingDomainCondition | TrackingDomainGroup;

const BASE_FIELDS = [
  'old_value_char',
  'new_value_char',
  'old_value_text',
  'new_value_text',
  'old_value_datetime',
  'new_value_datetime',
  'field_id.name',
  'field_id.field_description',
] as const;
const FLOAT_FIELDS = ['old_value_float', 'new_value_float'] as const;
const INTEGER_FIELDS = ['old_value_integer', 'new_value_integer'] as const;
const EPSILON = 1e-9;

/**
 * float(search_term) as used at mail_message.py:1076-1077, with ValueError and
 * TypeError suppressed. Supports decimal forms, inf/infinity and nan,
 * case-insensitively, and digit underscores like Python.
 */
function parseNumericTerm(value: string): number | null {
  const text = value.trim();
  if (!text) {
    return null;
  }
  if (/^[+-]?inf(?:inity)?$/i.test(text)) {
    return text.startsWith('-') ? -Infinity : Infinity;
  }
  if (/^[+-]?nan$/i.test(text)) {
    return NaN;
  }
  const decimal =
    /^[+-]?(?:(?:\d(?:_?\d)*)(?:\.(?:\d(?:_?\d)*)?)?|\.\d(?:_?\d)*)(?:[eE][+-]?\d(?:_?\d)*)?$/;
  if (!decimal.test(text)) {
    return null;
  }
  return Number(text.replace(/_/g, ''));
}

/**
 * _get_tracking_values_domain (mail_message.py:1072-1103): any character,
 * text, datetime or field-name value containing the term; for a truthy numeric
 * term also float values within epsilon and, for integral terms, integer
 * values equal to the truncated number.
 */
export function computeTrackingValuesDomain(searchTerm: string): TrackingDomainExpression {
  const numericTerm = parseNumericTerm(searchTerm);
  const operands: TrackingDomainExpression[] = BASE_FIELDS.map((field) => ({
    op: 'condition',
    field,
    operator: 'ilike',
    value: searchTerm,
  }));
  // Python truthiness: 0.0 is false, NaN and infinities are true.
  if (numericTerm !== null && numericTerm !== 0) {
    for (const field of FLOAT_FIELDS) {
      operands.push({
        op: 'and',
        operands: [
          { op: 'condition', field, operator: '>=', value: numericTerm - EPSILON },
          { op: 'condition', field, operator: '<=', value: numericTerm + EPSILON },
        ],
      });
    }
    if (Number.isInteger(numericTerm)) {
      // int(numeric_term) truncates toward zero; values beyond 2**53 keep
      // double precision here (recorded in docs/diff/mail-message.md).
      for (const field of INTEGER_FIELDS) {
        operands.push({
          op: 'condition',
          field,
          operator: '=',
          value: Math.trunc(numericTerm),
        });
      }
    }
  }
  return { op: 'or', operands };
}
