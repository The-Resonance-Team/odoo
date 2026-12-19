// Import error shapes shared by the base_import pre-validation and the
// ir.fields.converter data conversion.

/** Values accepted by Python's percent formatting: a single value, a tuple or a dict. */
export type ErrorParams =
  | string
  | readonly unknown[]
  | Readonly<Record<string, unknown>>
  | undefined
  | null;

/**
 * Port of the Python `%` operator for the shapes used by the import errors.
 *
 * Odoo formats error messages twice: first the conversion error escapes every
 * `%` coming from imported data (`_format_import_error`), then the caller
 * substitutes the human-readable field label (`_convert_records._log`).
 *
 * Odoo 20 source: odoo/addons/base/models/ir_fields.py:48-58 and
 * odoo/orm/models.py:1259-1272.
 */
export function formatPercent(template: string, params: ErrorParams): string {
  const empty = params === undefined || params === null;
  let positionalIndex = 0;
  let out = '';
  for (let index = 0; index < template.length; index += 1) {
    const char = template[index];
    if (char !== '%') {
      out += char;
      continue;
    }
    const next = template[index + 1];
    if (next === '%') {
      out += '%';
      index += 1;
      continue;
    }
    if (next === '(') {
      const close = template.indexOf(')', index + 2);
      if (close < 0) throw new Error('incomplete format key');
      const key = template.slice(index + 2, close);
      const spec = template[close + 1];
      if (spec !== 's' && spec !== 'd') {
        throw new Error(`unsupported format character '${spec ?? ''}'`);
      }
      if (typeof params !== 'object' || params === null || Array.isArray(params)) {
        throw new Error('format requires a mapping');
      }
      const value = (params as Readonly<Record<string, unknown>>)[key];
      out += spec === 'd' ? String(Math.trunc(Number(value))) : String(value);
      index = close + 1;
      continue;
    }
    if (next === 's' || next === 'd') {
      if (empty) throw new Error('not enough arguments for format string');
      let value: unknown;
      if (Array.isArray(params)) {
        value = params[positionalIndex];
        positionalIndex += 1;
      } else if (typeof params === 'object') {
        throw new Error('format requires a mapping');
      } else {
        value = params;
        positionalIndex += 1;
      }
      out += next === 'd' ? String(Math.trunc(Number(value))) : String(value);
      index += 1;
      continue;
    }
    // Any other conversion is not used by the import messages.
    out += char;
  }
  if (Array.isArray(params) && positionalIndex < params.length) {
    throw new Error('not all arguments converted during string formatting');
  }
  return out;
}

/**
 * Escapes `%` in the values that will be formatted later, so imported data
 * cannot be interpreted as a format placeholder a second time.
 *
 * Odoo 20 source: ir_fields.py:48-58.
 */
export function sanitizeErrorParams(params: ErrorParams): ErrorParams {
  const sanitize = (value: unknown): unknown =>
    typeof value === 'string' ? value.replaceAll('%', '%%') : value;
  if (!params) return params;
  if (typeof params === 'string') return sanitize(params) as string;
  if (Array.isArray(params)) return params.map(sanitize);
  return Object.fromEntries(Object.entries(params).map(([key, value]) => [key, sanitize(value)]));
}

/** An error raised by the data conversion, carrying the optional client info. */
export class ImportConversionError extends Error {
  /** Extra info merged into the error dictionary returned to the client. */
  readonly info: unknown;

  constructor(message: string, info?: unknown) {
    super(message);
    this.name = 'ImportConversionError';
    this.info = info;
  }
}

/** A non-fatal conversion warning (`ImportWarning` in Odoo). */
export class ImportWarning extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImportWarning';
  }
}

/**
 * Port of `_format_import_error`: sanitizes the parameters, then formats the
 * message. Odoo passes the error class as first argument; every conversion
 * error there is a `ValueError`, so this returns an `ImportConversionError`.
 *
 * Odoo 20 source: ir_fields.py:48-58.
 */
export function formatImportError(
  errorMessage: string,
  errorParams?: ErrorParams,
  errorArgs?: unknown,
): ImportConversionError {
  const sanitized = sanitizeErrorParams(errorParams);
  return new ImportConversionError(formatPercent(errorMessage, sanitized), errorArgs);
}

/** The dictionary `execute_import` returns to the client for a validation error. */
export interface ImportValidationErrorDict {
  type: string;
  message: string;
  record: false;
  not_matching_error: true;
  field_path: string[] | false;
  field_type: string | undefined;
}

/**
 * Error raised during the pre-validation made before loading data. Its data
 * structure copies the one of the errors raised during loading so the client
 * can handle both the same way.
 *
 * Odoo 20 source: base_import.py:61-81.
 */
export class ImportValidationError extends Error {
  readonly type: string;
  readonly record = false;
  readonly notMatchingError = true;
  readonly fieldPath: string[] | false;
  readonly fieldType: string | undefined;

  constructor(
    message: string,
    options: { errorType?: string; field?: string; fieldType?: string } = {},
  ) {
    super(message);
    this.name = 'ImportValidationError';
    this.type = options.errorType ?? 'error';
    this.fieldPath = options.field ? [options.field] : false;
    this.fieldType = options.fieldType;
  }

  /** `error.__dict__` as returned by `execute_import` (base_import.py:1571). */
  toDict(): ImportValidationErrorDict {
    return {
      type: this.type,
      message: this.message,
      record: false,
      not_matching_error: true,
      field_path: this.fieldPath,
      field_type: this.fieldType,
    };
  }
}
