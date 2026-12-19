// Pure port of the website form builder model helpers.
// Source: odoo-old/addons/website/static/src/builder/plugins/form/utils.js
// getCustomField :21-41, getQuotesEncodedName :72-90, isFieldRequired :146-157,
// getModelName :512-514, getFormCacheKey :516-531 and getDefaultFieldType
// :617-626. The DOM, the fields_get cache and rendering stay in the caller.

/** Columns read by get_compatible_form_models (website_form.py:162-165). */
export const COMPATIBLE_FORM_MODEL_KEYS = [
  'id',
  'model',
  'name',
  'website_form_label',
  'website_form_key',
] as const;

export interface CompatibleFormModel {
  id: number | bigint;
  model: string;
  name: string;
  website_form_label?: string | null;
  website_form_key?: string | null;
  [attribute: string]: unknown;
}

/**
 * get_compatible_form_models (website_form.py:159-166): restricted website
 * editors get nothing; otherwise only the five read keys survive.
 */
export function getCompatibleFormModels<T extends CompatibleFormModel>(
  models: readonly T[],
  hasRestrictedEditorGroup: boolean,
): Array<Partial<T>> {
  if (!hasRestrictedEditorGroup) {
    return [];
  }
  return models.map((model) => {
    const picked: Partial<T> = {};
    for (const key of COMPATIBLE_FORM_MODEL_KEYS) {
      picked[key as keyof T] = model[key as keyof T];
    }
    return picked;
  });
}

/** The form falls back to mail.mail (utils.js:512-514). */
export const DEFAULT_FORM_MODEL = 'mail.mail';

export interface HiddenInput {
  name: string;
  value: string;
}

export interface FormCacheKey {
  cacheKey: string;
  model: string;
  propertyOrigins: Record<string, string>;
}

/** getModelName (utils.js:512-514). */
export function getModelName(modelName?: string | null): string {
  return modelName || DEFAULT_FORM_MODEL;
}

/**
 * getFormCacheKey (utils.js:516-531): model first, then hidden inputs sorted by
 * name, each name and value joined by '/'. The last value of a repeated name
 * wins in propertyOrigins, like the object assignment in Odoo.
 */
export function getFormCacheKey(
  modelName: string | null | undefined,
  hiddenInputs: readonly HiddenInput[],
): FormCacheKey {
  const model = getModelName(modelName);
  const propertyOrigins: Record<string, string> = {};
  const parts = [model];
  for (const input of [...hiddenInputs].sort((left, right) =>
    left.name.localeCompare(right.name),
  )) {
    parts.push(input.name, input.value);
    propertyOrigins[input.name] = input.value;
  }
  return { cacheKey: parts.join('/'), model, propertyOrigins };
}

export interface CustomFieldRecord {
  id: string;
  display_name: string;
}

export interface CustomField {
  name?: string;
  custom: true;
  type: string;
  records: CustomFieldRecord[];
}

/** getCustomField (utils.js:21-41): three placeholder options for x2many and selection. */
export function getCustomField(type: string, name?: string): CustomField {
  return {
    name,
    custom: true,
    type,
    records: [
      { id: 'Option 1', display_name: 'Option 1' },
      { id: 'Option 2', display_name: 'Option 2' },
      { id: 'Option 3', display_name: 'Option 3' },
    ],
  };
}

/**
 * getQuotesEncodedName (utils.js:72-90): browsers receive a double quote inside
 * an input name as %22, so the client encodes '"' as '&quot;' and the server
 * decodes it back.
 */
export function getQuotesEncodedName(name: string): string {
  return name.replaceAll('"', '&quot;');
}

export interface FieldRequiredClasses {
  /** s_website_form_required */
  required?: boolean;
  /** s_website_form_model_required */
  modelRequired?: boolean;
}

/** isFieldRequired (utils.js:146-157). */
export function isFieldRequired(classes: FieldRequiredClasses): boolean {
  return classes.required === true || classes.modelRequired === true;
}

export interface FieldTypeInfo {
  type: string;
  relation?: string | null;
  records?: readonly unknown[] | null;
}

/**
 * getDefaultFieldType (utils.js:617-626): a single-choice field becomes a
 * dropdown when it has more than five options; every other field keeps its type.
 */
export function getDefaultFieldType(field: FieldTypeInfo): string {
  const isSingleChoice =
    field.type === 'selection' || (field.type === 'many2one' && field.relation !== 'ir.attachment');
  if (isSingleChoice && (field.records?.length ?? 0) > 5) {
    return 'many2one';
  }
  return field.type;
}
