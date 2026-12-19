// Reference resolution for relational fields: external id, database id or
// name matching, and the many2one/many2many converters around it.

import { formatImportError, formatPercent, ImportWarning } from './import-error';
import { pythonInt, strToBoolean } from './fields-values';

/**
 * Subfields that reference another record: display name, external id,
 * database id. Odoo keys the display name with Python None; the rewrite uses
 * the empty string, which no Odoo field is named.
 */
export const DISPLAY_NAME_SUBFIELD = '';
export const REFERENCING_FIELDS: ReadonlySet<string> = new Set([
  DISPLAY_NAME_SUBFIELD,
  'id',
  '.id',
]);

export function onlyRefFields(record: Readonly<Record<string, unknown>>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(record).filter(([key]) => REFERENCING_FIELDS.has(key)));
}

export function excludeRefFields(
  record: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  return Object.fromEntries(Object.entries(record).filter(([key]) => !REFERENCING_FIELDS.has(key)));
}

/**
 * Returns the only referencing subfield of a record, raising when other
 * subfields are present or several references are given. The ambiguous
 * message keeps Odoo's unformatted placeholder.
 *
 * Odoo 20 source: odoo/addons/base/models/ir_fields.py:634-656.
 */
export function referencingSubfield(
  record: Readonly<Record<string, unknown>>,
): [string | null, ImportWarning[]] {
  const fieldset = Object.keys(record);
  if (fieldset.some((field) => !REFERENCING_FIELDS.has(field))) {
    throw new Error('Can not create Many-To-One records indirectly, import the field separately');
  }
  if (fieldset.length > 1) {
    throw new Error(
      "Ambiguous specification for field '%(field)s', only provide one of name, external id or database id",
    );
  }
  if (!fieldset.length) throw new Error('not enough values to unpack (expected 1, got 0)');
  const [subfield] = fieldset;
  return [subfield === DISPLAY_NAME_SUBFIELD ? null : subfield, []];
}

/**
 * Rebuilds the field path of an error from the parent hierarchy and the shape
 * of the imported value (a list of sub-records names the deepest field).
 *
 * Odoo 20 source: ir_fields.py:60-95.
 */
export function getImportFieldPath(
  field: string,
  value: unknown,
  parentFieldsHierarchy: readonly string[] = [],
): string[] {
  const fieldPath = [...parentFieldsHierarchy, field];
  let fieldPathValue = value;
  while (Array.isArray(fieldPathValue)) {
    const first = fieldPathValue[0] as Record<string, unknown>;
    const key = Object.keys(first)[0];
    if (key) fieldPath.push(key);
    fieldPathValue = first[key];
  }
  return fieldPath;
}

export interface DbIdForDeps {
  /** Whether the record exists (`RelatedModel.browse(id).exists()`). */
  modelRecordExists?: (modelName: string, id: number) => boolean;
  /** Resolves an external id to a record id of the model, or null. */
  xmlidToRecordId?: (xmlid: string, modelName: string) => number | null | undefined;
  /** `name_search(name, operator='=')`: [id, display name] pairs, best first. */
  nameSearch?: (modelName: string, name: string) => readonly (readonly [number, string])[];
  /** `name_create`: creates a record from its name alone. */
  nameCreate?: (modelName: string, name: string) => readonly [number, string];
  /** Rollback of the current savepoint, after a failed name_create. */
  rollback?: () => void;
  /** Forces pending creations before a lookup (`flush`). */
  onFlush?: (options: { xmlId?: string; model?: string }) => void;
  /** `RelatedModel._description`, used in the name_create error. */
  modelDescription?: (modelName: string) => string;
  flushAll?: () => void;
  importCurrentModule?: string;
  parentFieldsHierarchy?: readonly string[];
  importFile?: boolean;
  importSetEmptyFields?: readonly string[];
  importSkipRecords?: readonly string[];
  nameCreateEnabledFields?: Readonly<Record<string, boolean>>;
  booleanTranslations?: (source: string) => readonly string[];
}

function emptyAction(): Record<string, unknown> {
  return {
    name: 'Possible Values',
    type: 'ir.actions.act_window',
    target: 'new',
    view_mode: 'list,form',
    views: [
      [false, 'list'],
      [false, 'form'],
    ],
    context: { create: false },
    help: 'See all possible values',
  };
}

/**
 * Finds the database id referenced by `value` in the referencing subfield of
 * a relational field: database id, external id or name search. Returns false
 * for an empty reference, null when nothing matched.
 *
 * Odoo 20 source: odoo/addons/base/models/ir_fields.py:491-607.
 */
