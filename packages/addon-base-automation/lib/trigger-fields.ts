// Pure ports of the trigger-dependent computes of Odoo 20 base_automation
// (base_automation.py, pinned 67611077d3ee):
//   _compute_trg_date_id                  :323-328
//   _compute_trg_selection_field_id       :357-359
//   _compute_trg_field_ref                :361-363
//   _compute_trg_field_ref_model_name     :365-379
//   _compute_previous_domain              :381-383
//   _compute_filter_pre_domain            :386-392
//   _compute_filter_domain                :394-422
//   _compute_on_change_field_ids          :424-427
//   _compute_trigger_field_ids            :429-432
//   _compute_trigger                    :434-436
//   _onchange_trigger                     :438-446
//   _get_trigger_specific_field           :550-578
// These functions take plain values; the field search and the writes are the
// ORM caller's.

import type { Domain } from './domain';
import { isTimeTrigger, type AutomationTrigger } from './triggers';

export interface TriggerFieldCriteria {
  /** ir.model.fields.ttype conditions, when the trigger restricts the type. */
  readonly ttypes?: readonly string[];
  /** ir.model.fields.relation condition, when the trigger restricts it. */
  readonly relation?: string;
  /** Accepted field names (the standard one and its Studio variant). */
  readonly names?: readonly string[];
}

export type TriggerFieldSelector =
  /** on_create_or_write returns False: no specific field at all. */
  | { readonly kind: 'none' }
  /** The default branch returns an empty recordset (any field matches). */
  | { readonly kind: 'any' }
  | { readonly kind: 'search'; readonly criteria: TriggerFieldCriteria };

/**
 * _get_trigger_specific_field (:550-578): the field that a trigger watches.
 * The returned search criteria are combined with model_id = the rule model
 * and searched with limit=1 by the caller.
 */
export function triggerFieldSelector(trigger: AutomationTrigger): TriggerFieldSelector {
  switch (trigger) {
    case 'on_create_or_write':
      return { kind: 'none' };
    case 'on_stage_set':
      return {
        kind: 'search',
        criteria: { ttypes: ['many2one'], names: ['stage_id', 'x_studio_stage_id'] },
      };
    case 'on_tag_set':
      return {
        kind: 'search',
        criteria: { ttypes: ['many2many'], names: ['tag_ids', 'x_studio_tag_ids'] },
      };
    case 'on_priority_set':
      return {
        kind: 'search',
        criteria: { ttypes: ['selection'], names: ['priority', 'x_studio_priority'] },
      };
    case 'on_state_set':
      return {
        kind: 'search',
        criteria: { ttypes: ['selection'], names: ['state', 'x_studio_state'] },
      };
    case 'on_user_set':
      return {
        kind: 'search',
        criteria: {
          relation: 'res.users',
          ttypes: ['many2one', 'many2many'],
          names: ['user_id', 'user_ids', 'x_studio_user_id', 'x_studio_user_ids'],
        },
      };
    case 'on_archive':
    case 'on_unarchive':
      return { kind: 'search', criteria: { ttypes: ['boolean'], names: ['active', 'x_active'] } };
    case 'on_time_created':
      return { kind: 'search', criteria: { ttypes: ['datetime'], names: ['create_date'] } };
    case 'on_time_updated':
      return { kind: 'search', criteria: { ttypes: ['datetime'], names: ['write_date'] } };
    default:
      return { kind: 'any' };
  }
}

export interface FilterDomainInput {
  readonly trigger: AutomationTrigger;
  /** The specific field found for the trigger, or false when none matched. */
  readonly fieldName: string | false;
  /** trg_selection_field_id.value (on_state_set / on_priority_set). */
  readonly selectionValue: string | false;
  /** trg_field_ref (on_stage_set / on_tag_set). */
  readonly fieldRef: number | false;
}

/**
 * _compute_filter_domain (:394-422): the trigger's own postcondition domain.
 * A missing specific field resets the domain to False, including the triggers
 * whose selector is the empty-recordset default (on_create, on_write,
 * on_unlink, on_change, on_webhook): an empty recordset is falsy in Odoo.
 * Returns undefined only for a trigger that has a field but no match case,
 * where Odoo leaves the field unassigned; no shipped trigger does that.
 */
