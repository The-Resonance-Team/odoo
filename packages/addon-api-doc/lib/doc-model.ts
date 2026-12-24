// Port of Odoo 20 api_doc's static/src/components/doc_model.js and
// doc_method.js pure helpers: field type decoration, module collection,
// method ordering and the example request body.
import { type LocaleCompare, createLocaleCompare } from './model-search';
import { type DocMethodParameter, getParameterDefaultValue } from './model-utils';
import { TABLE_TYPES } from './doc-table';

export const TYPE_COLORS: Readonly<Record<string, readonly string[]>> = {
  'text-success': ['integer', 'char', 'boolean', 'selection', 'float'],
  'text-info': ['html', 'datetime', 'date', 'binary'],
  'text-warning': ['many2one', 'many2many', 'one2many', 'many2one_reference'],
};

/** Port of getTypeColor; an unlisted type has no color. */
export function getTypeColor(type: string): string | undefined {
  for (const key in TYPE_COLORS) {
    if (TYPE_COLORS[key].includes(type)) {
      return key;
    }
  }
  return undefined;
}

export interface DocFieldData {
  name?: string;
  type: string;
  string?: string;
  required?: boolean;
  relation?: string;
  selection?: unknown;
  help?: string;
  module?: string;
}

export interface FieldTypeData {
  type: string;
  value: unknown;
  class?: string;
  subData?: { headers: string[]; items: unknown };
  relation?: string;
}

/** Port of getTypeData: a code cell, a selection sub-table and the relation. */
export function getTypeData(fieldData: DocFieldData): FieldTypeData {
  const data: FieldTypeData = {
    type: TABLE_TYPES.Code,
    value: fieldData.type,
    class: getTypeColor(fieldData.type),
  };
  if (fieldData.type === 'selection') {
    data.subData = { headers: ['Value', 'Label'], items: fieldData.selection };
  }
  if (fieldData.relation) {
    data.relation = fieldData.relation;
  }
  return data;
}

/** Port of updateModules: unique modules, "core" first, then locale order. */
export function collectDocModules(
  fields: Record<string, { module?: string }>,
  methods: Record<string, { module?: string }>,
  compare: LocaleCompare = createLocaleCompare(),
): string[] {
  const modules = new Set<string>();
  for (const field of Object.values(fields)) {
    if (field.module) {
      modules.add(field.module);
    }
  }
  for (const method of Object.values(methods)) {
    if (method.module) {
      modules.add(method.module);
    }
  }
  return [...modules].sort((a, b) => (a === 'core' ? -1 : b === 'core' ? 1 : compare(a, b)));
}

/** The CRUD methods Odoo pins to the top of the method list, in this order. */
export const CRUD_METHOD_ORDER = [
  'search_read',
  'search',
  'read',
  'create',
  'write',
  'unlink',
] as const;

/** Port of the updateMethods comparator. */
export function compareDocMethods(
  a: string,
  b: string,
  compare: LocaleCompare = createLocaleCompare(),
): number {
  const order: readonly string[] = CRUD_METHOD_ORDER;
  const aIndex = order.indexOf(a);
  const bIndex = order.indexOf(b);
  if (aIndex >= 0 && bIndex >= 0) {
    return aIndex - bIndex;
  }
  if (aIndex >= 0) {
    return -1;
  }
  if (bIndex >= 0) {
    return 1;
  }
  return compare(a, b);
}

/** Port of the method list sort in updateMethods. */
export function sortDocMethods(
  methodNames: readonly string[],
  compare: LocaleCompare = createLocaleCompare(),
): string[] {
  return [...methodNames].sort((a, b) => compareDocMethods(a, b, compare));
}

export interface RequestableMethod {
  api?: readonly string[];
  parameters?: Record<string, DocMethodParameter>;
}

/** Port of DocMethod.request: ids for record methods, then one example per parameter. */
export function buildMethodRequest(method: RequestableMethod): Record<string, unknown> {
  const request: Record<string, unknown> = { ids: [], context: {} };
  if (method.api) {
    delete request.ids;
  }
  const parameters = method.parameters ?? {};
  for (const paramName in parameters) {
    request[paramName] = getParameterDefaultValue(paramName, parameters[paramName]);
  }
  return request;
}

/** Port of DocMethod.getDefaultValue: string defaults are quoted, absent ones are "-". */
export function displayParameterDefault(parameter: DocMethodParameter): unknown {
  if ('default' in parameter) {
    return typeof parameter.default === 'string' ? `"${parameter.default}"` : parameter.default;
  }
  return '-';
}
