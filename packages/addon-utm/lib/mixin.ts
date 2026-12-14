// Pure ports of the utm.mixin decisions.
// Source: odoo-old/addons/utm/models/utm_mixin.py
//   default_get              :40-72
//   tracking_fields          :74-87
//   _tracking_models         :89-95
//   find_or_create_record    :97-113
//   _find_or_create_record   :115-130
//   _utm_ref                 :209-236
//   SELF_REQUIRED_UTM_REF    :238-255
// Searches, creates, sudo, ir.model.data writes and cookies stay in the caller;
// the functions return the values or the plan the caller would execute.

export interface TrackingField {
  /** URL parameter saved by ir_http (ir_http.py:14-21). */
  readonly urlParameter: string;
  /** Field on utm.mixin. */
  readonly fieldName: string;
  /** Cookie name holding the last dispatched value. */
  readonly cookieName: string;
}

/** `tracking_fields` (utm_mixin.py:74-87), in source order. */
export const TRACKING_FIELDS: readonly TrackingField[] = [
  { urlParameter: 'utm_campaign', fieldName: 'campaign_id', cookieName: 'odoo_utm_campaign' },
  { urlParameter: 'utm_source', fieldName: 'source_id', cookieName: 'odoo_utm_source' },
  { urlParameter: 'utm_medium', fieldName: 'medium_id', cookieName: 'odoo_utm_medium' },
  { urlParameter: 'utm_reference', fieldName: 'utm_reference', cookieName: 'odoo_utm_reference' },
];

/** A copy of `tracking_fields` (utm_mixin.py:74-87). */
export function trackingFields(): TrackingField[] {
  return TRACKING_FIELDS.map((field) => ({ ...field }));
}

export interface FieldMetadata {
  readonly type: string;
  readonly comodelName?: string;
}

/**
 * `_tracking_models` (utm_mixin.py:89-95): the comodels of the tracking fields
 * that are many2one fields on the mixin's registry.
 */
export function trackingModels(
  fieldMetadata: Readonly<Record<string, FieldMetadata>>,
): Set<string> {
  const fieldNames = new Set(TRACKING_FIELDS.map((field) => field.fieldName));
  const models = new Set<string>();
  for (const fieldName of fieldNames) {
    const field = fieldMetadata[fieldName];
    if (field && field.type === 'many2one' && field.comodelName) {
      models.add(field.comodelName);
    }
  }
  return models;
}

/** `SELF_REQUIRED_UTM_REF` (utm_mixin.py:238-255): xml id to (label, model). */
export const SELF_REQUIRED_UTM_REF: Readonly<Record<string, readonly [string, string]>> = {
  'utm.utm_medium_direct': ['Direct', 'utm.medium'],
  'utm.utm_medium_email': ['Email', 'utm.medium'],
  'utm.utm_medium_messaging': ['Messaging', 'utm.medium'],
  'utm.utm_medium_social_media': ['Social Media', 'utm.medium'],
  'utm.utm_medium_website': ['Website', 'utm.medium'],
  'utm.utm_source_facebook': ['Facebook', 'utm.source'],
  'utm.utm_source_instagram': ['Instagram', 'utm.source'],
  'utm.utm_source_linkedin': ['LinkedIn', 'utm.source'],
  'utm.utm_source_livechat': ['Livechat', 'utm.source'],
  'utm.utm_source_mailing': ['Mass Mailing', 'utm.source'],
  'utm.utm_source_referral': ['Referral', 'utm.source'],
  'utm.utm_source_survey': ['Survey', 'utm.source'],
  'utm.utm_source_twitter': ['X', 'utm.source'],
  'utm.utm_source_youtube': ['YouTube', 'utm.source'],
};

/** The protected xml ids of one model, used by the unlink checks. */
export function protectedUtmRefs(
  model: string,
  refs: Readonly<Record<string, readonly [string, string]>> = SELF_REQUIRED_UTM_REF,
): string[] {
  return Object.keys(refs).filter((xmlId) => refs[xmlId][1] === model);
}

export interface FindOrCreateRecordPlan {
  /** The exact-ilike search term, or null when Odoo skips the search. */
  readonly searchName: string | null;
  readonly createValues: {
    readonly name: string;
    readonly is_auto_campaign?: true;
  };
}

/**
 * `_find_or_create_record` (utm_mixin.py:115-130) after the ORM: strip the
 * name, search `name =ilike` with archived records included, and create with
 * `is_auto_campaign` when the model has that field. The caller executes the
 * search and create. An empty cleaned name leaves Odoo's `record` unbound and
 * raises before the create; here it plans the create with the empty name.
 */
export function planFindOrCreateRecord(
  name: string,
  hasAutoCampaignField: boolean,
): FindOrCreateRecordPlan {
  const cleanedName = name.trim();
  const createValues: { name: string; is_auto_campaign?: true } = { name: cleanedName };
  if (hasAutoCampaignField) {
    createValues.is_auto_campaign = true;
  }
  return {
    searchName: cleanedName || null,
    createValues,
  };
}

export interface FindOrCreateOptions {
  readonly trackingModels: ReadonlySet<string>;
  readonly hasAutoCampaignField: boolean;
  /** `_rec_name` of the target model, for the non-tracking create. */
  readonly recName: string;
}

