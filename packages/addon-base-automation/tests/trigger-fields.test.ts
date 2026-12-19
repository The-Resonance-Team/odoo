import { describe, expect, test } from 'bun:test';

import {
  computeFilterDomain,
  computeFilterPreDomain,
  computeOnChangeFieldIds,
  computeTrigger,
  computeTriggerFieldIds,
  computeTrgDateId,
  computeTrgFieldRef,
  computeTrgFieldRefModelName,
  computeTrgSelectionFieldId,
  onchangeTriggerFieldIds,
  previousDomain,
  triggerFieldSelector,
} from '../index';

// Odoo 20 source: odoo-old/addons/base_automation/models/base_automation.py.

describe('triggerFieldSelector (_get_trigger_specific_field :550-578)', () => {
  test('on_create_or_write has no specific field and the default is any field', () => {
    expect(triggerFieldSelector('on_create_or_write')).toEqual({ kind: 'none' });
    expect(triggerFieldSelector('on_create')).toEqual({ kind: 'any' });
    expect(triggerFieldSelector('on_webhook')).toEqual({ kind: 'any' });
  });

  test('the trigger field criteria are transcribed per trigger', () => {
    expect(triggerFieldSelector('on_stage_set')).toEqual({
      kind: 'search',
      criteria: { ttypes: ['many2one'], names: ['stage_id', 'x_studio_stage_id'] },
    });
    expect(triggerFieldSelector('on_tag_set')).toEqual({
      kind: 'search',
      criteria: { ttypes: ['many2many'], names: ['tag_ids', 'x_studio_tag_ids'] },
    });
    expect(triggerFieldSelector('on_user_set')).toEqual({
      kind: 'search',
      criteria: {
        relation: 'res.users',
        ttypes: ['many2one', 'many2many'],
        names: ['user_id', 'user_ids', 'x_studio_user_id', 'x_studio_user_ids'],
      },
    });
    expect(triggerFieldSelector('on_time_created')).toEqual({
      kind: 'search',
      criteria: { ttypes: ['datetime'], names: ['create_date'] },
    });
    expect(triggerFieldSelector('on_time_updated')).toEqual({
      kind: 'search',
      criteria: { ttypes: ['datetime'], names: ['write_date'] },
    });
    expect(triggerFieldSelector('on_archive')).toEqual({
      kind: 'search',
      criteria: { ttypes: ['boolean'], names: ['active', 'x_active'] },
    });
  });
});

describe('computeFilterDomain (_compute_filter_domain :394-422)', () => {
  test('a missing specific field resets the domain for every trigger', () => {
    expect(
      computeFilterDomain({
        trigger: 'on_stage_set',
        fieldName: false,
        selectionValue: false,
        fieldRef: false,
      }),
    ).toBe(false);
    expect(
      computeFilterDomain({
        trigger: 'on_create',
        fieldName: false,
        selectionValue: false,
        fieldRef: false,
      }),
    ).toBe(false);
  });

  test('selection triggers use the selection value', () => {
    expect(
      computeFilterDomain({
        trigger: 'on_state_set',
        fieldName: 'state',
        selectionValue: 'done',
        fieldRef: false,
      }),
    ).toEqual([['state', '=', 'done']]);
    expect(
      computeFilterDomain({
        trigger: 'on_priority_set',
        fieldName: 'priority',
        selectionValue: false,
        fieldRef: false,
      }),
    ).toBe(false);
  });

  test('stage and tag triggers use the reference', () => {
    expect(
      computeFilterDomain({
        trigger: 'on_stage_set',
        fieldName: 'stage_id',
        selectionValue: false,
        fieldRef: 5,
      }),
    ).toEqual([['stage_id', '=', 5]]);
    expect(
      computeFilterDomain({
        trigger: 'on_tag_set',
        fieldName: 'tag_ids',
        selectionValue: false,
        fieldRef: 7,
      }),
    ).toEqual([['tag_ids', 'in', [7]]]);
    expect(
      computeFilterDomain({
        trigger: 'on_stage_set',
        fieldName: 'stage_id',
        selectionValue: false,
        fieldRef: false,
      }),
    ).toBe(false);
  });

  test('user, archive and unarchive triggers build fixed leaves', () => {
    const base = { fieldName: 'user_id', selectionValue: false, fieldRef: false } as const;
    expect(computeFilterDomain({ trigger: 'on_user_set', ...base })).toEqual([
      ['user_id', '!=', false],
    ]);
    expect(computeFilterDomain({ trigger: 'on_archive', ...base, fieldName: 'active' })).toEqual([
      ['active', '=', false],
    ]);
    expect(computeFilterDomain({ trigger: 'on_unarchive', ...base, fieldName: 'active' })).toEqual([
      ['active', '=', true],
    ]);
  });

  test('a field without a match case leaves the domain unassigned', () => {
    // No shipped trigger reaches this branch: only on_create_or_write has no
    // field and every other trigger without a case has the empty selector.
    expect(
      computeFilterDomain({
        trigger: 'on_create',
        fieldName: 'name',
        selectionValue: false,
        fieldRef: false,
      }),
    ).toBeUndefined();
  });
});