export function dbIdFor(
  fieldName: string,
  comodelName: string,
  subfield: string | null,
  value: string,
  deps: DbIdForDeps = {},
): [number | false | null, ImportWarning[]] {
  let id: number | null = null;
  const warnings: ImportWarning[] = [];
  let errorMessage = '';
  const action = emptyAction();
  if (subfield === null) action.res_model = comodelName;
  else if (subfield === 'id' || subfield === '.id') {
    action.res_model = 'ir.model.data';
    action.domain = [['model', '=', comodelName]];
  }
  const toBoolean = () =>
    strToBoolean(fieldName, value, { booleanTranslations: deps.booleanTranslations })[0];

  if (subfield === '.id') {
    if (typeof value === 'string' && !toBoolean()) return [false, warnings];
    const tentativeId = pythonInt(String(value));
    if (tentativeId === null) {
      throw formatImportError("Invalid database id '%s' for the field '%%(field)s'", value, {
        moreinfo: action,
      });
    }
    if (deps.modelRecordExists?.(comodelName, tentativeId)) id = tentativeId;
  } else if (subfield === 'id') {
    if (!toBoolean()) return [false, warnings];
    const xmlid = value.includes('.') ? value : `${deps.importCurrentModule ?? ''}.${value}`;
    deps.onFlush?.({ xmlId: xmlid });
    id = deps.xmlidToRecordId?.(xmlid, comodelName) ?? null;
  } else if (subfield === null) {
    if (value === '') return [false, warnings];
    deps.onFlush?.({ model: comodelName });
    const ids = deps.nameSearch?.(comodelName, value) ?? [];
    if (ids.length) {
      if (ids.length > 1) {
        warnings.push(
          new ImportWarning(
            formatPercent(
              'Found multiple matches for value "%(value)s" in field "%%(field)s" (%(match_count)s matches)',
              { value: value.replaceAll('%', '%%'), match_count: ids.length },
            ),
          ),
        );
      }
      id = ids[0][0];
    } else if (deps.nameCreateEnabledFields?.[fieldName]) {
      try {
        const created = deps.nameCreate?.(comodelName, value);
        if (created) id = created[0];
        deps.flushAll?.();
      } catch {
        deps.rollback?.();
        const description = deps.modelDescription?.(comodelName) ?? comodelName;
        errorMessage = `Cannot create new '${description}' records from their name alone. Please create those records manually and try importing again.`;
      }
    }
  } else {
    throw formatImportError('Unknown sub-field “%s”', subfield);
  }

  let setEmpty = false;
  let skipRecord = false;
  if (deps.importFile) {
    const fieldPath = [...(deps.parentFieldsHierarchy ?? []), fieldName].join('/');
    setEmpty = (deps.importSetEmptyFields ?? []).includes(fieldPath);
    skipRecord = (deps.importSkipRecords ?? []).includes(fieldPath);
  }
  const fieldType = subfield === '.id' ? 'database id' : subfield === 'id' ? 'external id' : 'name';
  if (id === null && !setEmpty && !skipRecord) {
    const message = errorMessage
      ? "No matching record found for %(field_type)s '%(value)s' in field '%%(field)s' and the following error was encountered when we attempted to create one: %(error_message)s"
      : "No matching record found for %(field_type)s '%(value)s' in field '%%(field)s'";
    const errorInfo: Record<string, unknown> = { moreinfo: action };
    if (deps.importFile) {
      errorInfo.value = typeof value === 'string' ? value.slice(0, 50) : value;
      errorInfo.field_type =
        subfield === '.id' ? 'database id' : subfield === 'id' ? 'external id' : 'name';
      if (errorMessage) errorInfo.error_message = errorMessage;
    }
    throw formatImportError(
      message,
      {
        field_type: fieldType,
        value,
        error_message: errorMessage,
      },
      errorInfo,
    );
  }
  return [id, warnings];
}

/**
 * Converts one many2one record: a single reference dict is resolved through
 * dbIdFor. Odoo unpacks exactly one record.
 *
 * Odoo 20 source: ir_fields.py:658-666.
 */
export function strToMany2One(
  fieldName: string,
  comodelName: string,
  values: readonly Readonly<Record<string, string>>[],
  resolveId: (
    subfield: string | null,
    reference: string,
  ) => readonly [number | false | null, ImportWarning[]],
): [number | false | null, ImportWarning[]] {
  if (values.length !== 1) throw new Error(`too many values to unpack (expected 1)`);
  const record = values[0];
  const [subfield, w1] = referencingSubfield(record);
  const [id, w2] = resolveId(subfield, record[subfield ?? DISPLAY_NAME_SUBFIELD]);
  return [id, [...w1, ...w2]];
}

/** Odoo 20 source: ir_fields.py:668-670. */
export function strToMany2OneReference(fieldName: string, value: string): [number, []] {
  const parsed = pythonInt(value);
  if (parsed === null) {
    throw formatImportError("'%s' does not seem to be an integer for field '%%(field)s'", value);
  }
  return [parsed, []];
}

export type X2ManyCommand =
  | readonly [4, number | false | null, 0]
  | readonly [6, 0, readonly (number | false | null)[]];

export interface StrToMany2ManyOptions {
  importSetEmptyFields?: readonly string[];
  importSkipRecords?: readonly string[];
  /** When set, link commands are returned instead of one set command. */
  updateMany2many?: boolean;
}

/**
 * Converts one many2many record: the reference list is split on commas and
 * each reference resolved. Unresolved references are dropped or skip the
 * record depending on the import options, then a set (or link) command is
 * returned.
 *
 * Odoo 20 source: ir_fields.py:672-692.
 */
export function strToMany2Many(
  fieldName: string,
  values: readonly Readonly<Record<string, string>>[],
  resolveId: (
    subfield: string | null,
    reference: string,
  ) => readonly [number | false | null, ImportWarning[]],
  options: StrToMany2ManyOptions = {},
): [X2ManyCommand[] | null, ImportWarning[]] {
  if (values.length !== 1) throw new Error('too many values to unpack (expected 1)');
  const record = values[0];
  const [subfield, warnings] = referencingSubfield(record);
  let ids: (number | false | null)[] = [];
  for (const reference of record[subfield ?? DISPLAY_NAME_SUBFIELD].split(',')) {
    const [id, subWarnings] = resolveId(subfield, reference);
    ids.push(id);
    warnings.push(...subWarnings);
  }
  if ((options.importSetEmptyFields ?? []).includes(fieldName) && ids.some((id) => id === null)) {
    ids = ids.filter((id) => id);
  } else if (
    (options.importSkipRecords ?? []).includes(fieldName) &&
    ids.some((id) => id === null)
  ) {
    return [null, warnings];
  }
  if (options.updateMany2many) return [ids.map((id) => [4, id, 0] as const), warnings];
  return [[[6, 0, ids] as const], warnings];
}
