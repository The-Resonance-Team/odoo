// Pure port of the ir.model field decisions of website_form.
// Source: odoo-old/addons/website/models/website_form.py:45-65
// (_get_form_writable_fields) and :68-156 (get_authorized_fields). Searches,
// default_get and env lookups stay in the caller and arrive as plain data or
// callbacks.

/** The subset of a fields_get() description this port reads. */
export interface FieldDescription {
  type: string;
  required?: boolean;
  readonly?: boolean;
  string?: string;
  selection?: unknown;
  relation?: string;
  domain?: unknown;
  definition_record?: string;
  definition_record_field?: string;
  string_in_website_lang?: string;
  _property?: { field: string };
  [attribute: string]: unknown;
}

export type FieldsGet = Record<string, FieldDescription>;

/** odoo.orm.models.MAGIC_COLUMNS (models.py:325-326). */
export const MAGIC_COLUMNS = [
  'id',
  'create_uid',
  'create_date',
  'write_uid',
  'write_date',
] as const;

/** Fields offered for mail.mail whatever the blacklist says (website_form.py:50). */
export const MAIL_MAIL_FORM_FIELDS: ReadonlySet<string> = new Set([
  'email_from',
  'email_to',
  'email_cc',
  'email_bcc',
  'body',
  'reply_to',
  'subject',
]);

export interface PropertyDefinition {
  type: string;
  name?: string;
  comodel?: unknown;
  selection?: unknown;
  tags?: unknown;
  domain?: unknown;
  [attribute: string]: unknown;
}

export interface PropertyExpansionContext {
  /** The model being expanded (model_name in Odoo). */
  modelName: string;
  /** The properties field being expanded. */
  fieldName: string;
  /** Hidden inputs of the submitted form, name to value. */
  propertyOrigins: Readonly<Record<string, string>>;
  /** fields_get of the model, for the definition record relation. */
  fields: FieldsGet;
  /** env[relation].browse(id)[definition_record_field]; the ORM read is the caller's. */
  getDefinitionRecord?: (relation: string, id: number) => Readonly<Record<string, unknown>> | null;
  /** properties.base.definition._get_definition_for_property_field(model, field). */
  getBasePropertyDefinitions?: (
    modelName: string,
    fieldName: string,
  ) => readonly PropertyDefinition[] | null;
  /** Python literal_eval + list(Domain(domain)); null means Odoo's ValueError path. */
  normalizePropertyDomain?: (domain: string) => readonly unknown[] | null;
}

export interface AuthorizedFieldsOptions {
  /** model._inherits values, removed before the loop (website_form.py:88-89). */
  inheritedFields?: Iterable<string>;
  /** Keys of default_get(list(fields_get)); their fields stop being required (:91-94). */
  defaultValues?: Iterable<string>;
  /** The additional_lang fields_get when it differs from the current lang (:78-86). */
  additionalLangFields?: Readonly<Record<string, { string?: string; selection?: unknown }>>;
  /** Magic columns; defaults to MAGIC_COLUMNS. */
  magicColumns?: Iterable<string>;
  /** Hidden form inputs; null (or omitted) skips property expansion, like Odoo's None. */
  propertyOrigins?: Readonly<Record<string, string>> | null;
  property?: Omit<
    PropertyExpansionContext,
    'modelName' | 'fieldName' | 'propertyOrigins' | 'fields'
  >;
}

const REMOVED_TYPES: ReadonlySet<string> = new Set(['many2one_reference', 'json', 'reference']);

/**
 * get_authorized_fields (website_form.py:68-156): the fields offered by the
 * form builder after dropping inherited, magic, readonly and non-form types,
 * unrequiring defaulted fields, attaching the website-language translation and
 * expanding properties into pseudo-fields.
 */