describe('computeFilterPreDomain (_compute_filter_pre_domain :386-392)', () => {
  test('only on_tag_set has a precondition', () => {
    expect(
      computeFilterPreDomain({ trigger: 'on_tag_set', fieldName: 'tag_ids', fieldRef: 7 }),
    ).toEqual([['tag_ids', 'not in', [7]]]);
    expect(
      computeFilterPreDomain({ trigger: 'on_tag_set', fieldName: 'tag_ids', fieldRef: false }),
    ).toBe(false);
    expect(
      computeFilterPreDomain({ trigger: 'on_stage_set', fieldName: 'stage_id', fieldRef: 7 }),
    ).toBe(false);
  });

  test('no tag field found keeps the False field name of the leaf', () => {
    expect(
      computeFilterPreDomain({ trigger: 'on_tag_set', fieldName: false, fieldRef: 7 }),
    ).toEqual([[false, 'not in', [7]]]);
  });
});

describe('computeTrgFieldRefModelName (:365-379)', () => {
  test('stage and tag references expose the field relation', () => {
    expect(
      computeTrgFieldRefModelName({ trigger: 'on_stage_set', fieldRef: 3, relation: 'crm.stage' }),
    ).toBe('crm.stage');
    expect(
      computeTrgFieldRefModelName({ trigger: 'on_tag_set', fieldRef: 3, relation: false }),
    ).toBe(false);
  });

  test('an unset reference or another trigger resets it', () => {
    expect(
      computeTrgFieldRefModelName({ trigger: 'on_stage_set', fieldRef: false, relation: 'x' }),
    ).toBe(false);
    expect(computeTrgFieldRefModelName({ trigger: 'on_create', fieldRef: 3, relation: 'x' })).toBe(
      false,
    );
  });
});

describe('the remaining trigger computes', () => {
  test('_compute_trg_date_id (:323-328)', () => {
    expect(computeTrgDateId('on_time_created', 12)).toBe(12);
    expect(computeTrgDateId('on_time', false)).toBe(false);
    expect(computeTrgDateId('on_create', 12)).toBe(false);
  });

  test('the resets (:357-363, :434-436)', () => {
    expect(computeTrgSelectionFieldId()).toBe(false);
    expect(computeTrgFieldRef()).toBe(false);
    expect(computeTrigger()).toBe(false);
  });

  test('_compute_previous_domain (:381-383) copies the domain', () => {
    const domain = [['name', '=', 'x']] as const;
    expect(previousDomain(domain)).toEqual(domain);
    expect(previousDomain(false)).toBe(false);
  });

  test('_compute_on_change_field_ids (:424-427)', () => {
    expect(computeOnChangeFieldIds('on_change', [1, 2])).toEqual([1, 2]);
    expect(computeOnChangeFieldIds('on_write', [1, 2])).toEqual([]);
  });

  test('_compute_trigger_field_ids (:429-432) skips on_create_or_write', () => {
    expect(computeTriggerFieldIds('on_create_or_write', 4)).toBeUndefined();
    expect(computeTriggerFieldIds('on_time', 4)).toEqual([]);
    expect(computeTriggerFieldIds('on_stage_set', 4)).toEqual([4]);
    expect(computeTriggerFieldIds('on_stage_set', false)).toEqual([]);
  });

  test('_onchange_trigger (:438-446) always assigns', () => {
    expect(onchangeTriggerFieldIds('on_create_or_write', false)).toEqual([]);
    expect(onchangeTriggerFieldIds('on_time_created', 4)).toEqual([]);
    expect(onchangeTriggerFieldIds('on_tag_set', 4)).toEqual([4]);
  });
});
