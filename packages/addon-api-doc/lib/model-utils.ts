// Port of Odoo 20 api_doc's static/src/utils/doc_model_utils.js: the example
// request values the documentation client shows for fields and parameters.
//
// One intentional difference is recorded in docs/diff/api_doc.md: Odoo uses
// Date.now.toString() (the source text of a native function) as the default
// for date/datetime fields; the port returns an ISO timestamp from an
// injected clock instead.

export interface DocModelField {
  type: string;
  required?: boolean;
  [key: string]: unknown;
}

export interface DocModelLike {
  fields: Record<string, DocModelField>;
}

export interface CrudMethodExample {
  request: Record<string, unknown>;
  responseCode?: string;
  name?: string;
}

export type CrudMethodsExamples = Record<string, CrudMethodExample>;

/** Marks the date/datetime entry of FIELDS_DEFAULT, resolved against a clock. */
export const DATE_NOW: unique symbol = Symbol('date-now');

/** Odoo's FIELDS_DEFAULT table, in its order (first matching type wins). */
export const FIELDS_DEFAULT: readonly { types: readonly string[]; value: unknown }[] = [
  { types: ['integer', 'float', 'many2one_reference'], value: 0 },
  { types: ['char', 'selection', 'html'], value: '' },
  { types: ['boolean', 'many2one'], value: false },
  { types: ['datetime', 'date'], value: DATE_NOW },
  { types: ['binary'], value: null },
  { types: ['one2many', 'many2many'], value: '[]' },
];

/** Port of getFieldDefaultValue; the date value is the intentional difference. */
export function getFieldDefaultValue(field: { type: string }, now: Date = new Date()): unknown {
  for (const entry of FIELDS_DEFAULT) {
    if (entry.types.includes(field.type)) {
      return entry.value === DATE_NOW ? now.toISOString() : entry.value;
    }
  }
  return null;
}

/** Port of getCreateDict: defaults for the required fields only. */
export function getCreateDict(
  model: DocModelLike,
  now: Date = new Date(),
): Record<string, unknown> {
  const value: Record<string, unknown> = {};
  for (const fieldName in model.fields) {
    const field = model.fields[fieldName];
    if (field.required) {
      value[fieldName] = getFieldDefaultValue(field, now);
    }
  }
  return value;
}

/** Port of getCrudMethodsExamples: canned request/response examples per CRUD method. */
export function getCrudMethodsExamples(
  model: DocModelLike,
  now: Date = new Date(),
): CrudMethodsExamples {
  const domain = [['display_name', 'ilike', 'a%']];
  return {
    create: {
      responseCode: 'true',
      request: { vals_list: [getCreateDict(model, now)] },
    },
    read: {
      request: { ids: [0, 1], fields: ['display_name', 'name', 'create_date'] },
    },
    search: {
      responseCode: '[\n    1,\n    2\n]',
      request: { domain },
    },
    search_count: {
      responseCode: '10',
      request: { domain },
    },
    search_read: {
      responseCode: '10',
      request: { domain, fields: ['display_name'], limit: 20 },
    },
    unlink: {
      responseCode: 'true',
      request: { ids: [] },
    },
    write: {
      responseCode: 'true',
      request: { ids: [0], vals: { display_name: 'Dope New Name' } },
    },
    name_search: {
      request: { domain },
      responseCode:
        '[\n    [\n        1,\n        "Record 1 Name"\n    ],\n    [\n        2,\n        "Record 2 Name"\n    ]\n]',
    },
    read_group: {
      name: 'read_group',
      request: { fields: ['id', 'display_name', 'write_date'], groupby: 'write_date', domain },
    },
  };
}

export interface DocMethodParameter {
  default?: unknown;
  type?: string;
  annotation?: string;
}

/** Port of getParameterDefaultValue: a plausible example value for a parameter. */
export function getParameterDefaultValue(name: string, parameter: DocMethodParameter): unknown {
  const type = parameter.type ?? '';
  const annotation = parameter.annotation ?? '';
  if ('default' in parameter) {
    return parameter.default;
  }
  if (/\bdomaintype\b/i.test(type)) {
    return [['display_name', 'ilike', 'a%']];
  }
  if (/\bstr\b/i.test(type)) {
    return '';
  }
  if (/\bint|float|complex\b/i.test(type)) {
    return 0;
  }
  if (/\bbool\b/i.test(type)) {
    return false;
  }
  if (/args/i.test(name) || /\b(list|sequence|collection|tuple|range|set)\b/i.test(annotation)) {
    return [];
  }
  if (/\b(dict|ValuesType)\b/i.test(annotation)) {
    return {};
  }
  return '';
}
