// Pure ports of the resource.mixin create and copy resource values.
// Source: odoo-old/addons/resource/models/resource_mixin.py (pinned 67611077d3ee)
//   create                   :29-51
//   _prepare_resource_values :53-63
//   copy_data                :65-80
// Creating, assigning and copying resources is DML and stays in the caller;
// these functions only decide the values.

export interface MixinCreateValues {
  /** `vals['resource_id']`; unset creates a resource. */
  readonly resourceId?: bigint | null;
  /** `vals['tz']`. */
  readonly tz?: string | null;
  /** `vals['company_id']`; absent means the current company (Odoo `.get` default). */
  readonly companyId?: bigint | null;
  /** `vals['resource_calendar_id']`. */
  readonly resourceCalendarId?: bigint | null;
  /** `vals[self._rec_name]`, the resource name. */
  readonly recName?: string | null;
}

export interface MixinResourceValues {
  readonly name: string | null;
  readonly tz?: string;
  readonly companyId?: bigint;
  readonly calendarId?: bigint;
}

/**
 * `_prepare_resource_values` (resource_mixin.py:53-63): the resource name from
 * the mixin's `_rec_name` value; timezone, company and calendar only when set.
 * `companyId` falls back to the current company only when the key is absent,
 * like Python's `dict.get` default.
 */
export function prepareResourceValues(
  values: MixinCreateValues,
  tz: string | null,
  currentCompanyId: bigint | null,
): MixinResourceValues {
  const result: { name: string | null; tz?: string; companyId?: bigint; calendarId?: bigint } = {
    name: values.recName ?? null,
  };
  if (tz) {
    result.tz = tz;
  }
  const companyId = values.companyId === undefined ? currentCompanyId : values.companyId;
  if (companyId) {
    result.companyId = companyId;
  }
  if (values.resourceCalendarId) {
    result.calendarId = values.resourceCalendarId;
  }
  return result;
}

/**
 * The timezone passed to `_prepare_resource_values` (resource_mixin.py:39):
 * `vals.get('tz', False) or companies_tz.get(vals.get('company_id'))`. Python
 * truthiness: an empty string falls back, and a missing company has no tz.
 */
export function resolveMixinTz(
  valuesTz: string | null | undefined,
  companyTz: string | null | undefined,
): string | null {
  return valuesTz || companyTz || null;
}

/**
 * The timezone forwarded for an existing resource without one
 * (resource_mixin.py:42-44): `vals['tz'] = resource.tz`.
 */
export function resolveExistingResourceTz(
  valuesTz: string | null | undefined,
  resourceTz: string | null | undefined,
): string | null {
  return valuesTz || resourceTz || null;
}

export interface MixinCreatePlan {
  /** `resource.resource` create values, in the input order of entries without a resource. */
  readonly resourceValues: readonly MixinResourceValues[];
  /** Indexes in `values` of the entries that get a new resource, in creation order. */
  readonly resourceIndexes: readonly number[];
  /** Copies of the input values; existing-resource entries get the resource timezone. */
  readonly values: readonly MixinCreateValues[];
}

/**
 * The pure part of `create` (resource_mixin.py:29-51): for each entry without
 * a resource, the resource values with `tz` from the values or the company;
 * for an existing resource without `tz`, the resource's timezone is forwarded.
 * Creating the resources and assigning their ids back is DML, done by the
 * caller.
 */
export function planMixinCreate(
  valsList: readonly MixinCreateValues[],
  companiesTz: ReadonlyMap<bigint, string>,
  resourcesTz: ReadonlyMap<bigint, string>,
  currentCompanyId: bigint | null,
): MixinCreatePlan {
  const resourceValues: MixinResourceValues[] = [];
  const resourceIndexes: number[] = [];
  const values: MixinCreateValues[] = [];
  valsList.forEach((vals, index) => {
    const companyTz = vals.companyId != null ? (companiesTz.get(vals.companyId) ?? null) : null;
    if (!vals.resourceId) {
      resourceValues.push(
        prepareResourceValues(vals, resolveMixinTz(vals.tz, companyTz), currentCompanyId),
      );
      resourceIndexes.push(index);
      values.push(vals);
    } else if (!vals.tz) {
      values.push({
        ...vals,
        tz: resolveExistingResourceTz(vals.tz, resourcesTz.get(vals.resourceId)),
      });
    } else {
      values.push(vals);
    }
  });
  return { resourceValues, resourceIndexes, values };
}

export interface ResourceCopyDefaults {
  readonly companyId?: bigint | null;
  readonly calendarId?: bigint | null;
}

/**
 * The resource defaults of `copy_data` (resource_mixin.py:69-73): the mixin's
 * `company_id` is copied to the resource company, `resource_calendar_id` to
 * its calendar. Key presence matters, even for a false value.
 */
export function mapResourceCopyDefaults(defaults: {
  readonly companyId?: bigint | null;
  readonly resourceCalendarId?: bigint | null;
}): ResourceCopyDefaults {
  const result: { companyId?: bigint | null; calendarId?: bigint | null } = {};
  if ('companyId' in defaults) {
    result.companyId = defaults.companyId ?? null;
  }
  if ('resourceCalendarId' in defaults) {
    result.calendarId = defaults.resourceCalendarId ?? null;
  }
  return result;
}

export interface CopiedResource {
  readonly id: bigint;
  readonly companyId: bigint | null;
  readonly calendarId: bigint | null;
}

/**
 * The value mapping of `copy_data` (resource_mixin.py:74-80): each copied
 * resource fills its record's copy values, zipped like Odoo (extra values are
 * left untouched). Values are copied, not mutated.
 */
export function applyCopiedResources(
  valsList: readonly MixinCreateValues[],
  copiedResources: readonly CopiedResource[],
): MixinCreateValues[] {
  return valsList.map((vals, index) => {
    const resource = copiedResources[index];
    if (!resource) {
      return { ...vals };
    }
    return {
      ...vals,
      resourceId: resource.id,
      companyId: resource.companyId,
      resourceCalendarId: resource.calendarId,
    };
  });
}