export function computeFilterDomain(input: FilterDomainInput): Domain | false | undefined {
  if (!input.fieldName) {
    return false;
  }
  const field = input.fieldName;
  switch (input.trigger) {
    case 'on_state_set':
    case 'on_priority_set':
      return input.selectionValue ? [[field, '=', input.selectionValue]] : false;
    case 'on_stage_set':
      return input.fieldRef ? [[field, '=', input.fieldRef]] : false;
    case 'on_tag_set':
      return input.fieldRef ? [[field, 'in', [input.fieldRef]]] : false;
    case 'on_user_set':
      return [[field, '!=', false]];
    case 'on_archive':
      return [[field, '=', false]];
    case 'on_unarchive':
      return [[field, '=', true]];
    default:
      return undefined;
  }
}

export interface FilterPreDomainInput {
  readonly trigger: AutomationTrigger;
  readonly fieldName: string | false;
  readonly fieldRef: number | false;
}

/**
 * _compute_filter_pre_domain (:386-392): only on_tag_set has a precondition:
 * the tag must not already be present before the update. When no tag field was
 * found the leaf keeps Odoo's False field name.
 */
export function computeFilterPreDomain(input: FilterPreDomainInput): Domain | false {
  if (input.trigger !== 'on_tag_set') {
    return false;
  }
  return input.fieldRef ? [[input.fieldName, 'not in', [input.fieldRef]]] : false;
}

export interface FieldRefModelNameInput {
  readonly trigger: AutomationTrigger;
  /** trg_field_ref; False means unset (an empty recordset is not False). */
  readonly fieldRef: number | false;
  /** The specific field's relation, or false when the field is empty. */
  readonly relation: string | false;
}

/**
 * _compute_trg_field_ref_model_name (:365-379): on_stage_set and on_tag_set
 * with a set reference expose the relation of their specific field.
 */
export function computeTrgFieldRefModelName(input: FieldRefModelNameInput): string | false {
  const computes =
    (input.trigger === 'on_stage_set' || input.trigger === 'on_tag_set') &&
    input.fieldRef !== false;
  if (!computes) {
    return false;
  }
  return input.relation || false;
}

/**
 * _compute_trg_date_id (:323-328): non-time triggers reset the date field;
 * time triggers take their specific field (create_date for on_time_created,
 * write_date for on_time_updated, the searched date/datetime for on_time).
 */
export function computeTrgDateId(
  trigger: AutomationTrigger,
  specificFieldId: number | false,
): number | false {
  return isTimeTrigger(trigger) ? specificFieldId || false : false;
}

/** _compute_trg_selection_field_id (:357-359): always reset on trigger change. */
export function computeTrgSelectionFieldId(): false {
  return false;
}

/** _compute_trg_field_ref (:361-363): always reset on trigger change. */
export function computeTrgFieldRef(): false {
  return false;
}

/** _compute_trigger (:434-436): changing the model resets the trigger. */
export function computeTrigger(): false {
  return false;
}

/** _compute_previous_domain (:381-383): a backup of filter_domain for onchanges. */
export function previousDomain(filterDomain: Domain | false): Domain | false {
  return filterDomain;
}

/**
 * _compute_on_change_field_ids (:424-427): only on_change keeps watched fields;
 * every other trigger clears them.
 */
export function computeOnChangeFieldIds(
  trigger: AutomationTrigger,
  fieldIds: readonly number[],
): readonly number[] {
  return trigger === 'on_change' ? fieldIds : [];
}

/**
 * _compute_trigger_field_ids (:429-432 via _onchange_trigger :438-446):
 * on_create_or_write is skipped entirely (undefined means unchanged); time
 * triggers clear the watched fields; the other triggers watch their specific
 * field.
 */
export function computeTriggerFieldIds(
  trigger: AutomationTrigger,
  specificFieldId: number | false,
): readonly number[] | undefined {
  if (trigger === 'on_create_or_write') {
    return undefined;
  }
  if (isTimeTrigger(trigger)) {
    return [];
  }
  return specificFieldId ? [specificFieldId] : [];
}

/**
 * _onchange_trigger (:438-446): the user changing the trigger always assigns
 * the watched fields, so on_create_or_write and the time triggers clear them.
 */
export function onchangeTriggerFieldIds(
  trigger: AutomationTrigger,
  specificFieldId: number | false,
): readonly number[] {
  if (isTimeTrigger(trigger)) {
    return [];
  }
  return specificFieldId ? [specificFieldId] : [];
}