export type FindOrCreatePlan =
  | ({ readonly kind: 'find-or-create' } & FindOrCreateRecordPlan)
  | {
      readonly kind: 'create';
      readonly createValues: Readonly<Record<string, string>>;
    };

/**
 * `find_or_create_record` (utm_mixin.py:97-113): tracked models go through
 * `_find_or_create_record`; any other model is created with its `_rec_name`.
 * The returned id and display name are the caller's.
 */
export function planFindOrCreate(
  modelName: string,
  name: string,
  options: FindOrCreateOptions,
): FindOrCreatePlan {
  if (options.trackingModels.has(modelName)) {
    return {
      kind: 'find-or-create',
      ...planFindOrCreateRecord(name, options.hasAutoCampaignField),
    };
  }
  return { kind: 'create', createValues: { [options.recName]: name } };
}

export interface UtmRefRecord {
  readonly id: number;
  readonly name: string;
}

export type UtmRefPlan =
  | { readonly kind: 'existing'; readonly record: UtmRefRecord }
  | { readonly kind: 'missing' }
  | { readonly kind: 'malformed'; readonly xmlId: string }
  | {
      readonly kind: 'create';
      readonly module: string;
      readonly xmlName: string;
      readonly label: string;
      readonly model: string;
      readonly recordValues: Readonly<Record<string, string>>;
      /** ir.model.data values; `res_id` is the id of the created record. */
      readonly dataValues: {
        readonly name: string;
        readonly module: string;
        readonly model: string;
      };
    };

/**
 * `_utm_ref` (utm_mixin.py:209-236): return the existing record, nothing for
 * an unprotected missing xml id, or the plan that creates the record and its
 * ir.model.data entry. A malformed protected xml id is reported instead of
 * raising Odoo's ValueError. `existing` is `env.ref(xml_id, raise_if_not_found=False)`.
 */
export function planUtmRef(
  xmlId: string,
  existing: UtmRefRecord | null,
  refs: Readonly<Record<string, readonly [string, string]>> = SELF_REQUIRED_UTM_REF,
): UtmRefPlan {
  if (existing) {
    return { kind: 'existing', record: existing };
  }
  const definition = refs[xmlId];
  if (!definition) {
    return { kind: 'missing' };
  }
  const parts = xmlId.split('.');
  if (parts.length !== 2) {
    return { kind: 'malformed', xmlId };
  }
  const [module, xmlName] = parts;
  const [label, model] = definition;
  return {
    kind: 'create',
    module,
    xmlName,
    label,
    model,
    recordValues: { name: label },
    dataValues: { name: xmlName, module, model },
  };
}

export interface UtmDefaultsInput {
  /** The `fields` argument of default_get. */
  readonly fields: readonly string[];
  readonly cookies: Readonly<Record<string, string | undefined>>;
  readonly fieldMetadata: Readonly<Record<string, FieldMetadata>>;
  readonly isSuperuser: boolean;
  /** `env.user.has_group('sales_team.group_sale_salesman')`. */
  readonly isSalesman: boolean;
  /** `_find_or_create_record(comodel, value).id`, supplied by the caller. */
  readonly resolveMany2one: (comodelName: string, value: string) => number | false;
  /** Whether the reference's model is in the registry and the record exists. */
  readonly referenceExists: (model: string, id: number) => boolean;
}

export type UtmDefaultValues = Record<string, string | number>;

/**
 * `default_get` (utm_mixin.py:40-72): non-superuser salesmen get no UTM
 * defaults; otherwise a cookie fills each requested tracking field, a
 * many2one cookie string is resolved to an id, and a reference cookie is kept
 * only when it is `model,id` with an existing record.
 *
 * Odoo's `int(res_id)` raises ValueError for a non-numeric id; this port
 * voids the reference instead, following the method's stated sanitization.
 */
export function planUtmDefaults(input: UtmDefaultsInput): UtmDefaultValues {
  const values: UtmDefaultValues = {};
  if (!input.isSuperuser && input.isSalesman) {
    return values;
  }

  for (const { fieldName, cookieName } of TRACKING_FIELDS) {
    if (!input.fields.includes(fieldName)) {
      continue;
    }
    const field = input.fieldMetadata[fieldName];
    if (!field) {
      continue;
    }
    const cookie = input.cookies[cookieName];
    let value: string | number | false = cookie === undefined ? false : cookie;
    if (field.type === 'many2one' && typeof value === 'string' && value) {
      value = input.resolveMany2one(field.comodelName ?? '', value);
    } else if (field.type === 'reference' && typeof value === 'string' && value) {
      const parts = value.split(',');
      const id = parts.length === 2 ? parseInteger(parts[1]) : null;
      if (id === null || !input.referenceExists(parts[0], id)) {
        value = false;
      }
    }
    if (value) {
      values[fieldName] = value;
    }
  }
  return values;
}

/** Python `int()` for a plain decimal string, or null when it would raise. */
function parseInteger(value: string): number | null {
  const trimmed = value.trim();
  if (!/^[+-]?[0-9]+$/.test(trimmed)) {
    return null;
  }
  return Number(trimmed);
}