export function getAuthorizedFields(
  modelName: string,
  fieldsGet: FieldsGet,
  options: AuthorizedFieldsOptions = {},
): FieldsGet {
  const inherited = new Set(options.inheritedFields ?? []);
  const defaulted = new Set(options.defaultValues ?? []);
  const magic = new Set(options.magicColumns ?? MAGIC_COLUMNS);
  const translations = options.additionalLangFields ?? {};
  const result: FieldsGet = {};

  for (const [fieldName, description] of Object.entries(fieldsGet)) {
    if (inherited.has(fieldName)) {
      continue;
    }
    const field: FieldDescription = { ...description };
    if (defaulted.has(fieldName)) {
      field.required = false;
    }
    const translation = translations[fieldName];
    if (translation) {
      field.string_in_website_lang = translation.string;
      if (field.selection) {
        field.selection = translation.selection;
      }
    }
    if (typeof field.domain === 'string') {
      // String domains are Python expressions such as
      // "[('product_id', '=', product_id)]"; the form builder cannot evaluate them.
      delete field.domain;
    }
    if (field.readonly || magic.has(fieldName) || REMOVED_TYPES.has(field.type)) {
      continue;
    }
    if (field.type === 'properties') {
      if (options.propertyOrigins !== null && options.propertyOrigins !== undefined) {
        const definitions = resolvePropertyDefinitions(
          modelName,
          fieldName,
          field,
          options.propertyOrigins,
          fieldsGet,
          options.property ?? {},
        );
        for (const definition of definitions) {
          const propertyName = typeof definition.name === 'string' ? definition.name : null;
          if (propertyName === null) {
            // Odoo would store the definition under the None key; a nameless
            // definition is malformed, so the port skips it.
            continue;
          }
          result[propertyName] = definition;
        }
      }
      continue;
    }
    result[fieldName] = field;
  }
  return result;
}

function resolvePropertyDefinitions(
  modelName: string,
  fieldName: string,
  field: FieldDescription,
  propertyOrigins: Readonly<Record<string, string>>,
  fieldsGet: FieldsGet,
  context: Omit<PropertyExpansionContext, 'modelName' | 'fieldName' | 'propertyOrigins' | 'fields'>,
): PropertyDefinition[] {
  const definitionRecord = field.definition_record;
  let definitions: readonly PropertyDefinition[] | null = null;

  if (definitionRecord !== undefined && Object.hasOwn(propertyOrigins, definitionRecord)) {
    const origin = propertyOrigins[definitionRecord];
    // Malformed forms are ignored rather than failing (:119-121).
    if (!/^\d+$/.test(origin)) {
      return [];
    }
    const relation = fieldsGet[definitionRecord]?.relation;
    const definitionRecordField = field.definition_record_field;
    const record =
      relation && definitionRecordField && context.getDefinitionRecord
        ? context.getDefinitionRecord(relation, Number(origin))
        : null;
    const value = record && definitionRecordField ? record[definitionRecordField] : null;
    definitions = Array.isArray(value) ? (value as PropertyDefinition[]) : null;
  } else {
    definitions = context.getBasePropertyDefinitions?.(modelName, fieldName) ?? null;
  }

  const expanded: PropertyDefinition[] = [];
  for (const source of definitions ?? []) {
    const definition: PropertyDefinition = { ...source };
    const incomplete =
      ((definition.type === 'many2one' || definition.type === 'many2many') &&
        !('comodel' in definition)) ||
      (definition.type === 'selection' && !definition.selection) ||
      (definition.type === 'tags' && !definition.tags) ||
      definition.type === 'separator';
    if (incomplete) {
      continue;
    }
    definition._property = { field: fieldName };
    definition.required = false;
    if ('domain' in definition && typeof definition.domain === 'string') {
      const normalized = context.normalizePropertyDomain?.(definition.domain);
      if (normalized === null || normalized === undefined) {
        // literal_eval or Domain() raised ValueError: the property is dropped.
        continue;
      }
      definition.domain = [...normalized];
    }
    expanded.push(definition);
  }
  return expanded;
}

export interface FormWritableFieldsInput {
  modelName: string;
  authorizedFields: FieldsGet;
  /** Names whose website_form_blacklisted is true; the column defaults to true. */
  blacklistedFields?: Iterable<string>;
}

/**
 * _get_form_writable_fields (website_form.py:45-65): keep the authorized
 * fields that are opted into the form builder, directly or through the
 * property pseudo-field they came from. mail.mail ignores the blacklist.
 */
export function getFormWritableFields(input: FormWritableFieldsInput): FieldsGet {
  const included: ReadonlySet<string> =
    input.modelName === 'mail.mail'
      ? MAIL_MAIL_FORM_FIELDS
      : new Set(
          Object.keys(input.authorizedFields).filter(
            (name) => !new Set(input.blacklistedFields ?? []).has(name),
          ),
        );
  return Object.fromEntries(
    Object.entries(input.authorizedFields).filter(
      ([fieldName, field]) =>
        included.has(fieldName) ||
        (field._property !== undefined && included.has(field._property.field)),
    ),
  );
}
