// Dynamic PDF form field values: the formatting dispatch of
// ir.actions.report._get_value_from_path and the path split that follows it.
// Source: odoo-old/addons/sale_pdf_quote_builder/models/ir_actions_report.py:
// 160-209 (pinned Odoo 20 checkout 67611077d3ee).

const RELATIONAL_FIELD_TYPES = new Set(['one2many', 'many2one', 'many2many']);

/** A field path split into the relation path and the final field to read. */
export interface FieldPath {
  /** Every segment but the last: mapped from the base record (`:178`). */
  readonly relationPath: readonly string[];
  /** The last segment: the field whose value is formatted (`:179`). */
  readonly fieldName: string;
}

/**
 * `path.split('.')` with the last segment separated (`:178-179`).
 * `'order_id.order_line.product_id.name'` becomes relationPath
 * `['order_id', 'order_line', 'product_id']` and fieldName `'name'`.
 */
export function splitFieldPath(path: string): FieldPath {
  const segments = path.split('.');
  return {
    relationPath: segments.slice(0, -1),
    fieldName: segments[segments.length - 1] ?? '',
  };
}

/**
 * How one Odoo field value becomes the text shown in the PDF (`:181-207`).
 * Locale-sensitive formatting is the caller's: Odoo calls
 * `format_amount`, `format_date` and `format_datetime` with the order's
 * language, timezone and currency.
 */
export interface FieldValueFormat {
  /** Odoo field type, e.g. 'boolean', 'monetary', 'date', 'selection', 'many2one'. */
  readonly fieldType: string;
  /** Selection value -> label, from `_description_selection(env)` (`:201`). */
  readonly selection?: Readonly<Record<string, string>>;
  /** `format_amount(env, value, currency)`. */
  readonly formatAmount?: (value: number) => string;
  /** `format_date(env, value)`. */
  readonly formatDate?: (value: unknown) => string;
  /** `format_datetime(env, value, tz, dt_format=False)`. */
  readonly formatDatetime?: (value: unknown) => string;
  /** `record.display_name` for one relational value (`:205`). */
  readonly displayName?: (value: unknown) => string;
  /** Translated 'Yes' (`:187`); English by default. */
  readonly yesLabel?: string;
  /** Translated 'No' (`:187`); English by default. */
  readonly noLabel?: string;
}

/**
 * One value of the last path segment, formatted like `_get_formatted_value`
 * (`:181-207`). The branch order is significant: boolean and monetary come
 * before the empty check, so a false boolean still prints 'No' and a zero
 * monetary still formats, while a false date or selection prints ''.
 */
export function formatFieldValue(value: unknown, format: FieldValueFormat): string {
  const { fieldType } = format;
  if (fieldType === 'boolean') {
    return isTruthy(value) ? (format.yesLabel ?? 'Yes') : (format.noLabel ?? 'No');
  }
  if (fieldType === 'monetary') {
    const amount = Number(value);
    return format.formatAmount ? format.formatAmount(amount) : pythonFloatStr(amount);
  }
  if (!isTruthy(value) && fieldType !== 'integer' && fieldType !== 'float') {
    return '';
  }
  if (fieldType === 'date') {
    return format.formatDate ? format.formatDate(value) : String(value);
  }
  if (fieldType === 'datetime') {
    return format.formatDatetime ? format.formatDatetime(value) : String(value);
  }
  if (fieldType === 'selection') {
    return format.selection?.[String(value)] ?? String(value);
  }
  if (RELATIONAL_FIELD_TYPES.has(fieldType)) {
    const records = Array.isArray(value) ? value : [value];
    return records
      .map((record) => (format.displayName ? format.displayName(record) : String(record)))
      .join(', ');
  }
  if (fieldType === 'float') {
    return pythonFloatStr(Number(value));
  }
  return String(value);
}

/**
 * The per-record values joined with ', ' (`:209`): `records` is the mapped
 * recordset of the last relation and `values` its field values in order.
 */
export function formatFieldValues(values: readonly unknown[], format: FieldValueFormat): string {
  return values.map((value) => formatFieldValue(value, format)).join(', ');
}

/** Python truthiness for the plain field values a record can hold. */
function isTruthy(value: unknown): boolean {
  if (value === null || value === undefined || value === false) return false;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'bigint') return value !== 0n;
  if (typeof value === 'string') return value.length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

/**
 * Python `str(float)` for the common range: an integral float keeps its
 * `.0` (1.0 prints '1.0', where JavaScript prints '1'). Exponent formatting
 * of extreme magnitudes follows JavaScript, not Python.
 */
function pythonFloatStr(value: number): string {
  if (Number.isNaN(value)) return 'nan';
  if (value === Infinity) return 'inf';
  if (value === -Infinity) return '-inf';
  if (Number.isInteger(value) && Math.abs(value) < 1e16) return `${value}.0`;
  return String(value);
}
